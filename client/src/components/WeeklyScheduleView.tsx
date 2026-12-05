import { useState, type FormEvent } from 'react';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Database,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { api } from '../api/client';
import type {
  AiProposal,
  Assignment,
  AvailabilitySlot,
  Course,
  FixedSchedule,
  StudySession,
} from '../types/api';
import { addDays, DAY_LABELS, formatShortDate, getMondayOfWeek, getTodayLocal } from '../utils/date';

interface Props {
  weekStart: string;
  onChangeWeek: (nextWeekStart: string) => void;
  courses: Course[];
  assignments: Assignment[];
  fixedSchedules: FixedSchedule[];
  availabilitySlots: AvailabilitySlot[];
  studySessions: StudySession[];
  onRefresh: () => Promise<void>;
  onOpenProposal: (proposal: AiProposal) => void;
  onSeedDemo: () => Promise<void>;
  seeding: boolean;
  onError: (msg: string) => void;
}

const GRID_START_HOUR = 7;
const GRID_END_HOUR = 22;
const HOUR_HEIGHT = 44;
const TOTAL_HEIGHT = (GRID_END_HOUR - GRID_START_HOUR) * HOUR_HEIGHT;

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function getBlockStyle(startTime: string, endTime: string) {
  const minMin = GRID_START_HOUR * 60;
  const maxMin = GRID_END_HOUR * 60;
  const start = Math.max(minMin, Math.min(maxMin - 15, toMinutes(startTime)));
  const end = Math.max(start + 15, Math.min(maxMin, toMinutes(endTime)));
  const top = ((start - minMin) / 60) * HOUR_HEIGHT;
  const height = Math.max(24, ((end - start) / 60) * HOUR_HEIGHT);
  return { top: `${top}px`, height: `${height}px` };
}

export function WeeklyScheduleView({
  weekStart,
  onChangeWeek,
  courses,
  assignments,
  fixedSchedules,
  availabilitySlots,
  studySessions,
  onRefresh,
  onOpenProposal,
  onSeedDemo,
  seeding,
  onError,
}: Props) {
  const [fixedTitle, setFixedTitle] = useState('');
  const [fixedCourseId, setFixedCourseId] = useState('');
  const [fixedDow, setFixedDow] = useState(1);
  const [fixedStart, setFixedStart] = useState('07:30');
  const [fixedEnd, setFixedEnd] = useState('09:30');
  const [fixedLocation, setFixedLocation] = useState('');

  const [availDow, setAvailDow] = useState(1);
  const [availStart, setAvailStart] = useState('19:00');
  const [availEnd, setAvailEnd] = useState('21:30');
  const [aiPlanning, setAiPlanning] = useState(false);
  const [fixedError, setFixedError] = useState('');
  const [availError, setAvailError] = useState('');

  const today = getTodayLocal();
  const assignmentMap = new Map(assignments.map((a) => [a.id, a]));
  const courseMap = new Map(courses.map((c) => [c.id, c]));
  const hours = Array.from(
    { length: GRID_END_HOUR - GRID_START_HOUR + 1 },
    (_, i) => GRID_START_HOUR + i
  );

  const isScheduleEmpty =
    fixedSchedules.length === 0 && availabilitySlots.length === 0 && studySessions.length === 0;

  const handleAddFixed = async (e: FormEvent) => {
    e.preventDefault();
    setFixedError('');
    try {
      await api.createFixedSchedule({
        courseId: fixedCourseId ? Number(fixedCourseId) : null,
        title: fixedTitle.trim(),
        dayOfWeek: fixedDow,
        startTime: fixedStart,
        endTime: fixedEnd,
        location: fixedLocation.trim(),
      });
      setFixedTitle('');
      setFixedLocation('');
      await onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi thêm lịch cố định';
      setFixedError(msg);
      onError(msg);
    }
  };

  const handleAddAvail = async (e: FormEvent) => {
    e.preventDefault();
    setAvailError('');
    try {
      await api.createAvailability({
        dayOfWeek: availDow,
        startTime: availStart,
        endTime: availEnd,
      });
      await onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi thêm giờ rảnh';
      setAvailError(msg);
      onError(msg);
    }
  };

  const handleAiWeeklyPlan = async () => {
    setAiPlanning(true);
    try {
      const res = await api.proposeWeeklyPlan(weekStart);
      onOpenProposal(res.proposal);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Lỗi tạo kế hoạch tuần');
    } finally {
      setAiPlanning(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Legend */}
      <div className="sf-sheet p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 flex items-center justify-center"
              style={{
                backgroundColor: 'var(--color-ai-surface)',
                color: 'var(--color-primary)',
                borderRadius: 'var(--radius-md)',
              }}
            >
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-lg" style={{ color: 'var(--color-ink)' }}>
                Lịch tuần ({formatShortDate(weekStart)} – {formatShortDate(addDays(weekStart, 6))})
              </h3>
              <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                Lưới thời gian 07:00 – 22:00 · Hệ thống tự động chặn lịch trùng giờ
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => onChangeWeek(addDays(weekStart, -7))}
              className="sf-btn p-2 border cursor-pointer"
              style={{
                backgroundColor: 'var(--color-surface)',
                borderColor: 'var(--color-border)',
                borderRadius: 'var(--radius-md)',
              }}
              title="Tuần trước"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => onChangeWeek(getMondayOfWeek())}
              className="sf-btn px-3 py-1.5 border text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--color-surface)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-ink)',
                borderRadius: 'var(--radius-pill)',
              }}
            >
              Tuần này
            </button>
            <button
              onClick={() => onChangeWeek(addDays(weekStart, 7))}
              className="sf-btn p-2 border cursor-pointer"
              style={{
                backgroundColor: 'var(--color-surface)',
                borderColor: 'var(--color-border)',
                borderRadius: 'var(--radius-md)',
              }}
              title="Tuần sau"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              onClick={handleAiWeeklyPlan}
              disabled={aiPlanning}
              className="sf-btn inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold disabled:opacity-50 cursor-pointer"
              style={{
                backgroundColor: 'var(--color-primary)',
                color: 'var(--color-on-primary)',
                borderRadius: 'var(--radius-pill)',
              }}
            >
              <Sparkles className="w-4 h-4" />
              {aiPlanning ? 'Đang lập kế hoạch...' : 'AI Lập kế hoạch tuần'}
            </button>
          </div>
        </div>

        <div
          className="flex flex-wrap items-center gap-4 pt-3 border-t text-xs"
          style={{ borderColor: 'var(--color-border)', color: 'var(--color-ink-muted)' }}
        >
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 border-l-2" style={{ backgroundColor: 'var(--color-surface-muted)', borderColor: 'var(--color-primary)' }} />
            Lịch học cố định (màu môn)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 border border-dashed" style={{ backgroundColor: 'var(--color-success-soft)', borderColor: 'var(--color-success)' }} />
            Khung giờ rảnh
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 border" style={{ backgroundColor: 'var(--color-ai-surface)', borderColor: 'var(--color-primary)' }} />
            Phiên tự học (AI duyệt)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 border" style={{ backgroundColor: 'var(--color-accent-soft)', borderColor: 'var(--color-accent)' }} />
            Hạn nộp bài tập
          </span>
        </div>
      </div>

      {isScheduleEmpty && (
        <div
          className="border p-4 flex flex-wrap items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--color-warning-soft)',
            borderColor: 'var(--color-warning)',
            borderRadius: 'var(--radius-lg)',
          }}
        >
          <p className="text-sm" style={{ color: 'var(--color-ink)' }}>
            Lịch tuần hiện chưa có môn học hoặc khung giờ rảnh. Bạn có thể tự thêm ở form bên dưới hoặc nạp nhanh dữ liệu mẫu.
          </p>
          <button
            type="button"
            disabled={seeding}
            onClick={onSeedDemo}
            className="sf-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--color-warning)',
              color: 'var(--color-on-primary)',
              borderRadius: 'var(--radius-pill)',
            }}
          >
            <Database className="w-3.5 h-3.5" />
            {seeding ? 'Đang nạp...' : 'Nạp dữ liệu mẫu'}
          </button>
        </div>
      )}

      {/* Time-Grid Weekly Calendar */}
      <div className="sf-sheet overflow-hidden">
        <div className="overflow-x-auto">
          <div className="min-w-[880px]">
            {/* Day headers + Deadline strip */}
            <div
              className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))] border-b"
              style={{
                borderColor: 'var(--color-border)',
                backgroundColor: 'var(--color-surface-muted)',
              }}
            >
              <div
                className="p-3 font-mono-num text-[11px] font-medium flex items-center justify-center border-r"
                style={{ borderColor: 'var(--color-border)', color: 'var(--color-ink-muted)' }}
              >
                GIỜ
              </div>
              {[1, 2, 3, 4, 5, 6, 7].map((dow) => {
                const dateStr = addDays(weekStart, dow - 1);
                const isToday = dateStr === today;
                const dayDeadlines = assignments.filter(
                  (a) => a.due_date === dateStr && a.status !== 'done'
                );

                return (
                  <div
                    key={dow}
                    className="p-2.5 border-r last:border-r-0 min-w-0"
                    style={{
                      borderColor: 'var(--color-border)',
                      backgroundColor: isToday ? 'var(--color-ai-surface)' : 'transparent',
                    }}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className="text-xs font-bold"
                        style={{ color: isToday ? 'var(--color-primary)' : 'var(--color-ink)' }}
                      >
                        {DAY_LABELS[dow]}
                      </span>
                      <span
                        className="font-mono-num text-xs px-1.5 py-0.5"
                        style={{
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: isToday ? 'var(--color-primary)' : 'transparent',
                          color: isToday ? 'var(--color-on-primary)' : 'var(--color-ink-muted)',
                        }}
                      >
                        {formatShortDate(dateStr)}
                      </span>
                    </div>
                    {dayDeadlines.length > 0 && (
                      <div className="mt-1.5 space-y-1">
                        {dayDeadlines.map((d) => (
                          <div
                            key={`dl-${d.id}`}
                            className="px-2 py-1 border text-[11px] truncate"
                            style={{
                              backgroundColor: 'var(--color-accent-soft)',
                              borderColor: 'var(--color-accent)',
                              color: 'var(--color-accent)',
                              borderRadius: 'var(--radius-sm)',
                            }}
                            title={`Hạn nộp: ${d.title} (${d.due_time})`}
                          >
                            Hạn: <strong>{d.title}</strong>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Time Grid Body */}
            <div
              className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))] relative"
              style={{ height: `${TOTAL_HEIGHT}px`, backgroundColor: 'var(--color-surface)' }}
            >
              <div
                className="relative border-r"
                style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-canvas)' }}
              >
                {hours.slice(0, -1).map((hr, idx) => (
                  <div
                    key={hr}
                    className="absolute left-0 right-0 pr-2 text-right font-mono-num text-[11px] -translate-y-2"
                    style={{ top: `${idx * HOUR_HEIGHT}px`, color: 'var(--color-ink-muted)' }}
                  >
                    {idx > 0 ? `${String(hr).padStart(2, '0')}:00` : ''}
                  </div>
                ))}
              </div>

              {[1, 2, 3, 4, 5, 6, 7].map((dow) => {
                const dateStr = addDays(weekStart, dow - 1);
                const isToday = dateStr === today;
                const dayFixed = fixedSchedules.filter((f) => f.day_of_week === dow);
                const dayAvail = availabilitySlots.filter((a) => a.day_of_week === dow);
                const daySessions = studySessions.filter((s) => s.scheduled_date === dateStr);

                return (
                  <div
                    key={dow}
                    className="relative border-r last:border-r-0 min-w-0"
                    style={{
                      borderColor: 'var(--color-border)',
                      backgroundColor: isToday ? 'color-mix(in srgb, var(--color-ai-surface) 45%, transparent)' : 'transparent',
                    }}
                  >
                    {hours.slice(0, -1).map((hr, idx) => (
                      <div
                        key={hr}
                        className="absolute left-0 right-0 border-t"
                        style={{
                          top: `${idx * HOUR_HEIGHT}px`,
                          height: `${HOUR_HEIGHT}px`,
                          borderColor:
                            hr === 12 || hr === 18
                              ? 'var(--color-border)'
                              : 'color-mix(in srgb, var(--color-border) 45%, transparent)',
                        }}
                      />
                    ))}

                    {/* 1. Availability windows */}
                    {dayAvail.map((av) => {
                      const style = getBlockStyle(av.start_time, av.end_time);
                      return (
                        <div
                          key={`av-${av.id}`}
                          style={{
                            ...style,
                            backgroundColor: 'var(--color-success-soft)',
                            borderColor: 'var(--color-success)',
                            color: 'var(--color-success)',
                            borderRadius: 'var(--radius-sm)',
                          }}
                          className="absolute left-1 right-1 border border-dashed px-2 py-1 text-[10px] group z-10 overflow-hidden"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono-num font-medium truncate">
                              Rảnh {av.start_time}–{av.end_time}
                            </span>
                            <button
                              onClick={() =>
                                api.deleteAvailability(av.id).then(onRefresh).catch((e) => onError(e.message))
                              }
                              title="Xóa khung giờ rảnh"
                              className="opacity-0 group-hover:opacity-100 cursor-pointer shrink-0"
                              style={{ color: 'var(--color-danger)' }}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {/* 2. Fixed classes */}
                    {dayFixed.map((f) => {
                      const style = getBlockStyle(f.start_time, f.end_time);
                      const course = f.course_id ? courseMap.get(f.course_id) : undefined;
                      const accent = course?.color ?? '#18534f';
                      return (
                        <div
                          key={`fx-${f.id}`}
                          style={{
                            ...style,
                            borderColor: 'var(--color-border)',
                            borderLeftColor: accent,
                            backgroundColor: `${accent}18`,
                            color: 'var(--color-ink)',
                            borderRadius: 'var(--radius-sm)',
                          }}
                          className="absolute left-1 right-1 border border-l-4 px-2 py-1 text-[11px] group z-20 overflow-hidden"
                        >
                          <div className="flex items-start justify-between gap-1">
                            <span className="font-semibold leading-tight truncate">{f.title}</span>
                            <button
                              onClick={() =>
                                api.deleteFixedSchedule(f.id).then(onRefresh).catch((e) => onError(e.message))
                              }
                              title="Xóa lịch cố định"
                              className="opacity-0 group-hover:opacity-100 cursor-pointer shrink-0"
                              style={{ color: 'var(--color-danger)' }}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                          <div className="font-mono-num text-[10px] truncate" style={{ color: 'var(--color-ink-muted)' }}>
                            {f.start_time}–{f.end_time}
                            {f.location ? ` · ${f.location}` : ''}
                          </div>
                        </div>
                      );
                    })}

                    {/* 3. Approved AI Study Sessions */}
                    {daySessions.map((s) => {
                      const style = getBlockStyle(s.start_time, s.end_time);
                      const task = assignmentMap.get(s.assignment_id);
                      const isDone = s.status === 'completed';
                      return (
                        <div
                          key={`ss-${s.id}`}
                          style={{
                            ...style,
                            backgroundColor: isDone ? 'var(--color-success-soft)' : 'var(--color-ai-surface)',
                            borderColor: isDone ? 'var(--color-success)' : 'var(--color-primary)',
                            color: 'var(--color-ink)',
                            borderRadius: 'var(--radius-sm)',
                          }}
                          className="absolute left-1.5 right-1.5 border px-2 py-1 text-[11px] group z-30 overflow-hidden"
                        >
                          <div className="flex items-start justify-between gap-1">
                            <span className={`font-semibold leading-tight truncate ${isDone ? 'line-through opacity-65' : ''}`}>
                              {task?.title ?? s.note}
                            </span>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                onClick={() =>
                                  api
                                    .updateSessionStatus(s.id, isDone ? 'planned' : 'completed')
                                    .then(onRefresh)
                                    .catch((e) => onError(e.message))
                                }
                                title={isDone ? 'Đánh dấu chưa học' : 'Đánh dấu đã học'}
                                className="sf-btn p-0.5 cursor-pointer"
                                style={{
                                  backgroundColor: 'var(--color-surface)',
                                  color: 'var(--color-success)',
                                  borderRadius: 'var(--radius-sm)',
                                }}
                              >
                                <Check className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() =>
                                  api.deleteSession(s.id).then(onRefresh).catch((e) => onError(e.message))
                                }
                                title="Xóa phiên học"
                                className="opacity-0 group-hover:opacity-100 p-0.5 cursor-pointer"
                                style={{ color: 'var(--color-danger)' }}
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                          <div className="font-mono-num text-[10px]" style={{ color: 'var(--color-ink-muted)' }}>
                            {s.start_time}–{s.end_time}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Config Fixed Schedule & Availability */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleAddFixed} className="sf-sheet p-5 space-y-3">
          <h4 className="font-display text-base" style={{ color: 'var(--color-ink)' }}>
            Thêm lịch học cố định trên trường
          </h4>
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              required
              placeholder="Tên buổi học (VD: Toán cao cấp)"
              value={fixedTitle}
              onChange={(e) => setFixedTitle(e.target.value)}
              className="col-span-2 px-3 py-2 border text-sm"
              style={{
                backgroundColor: 'var(--color-canvas)',
                borderColor: 'var(--color-border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--color-ink)',
              }}
            />
            <select
              value={fixedDow}
              onChange={(e) => setFixedDow(Number(e.target.value))}
              className="px-3 py-2 border text-sm"
              style={{
                backgroundColor: 'var(--color-canvas)',
                borderColor: 'var(--color-border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--color-ink)',
              }}
            >
              {Object.entries(DAY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <select
              value={fixedCourseId}
              onChange={(e) => setFixedCourseId(e.target.value)}
              className="px-3 py-2 border text-sm"
              style={{
                backgroundColor: 'var(--color-canvas)',
                borderColor: 'var(--color-border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--color-ink)',
              }}
            >
              <option value="">-- Không gắn môn --</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="time"
              value={fixedStart}
              onChange={(e) => setFixedStart(e.target.value)}
              className="px-3 py-2 border text-sm font-mono-num"
              style={{
                backgroundColor: 'var(--color-canvas)',
                borderColor: 'var(--color-border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--color-ink)',
              }}
            />
            <input
              type="time"
              value={fixedEnd}
              onChange={(e) => setFixedEnd(e.target.value)}
              className="px-3 py-2 border text-sm font-mono-num"
              style={{
                backgroundColor: 'var(--color-canvas)',
                borderColor: 'var(--color-border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--color-ink)',
              }}
            />
            <input
              type="text"
              placeholder="Phòng học (tuỳ chọn, VD: P.301-B1)"
              value={fixedLocation}
              onChange={(e) => setFixedLocation(e.target.value)}
              className="col-span-2 px-3 py-2 border text-sm"
              style={{
                backgroundColor: 'var(--color-canvas)',
                borderColor: 'var(--color-border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--color-ink)',
              }}
            />
          </div>
          {fixedError && (
            <div
              className="p-2.5 border text-xs flex items-center justify-between gap-2"
              style={{
                backgroundColor: 'var(--color-danger-soft)',
                borderColor: 'var(--color-danger)',
                color: 'var(--color-danger)',
                borderRadius: 'var(--radius-md)',
              }}
            >
              <span>{fixedError}</span>
              <button
                type="button"
                onClick={() => setFixedError('')}
                className="font-semibold underline shrink-0 cursor-pointer"
              >
                Đóng
              </button>
            </div>
          )}
          <button
            type="submit"
            className="sf-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--color-ink)',
              color: 'var(--color-surface)',
              borderRadius: 'var(--radius-pill)',
            }}
          >
            <Plus className="w-3.5 h-3.5" /> Thêm lịch cố định
          </button>
        </form>

        <form onSubmit={handleAddAvail} className="sf-sheet p-5 space-y-3">
          <h4 className="font-display text-base" style={{ color: 'var(--color-ink)' }}>
            Khai báo khung giờ rảnh để AI xếp lịch
          </h4>
          <div className="grid grid-cols-3 gap-2.5">
            <select
              value={availDow}
              onChange={(e) => setAvailDow(Number(e.target.value))}
              className="px-3 py-2 border text-sm"
              style={{
                backgroundColor: 'var(--color-canvas)',
                borderColor: 'var(--color-border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--color-ink)',
              }}
            >
              {Object.entries(DAY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <input
              type="time"
              value={availStart}
              onChange={(e) => setAvailStart(e.target.value)}
              className="px-3 py-2 border text-sm font-mono-num"
              style={{
                backgroundColor: 'var(--color-canvas)',
                borderColor: 'var(--color-border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--color-ink)',
              }}
            />
            <input
              type="time"
              value={availEnd}
              onChange={(e) => setAvailEnd(e.target.value)}
              className="px-3 py-2 border text-sm font-mono-num"
              style={{
                backgroundColor: 'var(--color-canvas)',
                borderColor: 'var(--color-border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--color-ink)',
              }}
            />
          </div>
          <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
            Hệ thống tự động chặn khung giờ rảnh nếu trùng với lịch học cố định hoặc khung giờ đã khai báo.
          </p>
          {availError && (
            <div
              className="p-2.5 border text-xs flex items-center justify-between gap-2"
              style={{
                backgroundColor: 'var(--color-danger-soft)',
                borderColor: 'var(--color-danger)',
                color: 'var(--color-danger)',
                borderRadius: 'var(--radius-md)',
              }}
            >
              <span>{availError}</span>
              <button
                type="button"
                onClick={() => setAvailError('')}
                className="font-semibold underline shrink-0 cursor-pointer"
              >
                Đóng
              </button>
            </div>
          )}
          <button
            type="submit"
            className="sf-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--color-success)',
              color: 'var(--color-on-primary)',
              borderRadius: 'var(--radius-pill)',
            }}
          >
            <Plus className="w-3.5 h-3.5" /> Thêm khung giờ rảnh
          </button>
        </form>
      </div>
    </div>
  );
}
