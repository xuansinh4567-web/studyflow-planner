import fs from 'node:fs';
import path from 'node:path';
import { createDatabase } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { BreakdownDomainSchema, WeeklyPlanDomainSchema } from '../src/contracts/schemas.js';
import { addDaysIso, getDayOfWeekIso, hasTimeOverlap, todayLocalDate } from '../src/domain/planner.js';
import { AssignmentRepo } from '../src/repos/assignmentRepo.js';
import { CourseRepo } from '../src/repos/courseRepo.js';
import { ProposalRepo } from '../src/repos/proposalRepo.js';
import { ScheduleRepo } from '../src/repos/scheduleRepo.js';
import { TraceRepo } from '../src/repos/traceRepo.js';
import { UserRepo } from '../src/repos/userRepo.js';
import { AiService, buildEnvLlmCaller, type LlmCaller } from '../src/services/aiService.js';

interface GoldenTask {
  id: string;
  kind: 'breakdown' | 'weekly_plan';
  description: string;
  course?: { name: string; code: string; color: string };
  assignment?: { title: string; description: string; estimatedMinutes: number };
  expectMinSteps?: number;
  expectMaxSteps?: number;
  fixedSchedules?: Array<{ title: string; dayOffset: number; startTime: string; endTime: string }>;
  availabilitySlots?: Array<{ dayOffset: number; startTime: string; endTime: string }>;
  expectMinSessions?: number;
  expectExactSessions?: number;
}

function percentile95(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1);
  return sorted[idx];
}

async function runSuite(label: string, caller: LlmCaller | null, tasks: GoldenTask[]) {
  const results: Array<{ id: string; pass: boolean; latencyMs: number; provider: string; note: string }> = [];
  const today = todayLocalDate();
  const futureWeekStart = addDaysIso(today, 1);

  for (const t of tasks) {
    const db = createDatabase(':memory:');
    const userRepo = new UserRepo(db);
    const courseRepo = new CourseRepo(db);
    const assignmentRepo = new AssignmentRepo(db);
    const scheduleRepo = new ScheduleRepo(db);
    const proposalRepo = new ProposalRepo(db);
    const traceRepo = new TraceRepo(db);
    const aiService = new AiService(
      assignmentRepo,
      courseRepo,
      scheduleRepo,
      proposalRepo,
      traceRepo,
      caller
    );

    const userId = userRepo.create(`${t.id.toLowerCase()}@eval.local`, 'hash', 'Eval');
    const started = Date.now();

    if (t.kind === 'breakdown' && t.course && t.assignment) {
      const c = courseRepo.create(userId, t.course);
      const a = assignmentRepo.create(userId, {
        courseId: c.id,
        title: t.assignment.title,
        description: t.assignment.description,
        dueDate: addDaysIso(today, 3),
        dueTime: '23:59',
        priority: 'high',
        estimatedMinutes: t.assignment.estimatedMinutes,
      });
      const { proposal, trace } = await aiService.proposeBreakdown(userId, a.id);
      const parsed = BreakdownDomainSchema.safeParse(JSON.parse(proposal.payload_json));
      const subtasksBefore = assignmentRepo.listSubtasks(userId, a.id);

      const usedExpectedProvider = !caller || trace.provider === caller.providerName;
      const pass =
        usedExpectedProvider &&
        parsed.success &&
        parsed.data.steps.length >= (t.expectMinSteps ?? 1) &&
        parsed.data.steps.length <= (t.expectMaxSteps ?? 10) &&
        proposal.status === 'pending_review' &&
        subtasksBefore.length === 0 &&
        Boolean(trace.run_id);

      results.push({
        id: t.id,
        pass,
        latencyMs: Date.now() - started,
        provider: trace.provider,
        note: pass
          ? `${parsed.data.steps.length} steps (${trace.decision}${trace.error_summary ? `: ${trace.error_summary}` : ''})`
          : `Failed provider/schema (${trace.provider}: ${trace.error_summary})`,
      });
    } else {
      const c = courseRepo.create(userId, { name: 'Giải tích', code: 'M1', color: '#10b981' });
      const a = assignmentRepo.create(userId, {
        courseId: c.id,
        title: 'Ôn tập giữa kỳ',
        description: 'Làm đề cương 10 bài tập.',
        dueDate: addDaysIso(futureWeekStart, 5),
        dueTime: '23:59',
        priority: 'high',
        estimatedMinutes: 120,
      });
      for (const f of t.fixedSchedules ?? []) {
        const dow = getDayOfWeekIso(addDaysIso(futureWeekStart, f.dayOffset));
        scheduleRepo.createFixed(userId, {
          courseId: c.id,
          title: f.title,
          dayOfWeek: dow,
          startTime: f.startTime,
          endTime: f.endTime,
          location: '',
        });
      }
      for (const av of t.availabilitySlots ?? []) {
        const dow = getDayOfWeekIso(addDaysIso(futureWeekStart, av.dayOffset));
        scheduleRepo.createAvailability(userId, {
          dayOfWeek: dow,
          startTime: av.startTime,
          endTime: av.endTime,
        });
      }

      const { proposal, trace } = await aiService.proposeWeeklyPlan(userId, futureWeekStart);
      const parsed = WeeklyPlanDomainSchema.safeParse(JSON.parse(proposal.payload_json));
      const fixedList = scheduleRepo.listFixed(userId);
      const availList = scheduleRepo.listAvailability(userId);
      const noOverlaps =
        parsed.success &&
        parsed.data.sessions.every((s) => {
          const dow = getDayOfWeekIso(s.scheduledDate);
          const insideAvail = availList.some(
            (av) => av.day_of_week === dow && av.start_time <= s.startTime && s.endTime <= av.end_time
          );
          const overlapsFixed = fixedList.some(
            (f) => f.day_of_week === dow && hasTimeOverlap(s.startTime, s.endTime, f.start_time, f.end_time)
          );
          return insideAvail && !overlapsFixed;
        });
      const countOk =
        parsed.success &&
        parsed.data.sessions.length >= (t.expectMinSessions ?? 0) &&
        (t.expectExactSessions === undefined || parsed.data.sessions.length === t.expectExactSessions);
      const noPast = parsed.success && parsed.data.sessions.every((s) => s.scheduledDate >= today);
      const sessionsBefore = scheduleRepo.listSessions(userId);

      const requiresLiveCall = (t.availabilitySlots?.length ?? 0) > 0;
      const usedExpectedProvider = !caller || !requiresLiveCall || trace.provider === caller.providerName;
      const pass =
        usedExpectedProvider &&
        parsed.success &&
        noOverlaps &&
        countOk &&
        noPast &&
        sessionsBefore.length === 0 &&
        Boolean(trace.run_id);

      results.push({
        id: t.id,
        pass,
        latencyMs: Date.now() - started,
        provider: trace.provider,
        note: pass
          ? `${parsed.data.sessions.length} sessions, 0 overlaps (${trace.decision}${trace.error_summary ? `: ${trace.error_summary}` : ''})`
          : `Failed provider/overlap (${trace.provider}: ${trace.error_summary})`,
      });
    }
  }

  const passed = results.filter((r) => r.pass).length;
  const passRate = passed / results.length;
  const p95 = percentile95(results.map((r) => r.latencyMs));

  console.log(`\n=== AI Eval Suite [${label}] ===`);
  for (const r of results) {
    console.log(`  ${r.pass ? 'PASS' : 'FAIL'} ${r.id} (${r.provider}, ${r.latencyMs}ms): ${r.note}`);
  }
  console.log(
    `Summary [${label}]: ${passed}/${results.length} passed | pass@1=${(passRate * 100).toFixed(0)}% | pass^1=${(passRate * 100).toFixed(0)}% | p95=${p95}ms`
  );
  return { passed, total: results.length, passRate, p95 };
}

async function main() {
  const goldenPath = path.resolve(import.meta.dirname, 'golden-tasks.json');
  const tasks = JSON.parse(fs.readFileSync(goldenPath, 'utf8')) as GoldenTask[];

  const fallbackRes = await runSuite('deterministic-fallback', null, tasks);
  if (fallbackRes.passed < fallbackRes.total) {
    process.exit(1);
  }

  const realCaller = buildEnvLlmCaller({
    geminiApiKey: env.GEMINI_API_KEY,
    geminiModel: env.GEMINI_MODEL,
    openaiApiKey: env.OPENAI_API_KEY,
    openaiModel: env.OPENAI_MODEL,
  });

  if (realCaller) {
    const realRes = await runSuite(`real:${realCaller.providerName}/${realCaller.modelName}`, realCaller, tasks);
    if (realRes.passRate < 0.8) {
      console.error('Real provider eval below 80% threshold');
      process.exit(1);
    }
  } else {
    console.log('\n[INFO] Skipping real provider eval (no GEMINI_API_KEY / OPENAI_API_KEY configured).');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
