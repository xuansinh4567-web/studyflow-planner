import type {
  AssignmentEntity,
  AvailabilitySlotEntity,
  BreakdownWire,
  CourseEntity,
  FixedScheduleEntity,
  StudySessionEntity,
  SubtaskEntity,
  WeeklyPlanWire,
} from '../contracts/schemas.js';

export interface RankedAssignment extends AssignmentEntity {
  priorityScore: number;
  subtasks: SubtaskEntity[];
  course?: CourseEntity;
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Half-open interval [aStart, aEnd) vs [bStart, bEnd) overlap check.
 */
export function hasTimeOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function getDayOfWeekIso(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay();
  return day === 0 ? 7 : day; // 1=Mon .. 7=Sun
}

export function todayLocalDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysIso(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Deterministic priority score (T0) — REQ-04.
 * Higher score = more urgent / important. Done tasks always get 0.
 */
export function computePriorityScore(
  assignment: Pick<AssignmentEntity, 'due_date' | 'priority' | 'status' | 'estimated_minutes'>,
  todayStr: string
): number {
  if (assignment.status === 'done') return 0;

  const todayMs = Date.parse(`${todayStr}T00:00:00Z`);
  const dueMs = Date.parse(`${assignment.due_date}T00:00:00Z`);
  const diffDays = Math.floor((dueMs - todayMs) / 86_400_000);

  let urgency = 5;
  if (diffDays < 0) urgency = 120;
  else if (diffDays === 0) urgency = 80;
  else if (diffDays <= 2) urgency = 60;
  else if (diffDays <= 5) urgency = 35;
  else if (diffDays <= 7) urgency = 20;

  const priorityWeight =
    assignment.priority === 'high' ? 30 : assignment.priority === 'medium' ? 15 : 5;
  const effortWeight = Math.min(20, Math.round(assignment.estimated_minutes / 30));

  return urgency + priorityWeight + effortWeight;
}

export function rankAssignments(
  assignments: AssignmentEntity[],
  subtasks: SubtaskEntity[],
  courses: CourseEntity[],
  todayStr: string
): RankedAssignment[] {
  const courseMap = new Map(courses.map((c) => [c.id, c]));
  const subtaskMap = new Map<number, SubtaskEntity[]>();
  for (const s of subtasks) {
    const list = subtaskMap.get(s.assignment_id) ?? [];
    list.push(s);
    subtaskMap.set(s.assignment_id, list);
  }

  return assignments
    .map((a) => ({
      ...a,
      priorityScore: computePriorityScore(a, todayStr),
      subtasks: subtaskMap.get(a.id) ?? [],
      course: courseMap.get(a.course_id),
    }))
    .sort((a, b) => {
      if (a.status === 'done' && b.status !== 'done') return 1;
      if (a.status !== 'done' && b.status === 'done') return -1;
      if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
      return a.due_date.localeCompare(b.due_date);
    });
}

export function computeDashboardStats(
  assignments: AssignmentEntity[],
  courses: CourseEntity[],
  todayStr: string,
  weekEndStr: string
) {
  const total = assignments.length;
  const done = assignments.filter((a) => a.status === 'done').length;
  const inProgress = assignments.filter((a) => a.status === 'in_progress').length;
  const todo = assignments.filter((a) => a.status === 'todo').length;
  const overdue = assignments.filter((a) => a.status !== 'done' && a.due_date < todayStr).length;
  const dueThisWeek = assignments.filter(
    (a) => a.status !== 'done' && a.due_date >= todayStr && a.due_date <= weekEndStr
  ).length;
  const completionRate = total === 0 ? 0 : Math.round((done / total) * 100);

  const byCourse = courses.map((c) => {
    const items = assignments.filter((a) => a.course_id === c.id);
    const cDone = items.filter((a) => a.status === 'done').length;
    return {
      courseId: c.id,
      courseName: c.name,
      color: c.color,
      total: items.length,
      done: cDone,
      completionRate: items.length === 0 ? 0 : Math.round((cDone / items.length) * 100),
    };
  });

  return {
    total,
    done,
    inProgress,
    todo,
    overdue,
    dueThisWeek,
    completionRate,
    byCourse,
  };
}

export function deterministicBreakdown(assignment: AssignmentEntity): BreakdownWire {
  const total = Math.max(20, assignment.estimated_minutes);
  const p1 = Math.max(10, Math.round(total * 0.2));
  const p2 = Math.max(10, Math.round(total * 0.25));
  const p3 = Math.max(15, Math.round(total * 0.4));
  const p4 = Math.max(10, total - p1 - p2 - p3);

  return {
    rationale: `Chia bài tập "${assignment.title}" thành 4 bước nhỏ theo quy trình chuẩn (chế độ dự phòng).`,
    steps: [
      { title: 'Đọc kỹ yêu cầu & tổng hợp tài liệu liên quan', estimatedMinutes: p1 },
      { title: 'Lập dàn ý / thiết kế hướng giải quyết', estimatedMinutes: p2 },
      { title: `Thực hiện nội dung chính: ${assignment.title}`, estimatedMinutes: p3 },
      { title: 'Rà soát lỗi, định dạng & chuẩn bị nộp bài', estimatedMinutes: p4 },
    ],
  };
}

export function deterministicWeeklyPlan(
  weekStart: string,
  activeAssignments: AssignmentEntity[],
  fixedSchedules: FixedScheduleEntity[],
  availabilitySlots: AvailabilitySlotEntity[],
  existingSessions: StudySessionEntity[],
  minDate?: string
): WeeklyPlanWire {
  if (activeAssignments.length === 0 || availabilitySlots.length === 0) {
    return {
      rationale:
        activeAssignments.length === 0
          ? 'Không có bài tập chưa hoàn thành để xếp lịch.'
          : 'Bạn chưa khai báo khung giờ rảnh trong tuần.',
      sessions: [],
    };
  }

  const ranked = [...activeAssignments].sort(
    (a, b) =>
      computePriorityScore(b, minDate ?? weekStart) - computePriorityScore(a, minDate ?? weekStart) ||
      a.due_date.localeCompare(b.due_date)
  );

  const remaining = new Map<number, number>();
  for (const a of ranked) {
    remaining.set(a.id, Math.max(30, a.estimated_minutes));
  }

  const sessions: WeeklyPlanWire['sessions'] = [];

  for (let offset = 0; offset < 7; offset++) {
    const dateStr = addDaysIso(weekStart, offset);
    if (minDate && dateStr < minDate) {
      continue;
    }
    const dow = getDayOfWeekIso(dateStr);
    const dayAvail = availabilitySlots.filter((s) => s.day_of_week === dow);
    const dayFixed = fixedSchedules.filter((f) => f.day_of_week === dow);
    const dayExisting = existingSessions.filter((s) => s.scheduled_date === dateStr);

    for (const slot of dayAvail) {
      let cursor = timeToMinutes(slot.start_time);
      const slotEnd = timeToMinutes(slot.end_time);

      while (cursor + 30 <= slotEnd) {
        const blockEnd = Math.min(cursor + 60, slotEnd);
        const startStr = minutesToTime(cursor);
        const endStr = minutesToTime(blockEnd);

        const conflictsFixed = dayFixed.some((f) =>
          hasTimeOverlap(startStr, endStr, f.start_time, f.end_time)
        );
        const conflictsExisting = dayExisting.some((e) =>
          hasTimeOverlap(startStr, endStr, e.start_time, e.end_time)
        );
        const conflictsProposed = sessions.some(
          (p) => p.scheduledDate === dateStr && hasTimeOverlap(startStr, endStr, p.startTime, p.endTime)
        );

        if (conflictsFixed || conflictsExisting || conflictsProposed) {
          cursor += 30;
          continue;
        }

        const nextTask =
          ranked.find((a) => (remaining.get(a.id) ?? 0) > 0 && a.due_date >= dateStr) ??
          ranked.find((a) => (remaining.get(a.id) ?? 0) > 0);

        if (!nextTask) break;

        const blockDuration = blockEnd - cursor;
        sessions.push({
          assignmentId: nextTask.id,
          scheduledDate: dateStr,
          startTime: startStr,
          endTime: endStr,
          note: `Tự học: ${nextTask.title}`,
        });
        remaining.set(nextTask.id, Math.max(0, (remaining.get(nextTask.id) ?? 0) - blockDuration));
        cursor = blockEnd;
      }
    }
  }

  return {
    rationale: `Đã xếp ${sessions.length} phiên học dựa trên độ ưu tiên, hạn nộp và khung giờ rảnh (không trùng lịch cố định).`,
    sessions,
  };
}

/**
 * Pure Business Rules validation for LLM-proposed weekly study sessions (Step 03).
 */
export function filterValidWeeklySessions(
  sessions: WeeklyPlanWire['sessions'],
  opts: {
    weekStart: string;
    weekEnd: string;
    minDate: string;
    activeAssignmentIds: Set<number>;
    fixedSchedules: FixedScheduleEntity[];
    availabilitySlots: AvailabilitySlotEntity[];
    existingSessions: StudySessionEntity[];
  }
): WeeklyPlanWire['sessions'] {
  const accepted: WeeklyPlanWire['sessions'] = [];

  for (const s of sessions) {
    if (!opts.activeAssignmentIds.has(s.assignmentId)) continue;
    if (s.scheduledDate < opts.weekStart || s.scheduledDate > opts.weekEnd) continue;
    if (s.scheduledDate < opts.minDate) continue;
    if (s.startTime >= s.endTime) continue;

    const dow = getDayOfWeekIso(s.scheduledDate);
    const withinAvailability = opts.availabilitySlots.some(
      (av) => av.day_of_week === dow && av.start_time <= s.startTime && s.endTime <= av.end_time
    );
    if (!withinAvailability) continue;

    const overlapsFixed = opts.fixedSchedules.some(
      (f) => f.day_of_week === dow && hasTimeOverlap(s.startTime, s.endTime, f.start_time, f.end_time)
    );
    const overlapsExisting = opts.existingSessions.some(
      (e) =>
        e.scheduled_date === s.scheduledDate &&
        hasTimeOverlap(s.startTime, s.endTime, e.start_time, e.end_time)
    );
    const overlapsAccepted = accepted.some(
      (a) =>
        a.scheduledDate === s.scheduledDate &&
        hasTimeOverlap(s.startTime, s.endTime, a.startTime, a.endTime)
    );
    if (overlapsFixed || overlapsExisting || overlapsAccepted) continue;

    accepted.push(s);
  }

  return accepted;
}
