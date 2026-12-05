import type {
  AiProposal,
  AiTrace,
  Assignment,
  AvailabilitySlot,
  Course,
  DashboardStats,
  FixedSchedule,
  StudySession,
  Subtask,
  User,
} from '../types/api';

const TOKEN_KEY = 'study_planner_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`/api${path}`, { ...init, headers });
  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message ?? `Lỗi HTTP ${res.status}`);
  }
  return data as T;
}

export const api = {
  // Auth
  register: (body: { email: string; password: string; fullName: string }) =>
    apiFetch<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  login: (body: { email: string; password: string }) =>
    apiFetch<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getGoogleConfig: () => apiFetch<{ enabled: boolean; clientId: string | null }>('/auth/google/config'),
  loginWithGoogle: (idToken: string) =>
    apiFetch<{ token: string; user: User }>('/auth/google', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    }),
  me: () => apiFetch<{ user: User }>('/auth/me'),

  // Courses
  listCourses: () => apiFetch<{ courses: Course[] }>('/courses'),
  createCourse: (body: { name: string; code: string; color: string }) =>
    apiFetch<{ course: Course }>('/courses', { method: 'POST', body: JSON.stringify(body) }),
  deleteCourse: (id: number) => apiFetch<void>(`/courses/${id}`, { method: 'DELETE' }),

  // Assignments & Subtasks
  listAssignments: () => apiFetch<{ assignments: Assignment[] }>('/assignments'),
  getStats: () => apiFetch<{ stats: DashboardStats }>('/assignments/stats'),
  createAssignment: (body: {
    courseId: number;
    title: string;
    description: string;
    dueDate: string;
    dueTime: string;
    priority: 'low' | 'medium' | 'high';
    estimatedMinutes: number;
  }) =>
    apiFetch<{ assignment: Assignment }>('/assignments', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateAssignment: (
    id: number,
    body: Partial<{
      title: string;
      status: 'todo' | 'in_progress' | 'done';
      priority: 'low' | 'medium' | 'high';
      dueDate: string;
    }>
  ) =>
    apiFetch<{ assignment: Assignment }>(`/assignments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteAssignment: (id: number) => apiFetch<void>(`/assignments/${id}`, { method: 'DELETE' }),
  createSubtask: (assignmentId: number, body: { title: string; estimatedMinutes: number }) =>
    apiFetch<{ subtask: Subtask }>(`/assignments/${assignmentId}/subtasks`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  toggleSubtask: (subtaskId: number, isDone: boolean) =>
    apiFetch<{ subtask: Subtask }>(`/assignments/subtasks/${subtaskId}`, {
      method: 'PATCH',
      body: JSON.stringify({ isDone }),
    }),
  deleteSubtask: (subtaskId: number) =>
    apiFetch<void>(`/assignments/subtasks/${subtaskId}`, { method: 'DELETE' }),

  // Schedules
  getWeekSchedule: (weekStart: string) =>
    apiFetch<{
      weekStart: string;
      weekEnd: string;
      fixedSchedules: FixedSchedule[];
      availabilitySlots: AvailabilitySlot[];
      studySessions: StudySession[];
    }>(`/schedules/week?weekStart=${encodeURIComponent(weekStart)}`),
  createFixedSchedule: (body: {
    courseId: number | null;
    title: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    location: string;
  }) =>
    apiFetch<{ fixed: FixedSchedule }>('/schedules/fixed', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  deleteFixedSchedule: (id: number) =>
    apiFetch<void>(`/schedules/fixed/${id}`, { method: 'DELETE' }),
  createAvailability: (body: { dayOfWeek: number; startTime: string; endTime: string }) =>
    apiFetch<{ slot: AvailabilitySlot }>('/schedules/availability', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  deleteAvailability: (id: number) =>
    apiFetch<void>(`/schedules/availability/${id}`, { method: 'DELETE' }),
  updateSessionStatus: (id: number, status: 'planned' | 'completed' | 'skipped') =>
    apiFetch<{ session: StudySession }>(`/schedules/sessions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  deleteSession: (id: number) =>
    apiFetch<void>(`/schedules/sessions/${id}`, { method: 'DELETE' }),

  // AI + HITL + Traces
  proposeBreakdown: (assignmentId: number) =>
    apiFetch<{ proposal: AiProposal; trace: AiTrace }>('/ai/breakdown', {
      method: 'POST',
      body: JSON.stringify({ assignmentId }),
    }),
  proposeWeeklyPlan: (weekStart: string) =>
    apiFetch<{ proposal: AiProposal; trace: AiTrace }>('/ai/weekly-plan', {
      method: 'POST',
      body: JSON.stringify({ weekStart }),
    }),
  listTraces: () => apiFetch<{ traces: AiTrace[] }>('/ai/traces'),
  listPendingProposals: () => apiFetch<{ proposals: AiProposal[] }>('/ai/proposals/pending'),
  approveProposal: (id: number, payloadSha256: string, selectedIndices?: number[]) =>
    apiFetch<{ kind: string; appliedCount: number }>(`/ai/proposals/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ payloadSha256, selectedIndices }),
    }),
  rejectProposal: (id: number) =>
    apiFetch<{ status: string }>(`/ai/proposals/${id}/reject`, { method: 'POST' }),

  // Demo seed
  seedDemoData: (replaceExisting = false) =>
    apiFetch<{
      seeded: {
        coursesCount: number;
        assignmentsCount: number;
        fixedSchedulesCount: number;
        availabilitySlotsCount: number;
      };
    }>('/demo/seed', {
      method: 'POST',
      body: JSON.stringify({ replaceExisting }),
    }),
};
