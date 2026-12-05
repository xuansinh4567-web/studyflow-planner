import { useState, type FormEvent } from 'react';
import { Check, Plus, Sparkles, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import type { AiProposal, Assignment, Course } from '../types/api';

interface Props {
  courses: Course[];
  assignments: Assignment[];
  onRefresh: () => Promise<void>;
  onOpenProposal: (proposal: AiProposal) => void;
  onError: (msg: string) => void;
}

const COURSE_COLORS = ['#18534f', '#1f6f4a', '#b8431e', '#8b5e34', '#335c81', '#6d4c7d'];

export function TasksView({ courses, assignments, onRefresh, onOpenProposal, onError }: Props) {
  const [courseName, setCourseName] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [courseColor, setCourseColor] = useState(COURSE_COLORS[0]);

  const [selectedCourseId, setSelectedCourseId] = useState<number | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'todo' | 'in_progress' | 'done'>('all');

  const [title, setTitle] = useState('');
  const [taskCourseId, setTaskCourseId] = useState<string>('');
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [estimatedMinutes, setEstimatedMinutes] = useState(90);

  const [newSubtaskTitle, setNewSubtaskTitle] = useState<Record<number, string>>({});
  const [aiLoadingId, setAiLoadingId] = useState<number | null>(null);

  const effectiveCourseId = taskCourseId ? Number(taskCourseId) : courses[0]?.id;

  const handleAddCourse = async (e: FormEvent) => {
    e.preventDefault();
    if (!courseName.trim()) return;
    try {
      await api.createCourse({ name: courseName.trim(), code: courseCode.trim(), color: courseColor });
      setCourseName('');
      setCourseCode('');
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Lỗi tạo môn học');
    }
  };

  const handleAddAssignment = async (e: FormEvent) => {
    e.preventDefault();
    if (!effectiveCourseId) {
      onError('Hãy tạo ít nhất 1 môn học trước khi thêm bài tập.');
      return;
    }
    try {
      await api.createAssignment({
        courseId: effectiveCourseId,
        title: title.trim(),
        description: '',
        dueDate,
        dueTime: '23:59',
        priority,
        estimatedMinutes,
      });
      setTitle('');
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Lỗi tạo bài tập');
    }
  };

  const handleStatusChange = async (id: number, status: 'todo' | 'in_progress' | 'done') => {
    try {
      await api.updateAssignment(id, { status });
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Lỗi cập nhật trạng thái');
    }
  };

  const handleAiBreakdown = async (assignmentId: number) => {
    setAiLoadingId(assignmentId);
    try {
      const res = await api.proposeBreakdown(assignmentId);
      onOpenProposal(res.proposal);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Lỗi gọi AI');
    } finally {
      setAiLoadingId(null);
    }
  };

  const filtered = assignments.filter((a) => {
    if (selectedCourseId !== 'all' && a.course_id !== selectedCourseId) return false;
    if (statusFilter !== 'all' && a.status !== statusFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Courses Manager */}
      <section className="sf-sheet p-5 sm:p-6">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-display text-lg" style={{ color: 'var(--color-ink)' }}>
            Môn học của bạn
          </h3>
          <span className="font-mono-num text-xs" style={{ color: 'var(--color-ink-muted)' }}>
            {courses.length} môn
          </span>
        </div>

        <div className="flex flex-wrap gap-2 mb-4">
          <button
            onClick={() => setSelectedCourseId('all')}
            className="sf-btn px-3 py-1.5 text-xs font-medium border cursor-pointer"
            style={{
              borderRadius: 'var(--radius-pill)',
              backgroundColor: selectedCourseId === 'all' ? 'var(--color-primary)' : 'var(--color-canvas)',
              color: selectedCourseId === 'all' ? 'var(--color-on-primary)' : 'var(--color-ink)',
              borderColor: selectedCourseId === 'all' ? 'var(--color-primary)' : 'var(--color-border)',
            }}
          >
            Tất cả ({assignments.length})
          </button>
          {courses.map((c) => {
            const active = selectedCourseId === c.id;
            return (
              <div
                key={c.id}
                className="inline-flex items-center gap-1.5 pl-3 pr-2 py-1.5 text-xs font-medium border"
                style={{
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: active ? 'var(--color-primary)' : 'var(--color-surface)',
                  color: active ? 'var(--color-on-primary)' : 'var(--color-ink)',
                  borderColor: active ? 'var(--color-primary)' : 'var(--color-border)',
                }}
              >
                <button
                  onClick={() => setSelectedCourseId(c.id)}
                  className="inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                  <span>{c.name}</span>
                  {c.code && <span className="font-mono-num opacity-75">({c.code})</span>}
                </button>
                <button
                  onClick={() => {
                    if (window.confirm(`Xóa môn "${c.name}" sẽ xóa toàn bộ bài tập thuộc môn này. Tiếp tục?`)) {
                      api.deleteCourse(c.id).then(onRefresh).catch((err) => onError(err.message));
                    }
                  }}
                  title="Xóa môn học"
                  className="p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>

        <form onSubmit={handleAddCourse} className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            required
            placeholder="Tên môn học (VD: Giải tích 2)"
            value={courseName}
            onChange={(e) => setCourseName(e.target.value)}
            className="px-3.5 py-2 border text-sm flex-1 min-w-[180px]"
            style={{
              backgroundColor: 'var(--color-canvas)',
              borderColor: 'var(--color-border)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--color-ink)',
            }}
          />
          <input
            type="text"
            placeholder="Mã môn (tuỳ chọn)"
            value={courseCode}
            onChange={(e) => setCourseCode(e.target.value)}
            className="px-3.5 py-2 border text-sm w-36 font-mono-num"
            style={{
              backgroundColor: 'var(--color-canvas)',
              borderColor: 'var(--color-border)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--color-ink)',
            }}
          />
          <div className="flex items-center gap-1.5 px-1">
            {COURSE_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Chọn màu ${color}`}
                onClick={() => setCourseColor(color)}
                className={`w-6 h-6 rounded-full cursor-pointer sf-btn ${
                  courseColor === color ? 'ring-2 ring-offset-2' : ''
                }`}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
          <button
            type="submit"
            className="sf-btn inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium cursor-pointer"
            style={{
              backgroundColor: 'var(--color-ink)',
              color: 'var(--color-surface)',
              borderRadius: 'var(--radius-pill)',
            }}
          >
            <Plus className="w-4 h-4" /> Thêm môn
          </button>
        </form>
      </section>

      {/* Add Assignment */}
      <form onSubmit={handleAddAssignment} className="sf-sheet p-5 sm:p-6 space-y-3">
        <h3 className="font-display text-lg" style={{ color: 'var(--color-ink)' }}>
          Thêm bài tập mới
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            required
            placeholder="Tên bài tập / deadline..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="lg:col-span-2 px-3.5 py-2 border text-sm"
            style={{
              backgroundColor: 'var(--color-canvas)',
              borderColor: 'var(--color-border)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--color-ink)',
            }}
          />
          <select
            value={effectiveCourseId ?? ''}
            onChange={(e) => setTaskCourseId(e.target.value)}
            className="px-3 py-2 border text-sm"
            style={{
              backgroundColor: 'var(--color-canvas)',
              borderColor: 'var(--color-border)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--color-ink)',
            }}
          >
            {courses.length === 0 && <option value="">-- Chưa có môn học --</option>}
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            type="date"
            required
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="px-3 py-2 border text-sm font-mono-num"
            style={{
              backgroundColor: 'var(--color-canvas)',
              borderColor: 'var(--color-border)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--color-ink)',
            }}
          />
          <div className="flex gap-2">
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as 'low' | 'medium' | 'high')}
              className="flex-1 px-2.5 py-2 border text-sm"
              style={{
                backgroundColor: 'var(--color-canvas)',
                borderColor: 'var(--color-border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--color-ink)',
              }}
            >
              <option value="high">Ưu tiên Cao</option>
              <option value="medium">Trung bình</option>
              <option value="low">Thấp</option>
            </select>
            <input
              type="number"
              min={15}
              max={1200}
              step={15}
              value={estimatedMinutes}
              onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
              title="Thời gian ước lượng (phút)"
              className="w-20 px-2.5 py-2 border text-sm font-mono-num"
              style={{
                backgroundColor: 'var(--color-canvas)',
                borderColor: 'var(--color-border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--color-ink)',
              }}
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            className="sf-btn inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--color-primary)',
              color: 'var(--color-on-primary)',
              borderRadius: 'var(--radius-pill)',
            }}
          >
            <Plus className="w-4 h-4" /> Tạo bài tập
          </button>
        </div>
      </form>

      {/* Filter & Assignments List */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg" style={{ color: 'var(--color-ink)' }}>
            Danh sách bài tập (xếp theo độ ưu tiên)
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'todo', 'in_progress', 'done'] as const).map((st) => {
              const active = statusFilter === st;
              return (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className="sf-btn px-3 py-1 text-xs font-medium border cursor-pointer"
                  style={{
                    borderRadius: 'var(--radius-pill)',
                    backgroundColor: active ? 'var(--color-primary)' : 'var(--color-surface)',
                    color: active ? 'var(--color-on-primary)' : 'var(--color-ink-muted)',
                    borderColor: active ? 'var(--color-primary)' : 'var(--color-border)',
                  }}
                >
                  {st === 'all'
                    ? 'Tất cả'
                    : st === 'todo'
                    ? 'Chưa làm'
                    : st === 'in_progress'
                    ? 'Đang làm'
                    : 'Đã xong'}
                </button>
              );
            })}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="sf-sheet p-10 text-center text-sm" style={{ color: 'var(--color-ink-muted)' }}>
            Không có bài tập nào khớp bộ lọc.
          </div>
        ) : (
          filtered.map((a) => (
            <div
              key={a.id}
              className="sf-sheet p-5 space-y-3 border-l-4"
              style={{ borderLeftColor: a.course?.color ?? 'var(--color-primary)' }}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    {a.course && (
                      <span
                        className="px-2.5 py-0.5 text-xs font-medium text-white"
                        style={{
                          backgroundColor: a.course.color,
                          borderRadius: 'var(--radius-pill)',
                        }}
                      >
                        {a.course.name}
                      </span>
                    )}
                    <span
                      className="text-xs font-medium px-2 py-0.5"
                      style={{
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor:
                          a.priority === 'high'
                            ? 'var(--color-danger-soft)'
                            : a.priority === 'medium'
                            ? 'var(--color-warning-soft)'
                            : 'var(--color-surface-muted)',
                        color:
                          a.priority === 'high'
                            ? 'var(--color-danger)'
                            : a.priority === 'medium'
                            ? 'var(--color-warning)'
                            : 'var(--color-ink-muted)',
                      }}
                    >
                      {a.priority === 'high' ? 'Cao' : a.priority === 'medium' ? 'Trung bình' : 'Thấp'}
                    </span>
                    <span className="font-mono-num text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                      Hạn: <strong>{a.due_date}</strong> · ~{a.estimated_minutes}p
                    </span>
                  </div>
                  <h4
                    className={`text-base font-semibold mt-1.5 ${a.status === 'done' ? 'line-through opacity-55' : ''}`}
                    style={{ color: 'var(--color-ink)' }}
                  >
                    {a.title}
                  </h4>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={aiLoadingId === a.id}
                    onClick={() => handleAiBreakdown(a.id)}
                    className="sf-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border cursor-pointer"
                    style={{
                      backgroundColor: 'var(--color-ai-surface)',
                      borderColor: 'var(--color-primary)',
                      color: 'var(--color-primary)',
                      borderRadius: 'var(--radius-pill)',
                    }}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {aiLoadingId === a.id ? 'Đang tạo...' : 'AI Chia nhỏ'}
                  </button>
                  <select
                    value={a.status}
                    onChange={(e) =>
                      handleStatusChange(a.id, e.target.value as 'todo' | 'in_progress' | 'done')
                    }
                    className="px-2.5 py-1.5 border text-xs font-medium"
                    style={{
                      backgroundColor: 'var(--color-canvas)',
                      borderColor: 'var(--color-border)',
                      borderRadius: 'var(--radius-md)',
                      color: 'var(--color-ink)',
                    }}
                  >
                    <option value="todo">Chưa làm</option>
                    <option value="in_progress">Đang làm</option>
                    <option value="done">Đã xong</option>
                  </select>
                  <button
                    onClick={() =>
                      api.deleteAssignment(a.id).then(onRefresh).catch((err) => onError(err.message))
                    }
                    className="sf-btn p-1.5 cursor-pointer"
                    style={{ color: 'var(--color-ink-muted)' }}
                    title="Xóa bài tập"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Subtasks */}
              <div className="pt-2.5 border-t space-y-1.5" style={{ borderColor: 'var(--color-border)' }}>
                {a.subtasks.map((s) => (
                  <div key={s.id} className="flex items-center justify-between text-sm group">
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <button
                        type="button"
                        onClick={() =>
                          api
                            .toggleSubtask(s.id, !s.is_done)
                            .then(onRefresh)
                            .catch((err) => onError(err.message))
                        }
                        className="w-4 h-4 border flex items-center justify-center shrink-0"
                        style={{
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: s.is_done ? 'var(--color-success)' : 'var(--color-surface)',
                          borderColor: s.is_done ? 'var(--color-success)' : 'var(--color-border)',
                          color: 'var(--color-on-primary)',
                        }}
                      >
                        {s.is_done ? <Check className="w-3 h-3" /> : null}
                      </button>
                      <span
                        className={s.is_done ? 'line-through opacity-55' : ''}
                        style={{ color: 'var(--color-ink)' }}
                      >
                        {s.title}
                      </span>
                      <span className="font-mono-num text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                        ({s.estimated_minutes}p)
                      </span>
                    </label>
                    <button
                      onClick={() =>
                        api.deleteSubtask(s.id).then(onRefresh).catch((err) => onError(err.message))
                      }
                      className="opacity-0 group-hover:opacity-100 cursor-pointer"
                      style={{ color: 'var(--color-ink-muted)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const text = (newSubtaskTitle[a.id] ?? '').trim();
                    if (!text) return;
                    try {
                      await api.createSubtask(a.id, { title: text, estimatedMinutes: 30 });
                      setNewSubtaskTitle((prev) => ({ ...prev, [a.id]: '' }));
                      await onRefresh();
                    } catch (err) {
                      onError(err instanceof Error ? err.message : 'Lỗi thêm bước nhỏ');
                    }
                  }}
                  className="flex items-center gap-2 pt-1"
                >
                  <input
                    type="text"
                    placeholder="+ Thêm bước nhỏ thủ công..."
                    value={newSubtaskTitle[a.id] ?? ''}
                    onChange={(e) =>
                      setNewSubtaskTitle((prev) => ({ ...prev, [a.id]: e.target.value }))
                    }
                    className="flex-1 px-2.5 py-1.5 border text-xs"
                    style={{
                      backgroundColor: 'var(--color-canvas)',
                      borderColor: 'var(--color-border)',
                      borderRadius: 'var(--radius-sm)',
                      color: 'var(--color-ink)',
                    }}
                  />
                </form>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
