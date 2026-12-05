import { describe, expect, it } from 'vitest';
import { BreakdownDomainSchema, BreakdownWireSchema } from '../src/contracts/schemas.js';
import {
  computeDashboardStats,
  computePriorityScore,
  deterministicWeeklyPlan,
  filterValidWeeklySessions,
} from '../src/domain/planner.js';
import { parseWithOutputGate, type LlmCaller } from '../src/services/aiService.js';

describe('Planner & AI Output Gate (@spec REQ-04, REQ-05, REQ-07)', () => {
  it('@spec REQ-04 ranks overdue and high-priority tasks higher, and done tasks as 0', () => {
    const today = '2026-12-05';
    const overdue = computePriorityScore(
      { due_date: '2026-12-03', priority: 'low', status: 'todo', estimated_minutes: 60 },
      today
    );
    const dueTodayHigh = computePriorityScore(
      { due_date: '2026-12-05', priority: 'high', status: 'in_progress', estimated_minutes: 60 },
      today
    );
    const futureLow = computePriorityScore(
      { due_date: '2026-12-20', priority: 'low', status: 'todo', estimated_minutes: 30 },
      today
    );
    const doneTask = computePriorityScore(
      { due_date: '2026-12-01', priority: 'high', status: 'done', estimated_minutes: 120 },
      today
    );

    expect(overdue).toBeGreaterThan(dueTodayHigh);
    expect(dueTodayHigh).toBeGreaterThan(futureLow);
    expect(doneTask).toBe(0);
  });

  it('@spec REQ-05 computes accurate dashboard completion and per-course stats', () => {
    const stats = computeDashboardStats(
      [
        {
          id: 1, user_id: 1, course_id: 10, title: 'A1', description: '',
          due_date: '2026-12-04', due_time: '23:59', priority: 'high', status: 'done',
          estimated_minutes: 60, created_at: '', completed_at: '2026-12-04',
        },
        {
          id: 2, user_id: 1, course_id: 10, title: 'A2', description: '',
          due_date: '2026-12-04', due_time: '23:59', priority: 'medium', status: 'todo',
          estimated_minutes: 60, created_at: '', completed_at: null,
        },
        {
          id: 3, user_id: 1, course_id: 20, title: 'B1', description: '',
          due_date: '2026-12-07', due_time: '23:59', priority: 'low', status: 'in_progress',
          estimated_minutes: 30, created_at: '', completed_at: null,
        },
      ],
      [
        { id: 10, user_id: 1, name: 'Toán', code: 'M1', color: '#3b82f6', created_at: '' },
        { id: 20, user_id: 1, name: 'Lý', code: 'P1', color: '#10b981', created_at: '' },
      ],
      '2026-12-05',
      '2026-12-11'
    );

    expect(stats.total).toBe(3);
    expect(stats.done).toBe(1);
    expect(stats.overdue).toBe(1);
    expect(stats.dueThisWeek).toBe(1);
    expect(stats.completionRate).toBe(33);
    expect(stats.byCourse[0].completionRate).toBe(50);
  });

  it('@spec REQ-07 Output Gate repairs once on malformed JSON and validates Zod schema', async () => {
    let calls = 0;
    const flakyCaller: LlmCaller = {
      providerName: 'mock-llm',
      modelName: 'mock-v1',
      async generate() {
        calls++;
        if (calls === 1) return { text: 'not valid json at all', finishReason: 'stop' };
        return {
          text: '```json\n{"rationale":"Chia 2 bước","steps":[{"title":"Bước 1","estimatedMinutes":30}]}\n```',
          finishReason: 'stop',
        };
      },
    };

    const res = await parseWithOutputGate(
      flakyCaller,
      'prompt',
      BreakdownWireSchema,
      BreakdownDomainSchema
    );
    expect(calls).toBe(2);
    expect(res.provider).toBe('mock-llm');
    expect(res.data.steps).toHaveLength(1);
  });

  it('@spec REQ-07 deterministic weekly planner avoids fixed schedule conflicts', () => {
    // 2026-12-07 is Monday (dayOfWeek = 1)
    const plan = deterministicWeeklyPlan(
      '2026-12-07',
      [
        {
          id: 1, user_id: 1, course_id: 1, title: 'Bài tập lớn', description: '',
          due_date: '2026-12-10', due_time: '23:59', priority: 'high', status: 'todo',
          estimated_minutes: 120, created_at: '', completed_at: null,
        },
      ],
      [
        {
          id: 1, user_id: 1, course_id: 1, title: 'Học trên lớp',
          day_of_week: 1, start_time: '19:00', end_time: '20:00', location: 'P101',
        },
      ],
      [{ id: 1, user_id: 1, day_of_week: 1, start_time: '18:00', end_time: '21:00' }],
      []
    );

    expect(plan.sessions.length).toBe(2);
    expect(plan.sessions[0].startTime).toBe('18:00');
    expect(plan.sessions[0].endTime).toBe('19:00');
    expect(plan.sessions[1].startTime).toBe('20:00');
    expect(plan.sessions[1].endTime).toBe('21:00');
  });

  it('@spec REQ-07 deterministic weekly planner skips past dates before minDate', () => {
    const plan = deterministicWeeklyPlan(
      '2026-12-07',
      [
        {
          id: 1, user_id: 1, course_id: 1, title: 'Ôn thi', description: '',
          due_date: '2026-12-12', due_time: '23:59', priority: 'high', status: 'todo',
          estimated_minutes: 120, created_at: '', completed_at: null,
        },
      ],
      [],
      [
        { id: 1, user_id: 1, day_of_week: 1, start_time: '19:00', end_time: '21:00' }, // 2026-12-07
        { id: 2, user_id: 1, day_of_week: 3, start_time: '19:00', end_time: '21:00' }, // 2026-12-09
      ],
      [],
      '2026-12-09'
    );

    expect(plan.sessions.length).toBe(2);
    expect(plan.sessions.every((s) => s.scheduledDate >= '2026-12-09')).toBe(true);
  });

  it('@spec REQ-07 filterValidWeeklySessions drops sessions outside availability windows', () => {
    // 2026-12-07 is Monday (dayOfWeek = 1)
    const filtered = filterValidWeeklySessions(
      [
        {
          assignmentId: 1,
          scheduledDate: '2026-12-07',
          startTime: '14:00',
          endTime: '16:00', // outside 19:00-21:00 availability!
          note: 'Out of window',
        },
        {
          assignmentId: 1,
          scheduledDate: '2026-12-07',
          startTime: '19:00',
          endTime: '20:30', // inside 19:00-21:00 availability
          note: 'Valid window',
        },
      ],
      {
        weekStart: '2026-12-07',
        weekEnd: '2026-12-13',
        minDate: '2026-12-07',
        activeAssignmentIds: new Set([1]),
        fixedSchedules: [],
        availabilitySlots: [{ id: 1, user_id: 1, day_of_week: 1, start_time: '19:00', end_time: '21:00' }],
        existingSessions: [],
      }
    );

    expect(filtered).toHaveLength(1);
    expect(filtered[0].startTime).toBe('19:00');
  });
});
