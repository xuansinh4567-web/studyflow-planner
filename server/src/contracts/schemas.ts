import { z } from 'zod';

const TimeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
const DateRegex = /^\d{4}-\d{2}-\d{2}$/;

// --- Auth ---
export const RegisterSchema = z.object({
  email: z.string().email('Email không hợp lệ'),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
  fullName: z.string().min(1, 'Tên không được trống').max(100),
});

export const LoginSchema = z.object({
  email: z.string().email('Email không hợp lệ'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
}

// --- Courses ---
export const CreateCourseSchema = z.object({
  name: z.string().min(1, 'Tên môn học không được trống').max(120),
  code: z.string().max(30).optional().default(''),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Mã màu hex không hợp lệ').default('#3b82f6'),
});

export const UpdateCourseSchema = CreateCourseSchema.partial();

// --- Assignments & Subtasks ---
export const PriorityEnum = z.enum(['low', 'medium', 'high']);
export const AssignmentStatusEnum = z.enum(['todo', 'in_progress', 'done']);

export const CreateAssignmentSchema = z.object({
  courseId: z.number().int().positive(),
  title: z.string().min(1, 'Tiêu đề bài tập không được trống').max(200),
  description: z.string().max(2000).optional().default(''),
  dueDate: z.string().regex(DateRegex, 'Ngày nộp phải dạng YYYY-MM-DD'),
  dueTime: z.string().regex(TimeRegex, 'Giờ nộp phải dạng HH:MM').optional().default('23:59'),
  priority: PriorityEnum.default('medium'),
  estimatedMinutes: z.number().int().min(10).max(2400).default(60),
});

export const UpdateAssignmentSchema = z.object({
  courseId: z.number().int().positive().optional(),
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional(),
  dueDate: z.string().regex(DateRegex).optional(),
  dueTime: z.string().regex(TimeRegex).optional(),
  priority: PriorityEnum.optional(),
  status: AssignmentStatusEnum.optional(),
  estimatedMinutes: z.number().int().min(10).max(2400).optional(),
});

export const CreateSubtaskSchema = z.object({
  title: z.string().min(1).max(200),
  estimatedMinutes: z.number().int().min(5).max(600).default(30),
});

export const UpdateSubtaskSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  isDone: z.boolean().optional(),
  estimatedMinutes: z.number().int().min(5).max(600).optional(),
});

// --- Weekly Schedule & Availability (dayOfWeek: 1=Mon .. 7=Sun) ---
const timeRangeRefine = <T extends { startTime: string; endTime: string }>(data: T) =>
  data.startTime < data.endTime;

export const CreateFixedScheduleSchema = z
  .object({
    courseId: z.number().int().positive().nullable().optional().default(null),
    title: z.string().min(1, 'Tên lịch học không được trống').max(150),
    dayOfWeek: z.number().int().min(1).max(7),
    startTime: z.string().regex(TimeRegex, 'Giờ bắt đầu phải dạng HH:MM'),
    endTime: z.string().regex(TimeRegex, 'Giờ kết thúc phải dạng HH:MM'),
    location: z.string().max(100).optional().default(''),
  })
  .refine(timeRangeRefine, { message: 'Giờ kết thúc phải sau giờ bắt đầu', path: ['endTime'] });

export const CreateAvailabilitySlotSchema = z
  .object({
    dayOfWeek: z.number().int().min(1).max(7),
    startTime: z.string().regex(TimeRegex, 'Giờ bắt đầu phải dạng HH:MM'),
    endTime: z.string().regex(TimeRegex, 'Giờ kết thúc phải dạng HH:MM'),
  })
  .refine(timeRangeRefine, { message: 'Giờ kết thúc phải sau giờ bắt đầu', path: ['endTime'] });

// --- Domain Entity Interfaces (shared across contracts/domain/repos/services) ---
export interface CourseEntity {
  id: number;
  user_id: number;
  name: string;
  code: string;
  color: string;
  created_at: string;
}

export interface AssignmentEntity {
  id: number;
  user_id: number;
  course_id: number;
  title: string;
  description: string;
  due_date: string;
  due_time: string;
  priority: 'low' | 'medium' | 'high';
  status: 'todo' | 'in_progress' | 'done';
  estimated_minutes: number;
  created_at: string;
  completed_at: string | null;
}

export interface SubtaskEntity {
  id: number;
  user_id: number;
  assignment_id: number;
  title: string;
  estimated_minutes: number;
  is_done: number;
  sort_order: number;
}

export interface FixedScheduleEntity {
  id: number;
  user_id: number;
  course_id: number | null;
  title: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  location: string;
}

export interface AvailabilitySlotEntity {
  id: number;
  user_id: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
}

export interface StudySessionEntity {
  id: number;
  user_id: number;
  assignment_id: number;
  scheduled_date: string;
  start_time: string;
  end_time: string;
  note: string;
  status: 'planned' | 'completed' | 'skipped';
  proposal_id: number | null;
}

export type GateDecision = 'EXECUTED' | 'ESCALATE_HUMAN' | 'FALLBACK' | 'REJECTED';

export interface AiTraceEntity {
  id: number;
  run_id: string;
  user_id: number;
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
  decision: GateDecision;
  error_summary: string;
  created_at: string;
}

// --- AI Request & Wire vs Domain Schemas ---
export const AiBreakdownRequestSchema = z.object({
  assignmentId: z.number().int().positive(),
});

export const AiWeeklyPlanRequestSchema = z.object({
  weekStart: z.string().regex(DateRegex, 'Ngày đầu tuần phải dạng YYYY-MM-DD'),
});

// Wire Schemas (flat, portable cross-provider subset: no regex/min/max)
export const BreakdownWireSchema = z
  .object({
    rationale: z.string(),
    steps: z.array(
      z
        .object({
          title: z.string(),
          estimatedMinutes: z.number(),
        })
        .strict()
    ),
  })
  .strict();

export const WeeklyPlanWireSchema = z
  .object({
    rationale: z.string(),
    sessions: z.array(
      z
        .object({
          assignmentId: z.number(),
          scheduledDate: z.string(),
          startTime: z.string(),
          endTime: z.string(),
          note: z.string(),
        })
        .strict()
    ),
  })
  .strict();

// Domain Schemas (strict app-facing validation enforced after wire parsing)
export const BreakdownDomainSchema = z.object({
  rationale: z.string().trim().min(1).max(500),
  steps: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(200),
        estimatedMinutes: z.number().int().min(5).max(300),
      })
    )
    .min(1)
    .max(10),
});

export const WeeklyPlanDomainSchema = z.object({
  rationale: z.string().trim().min(1).max(500),
  sessions: z
    .array(
      z.object({
        assignmentId: z.number().int().positive(),
        scheduledDate: z.string().regex(DateRegex),
        startTime: z.string().regex(TimeRegex),
        endTime: z.string().regex(TimeRegex),
        note: z.string().trim().max(200),
      })
    )
    .max(35),
});

export const BreakdownJsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['rationale', 'steps'],
  properties: {
    rationale: { type: 'string' },
    steps: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'estimatedMinutes'],
        properties: {
          title: { type: 'string' },
          estimatedMinutes: { type: 'integer' },
        },
      },
    },
  },
} as const;

export const WeeklyPlanJsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['rationale', 'sessions'],
  properties: {
    rationale: { type: 'string' },
    sessions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['assignmentId', 'scheduledDate', 'startTime', 'endTime', 'note'],
        properties: {
          assignmentId: { type: 'integer' },
          scheduledDate: { type: 'string' },
          startTime: { type: 'string' },
          endTime: { type: 'string' },
          note: { type: 'string' },
        },
      },
    },
  },
} as const;

export const ApproveProposalSchema = z.object({
  payloadSha256: z.string().length(64),
  selectedIndices: z.array(z.number().int().nonnegative()).optional(),
});

export const UpdateSessionStatusSchema = z.object({
  status: z.enum(['planned', 'completed', 'skipped']),
});

export const DemoSeedBodySchema = z.object({
  replaceExisting: z.boolean().optional().default(false),
});

export type BreakdownWire = z.infer<typeof BreakdownDomainSchema>;
export type WeeklyPlanWire = z.infer<typeof WeeklyPlanDomainSchema>;
