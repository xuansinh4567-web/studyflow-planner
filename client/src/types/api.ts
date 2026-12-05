export interface User {
  id: number;
  email: string;
  fullName: string;
}

export interface Course {
  id: number;
  user_id: number;
  name: string;
  code: string;
  color: string;
}

export interface Subtask {
  id: number;
  assignment_id: number;
  title: string;
  estimated_minutes: number;
  is_done: number;
  sort_order: number;
}

export interface Assignment {
  id: number;
  course_id: number;
  title: string;
  description: string;
  due_date: string;
  due_time: string;
  priority: 'low' | 'medium' | 'high';
  status: 'todo' | 'in_progress' | 'done';
  estimated_minutes: number;
  priorityScore: number;
  subtasks: Subtask[];
  course?: Course;
}

export interface DashboardStats {
  total: number;
  done: number;
  inProgress: number;
  todo: number;
  overdue: number;
  dueThisWeek: number;
  completionRate: number;
  byCourse: Array<{
    courseId: number;
    courseName: string;
    color: string;
    total: number;
    done: number;
    completionRate: number;
  }>;
}

export interface FixedSchedule {
  id: number;
  course_id: number | null;
  title: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  location: string;
}

export interface AvailabilitySlot {
  id: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
}

export interface StudySession {
  id: number;
  assignment_id: number;
  scheduled_date: string;
  start_time: string;
  end_time: string;
  note: string;
  status: 'planned' | 'completed' | 'skipped';
}

export interface BreakdownPayload {
  rationale: string;
  steps: Array<{ title: string; estimatedMinutes: number }>;
}

export interface WeeklyPlanPayload {
  rationale: string;
  sessions: Array<{
    assignmentId: number;
    scheduledDate: string;
    startTime: string;
    endTime: string;
    note: string;
  }>;
}

export interface AiProposal {
  id: number;
  kind: 'breakdown' | 'weekly_plan';
  target_id: number | null;
  provider: string;
  payload_sha256: string;
  status: 'pending_review' | 'approved' | 'rejected';
  expires_at: string;
  payload: BreakdownPayload | WeeklyPlanPayload;
}

export interface AiTrace {
  id: number;
  run_id: string;
  operation: 'breakdown' | 'weekly_plan';
  provider: string;
  model: string;
  prompt_version: string;
  schema_version: string;
  input_hash: string;
  attempts: number;
  latency_ms: number;
  input_tokens: number;
  output_tokens: number;
  decision: 'EXECUTED' | 'ESCALATE_HUMAN' | 'FALLBACK' | 'REJECTED';
  error_summary: string;
  created_at: string;
}
