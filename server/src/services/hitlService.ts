import type { SqliteDb } from '../config/db.js';
import { Errors } from '../contracts/errors.js';
import { BreakdownDomainSchema, WeeklyPlanDomainSchema } from '../contracts/schemas.js';
import { getDayOfWeekIso, hasTimeOverlap } from '../domain/planner.js';
import type { AssignmentRepo } from '../repos/assignmentRepo.js';
import type { ProposalRepo } from '../repos/proposalRepo.js';
import type { ScheduleRepo } from '../repos/scheduleRepo.js';

/**
 * HITL Human Control Point (Component #11) — REQ-08, REQ-09.
 * Enforces pending_review -> approved/rejected with payload_sha256, expiry, and atomic idempotency.
 */
export class HitlService {
  constructor(
    private readonly db: SqliteDb,
    private readonly proposalRepo: ProposalRepo,
    private readonly assignmentRepo: AssignmentRepo,
    private readonly scheduleRepo: ScheduleRepo
  ) {}

  listPending(userId: number) {
    return this.proposalRepo.listPending(userId).map((p) => ({
      ...p,
      payload: JSON.parse(p.payload_json),
    }));
  }

  approve(
    userId: number,
    proposalId: number,
    payloadSha256: string,
    selectedIndices?: number[]
  ) {
    const indexSet = selectedIndices ? new Set(selectedIndices) : null;

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const proposal = this.proposalRepo.findById(userId, proposalId);
      if (!proposal) {
        throw Errors.notFound('Không tìm thấy đề xuất AI');
      }
      if (proposal.status !== 'pending_review') {
        throw Errors.conflict(`Đề xuất đã được xử lý trước đó (${proposal.status})`);
      }
      if (Date.parse(proposal.expires_at) <= Date.now()) {
        throw Errors.gone('Đề xuất AI đã hết hạn, vui lòng tạo đề xuất mới');
      }
      if (proposal.payload_sha256 !== payloadSha256) {
        throw Errors.conflict('Mã xác thực nội dung (payload_sha256) không khớp');
      }

      const marked = this.proposalRepo.markDecided(userId, proposalId, 'approved');
      if (!marked) {
        throw Errors.conflict('Đề xuất đã được xử lý đồng thời');
      }

      if (proposal.kind === 'breakdown') {
        if (!proposal.target_id) {
          throw Errors.badRequest('Thiếu target_id cho đề xuất chia nhỏ bài tập');
        }
        const assignment = this.assignmentRepo.findById(userId, proposal.target_id);
        if (!assignment) {
          throw Errors.notFound('Bài tập gốc không còn tồn tại');
        }
        const parsed = BreakdownDomainSchema.parse(JSON.parse(proposal.payload_json));
        const existingCount = this.assignmentRepo.listSubtasks(userId, assignment.id).length;

        const createdSubtasks = [];
        for (let i = 0; i < parsed.steps.length; i++) {
          if (indexSet && !indexSet.has(i)) continue;
          const step = parsed.steps[i];
          createdSubtasks.push(
            this.assignmentRepo.createSubtask(
              userId,
              assignment.id,
              step.title,
              step.estimatedMinutes,
              existingCount + i
            )
          );
        }
        this.db.exec('COMMIT');
        return { kind: 'breakdown' as const, appliedCount: createdSubtasks.length, items: createdSubtasks };
      }

      const parsed = WeeklyPlanDomainSchema.parse(JSON.parse(proposal.payload_json));
      const fixedSchedules = this.scheduleRepo.listFixed(userId);
      const existingSessions = this.scheduleRepo.listSessions(userId);
      const createdSessions = [];

      for (let i = 0; i < parsed.sessions.length; i++) {
        if (indexSet && !indexSet.has(i)) continue;
        const s = parsed.sessions[i];
        const assignment = this.assignmentRepo.findById(userId, s.assignmentId);
        if (!assignment) continue;

        const dow = getDayOfWeekIso(s.scheduledDate);
        const overlapsFixed = fixedSchedules.some(
          (f) => f.day_of_week === dow && hasTimeOverlap(s.startTime, s.endTime, f.start_time, f.end_time)
        );
        const overlapsExisting = existingSessions.some(
          (e) =>
            e.scheduled_date === s.scheduledDate &&
            hasTimeOverlap(s.startTime, s.endTime, e.start_time, e.end_time)
        );
        if (overlapsFixed || overlapsExisting) continue;

        const created = this.scheduleRepo.createSession(userId, {
          assignmentId: s.assignmentId,
          scheduledDate: s.scheduledDate,
          startTime: s.startTime,
          endTime: s.endTime,
          note: s.note,
          proposalId,
        });
        existingSessions.push(created);
        createdSessions.push(created);
      }

      this.db.exec('COMMIT');
      return { kind: 'weekly_plan' as const, appliedCount: createdSessions.length, items: createdSessions };
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  reject(userId: number, proposalId: number) {
    const proposal = this.proposalRepo.findById(userId, proposalId);
    if (!proposal) {
      throw Errors.notFound('Không tìm thấy đề xuất AI');
    }
    if (proposal.status !== 'pending_review') {
      throw Errors.conflict(`Đề xuất đã được xử lý trước đó (${proposal.status})`);
    }
    this.proposalRepo.markDecided(userId, proposalId, 'rejected');
    return { status: 'rejected' as const };
  }
}
