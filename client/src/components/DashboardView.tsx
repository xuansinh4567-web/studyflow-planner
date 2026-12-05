import { AlertTriangle, ArrowRight, CheckCircle2, Clock, Database, ListTodo } from 'lucide-react';
import type { Assignment, DashboardStats } from '../types/api';

interface Props {
  stats: DashboardStats | null;
  assignments: Assignment[];
  onGoToTasks: () => void;
  onGoToSchedule: () => void;
  onSeedDemo: () => Promise<void>;
  seeding: boolean;
}

export function DashboardView({
  stats,
  assignments,
  onGoToTasks,
  onGoToSchedule,
  onSeedDemo,
  seeding,
}: Props) {
  const urgent = assignments.filter((a) => a.status !== 'done').slice(0, 5);
  const isEmpty = (stats?.total ?? 0) === 0 && (stats?.byCourse.length ?? 0) === 0;

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span
            className="font-mono-num text-[11px] uppercase tracking-wider block mb-1"
            style={{ color: 'var(--color-ink-muted)' }}
          >
            Bàn học cá nhân · Tuần hiện tại
          </span>
          <h1 className="font-display text-2xl sm:text-3xl" style={{ color: 'var(--color-ink)' }}>
            Tổng quan tiến độ học tập
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={onGoToSchedule}
            className="sf-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium border cursor-pointer"
            style={{
              backgroundColor: 'var(--color-surface)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-ink)',
              borderRadius: 'var(--radius-pill)',
            }}
          >
            Mở lịch tuần
          </button>
          <button
            onClick={onGoToTasks}
            className="sf-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--color-primary)',
              color: 'var(--color-on-primary)',
              borderRadius: 'var(--radius-pill)',
            }}
          >
            Quản lý bài tập <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {isEmpty && (
        <div
          className="p-5 sm:p-6 border flex flex-wrap items-center justify-between gap-4"
          style={{
            backgroundColor: 'var(--color-primary)',
            borderColor: 'var(--color-primary)',
            color: 'var(--color-on-primary)',
            borderRadius: 'var(--radius-lg)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="max-w-xl">
            <h2 className="font-display text-lg sm:text-xl">Chào mừng bạn đến với StudyFlow!</h2>
            <p className="text-xs sm:text-sm opacity-90 mt-1">
              Sổ tay đang trống. Nạp ngay bộ dữ liệu mẫu (4 môn học, 6 bài tập, lịch học cố định & khung giờ rảnh) để trải nghiệm đầy đủ tính năng.
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={onSeedDemo}
            className="sf-btn inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold disabled:opacity-60 cursor-pointer"
            style={{
              backgroundColor: 'var(--color-surface)',
              color: 'var(--color-primary)',
              borderRadius: 'var(--radius-pill)',
            }}
          >
            <Database className="w-4 h-4" />
            {seeding ? 'Đang nạp...' : 'Nạp dữ liệu mẫu'}
          </button>
        </div>
      )}

      {/* 4 Index Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="TỔNG BÀI TẬP"
          value={stats?.total ?? 0}
          sub={`${stats?.completionRate ?? 0}% hoàn thành`}
          icon={<ListTodo className="w-5 h-5" />}
          toneBg="var(--color-ai-surface)"
          toneInk="var(--color-primary)"
        />
        <StatCard
          label="ĐÃ HOÀN THÀNH"
          value={stats?.done ?? 0}
          sub={`${stats?.inProgress ?? 0} đang làm`}
          icon={<CheckCircle2 className="w-5 h-5" />}
          toneBg="var(--color-success-soft)"
          toneInk="var(--color-success)"
        />
        <StatCard
          label="HẠN TRONG TUẦN"
          value={stats?.dueThisWeek ?? 0}
          sub="7 ngày tới"
          icon={<Clock className="w-5 h-5" />}
          toneBg="var(--color-warning-soft)"
          toneInk="var(--color-warning)"
        />
        <StatCard
          label="QUÁ HẠN"
          value={stats?.overdue ?? 0}
          sub="Cần xử lý ngay"
          icon={<AlertTriangle className="w-5 h-5" />}
          toneBg="var(--color-danger-soft)"
          toneInk="var(--color-danger)"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-6">
        {/* Top Priority Index Sheet */}
        <section className="sf-sheet p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4 pb-3 border-b" style={{ borderColor: 'var(--color-border)' }}>
            <h3 className="font-display text-lg" style={{ color: 'var(--color-ink)' }}>
              Việc ưu tiên hàng đầu
            </h3>
            <button
              onClick={onGoToTasks}
              className="text-xs font-semibold cursor-pointer"
              style={{ color: 'var(--color-primary)' }}
            >
              Xem tất cả →
            </button>
          </div>
          {urgent.length === 0 ? (
            <p className="text-sm py-8 text-center" style={{ color: 'var(--color-ink-muted)' }}>
              Không có bài tập nào đang chờ xử lý.
            </p>
          ) : (
            <div className="space-y-2.5">
              {urgent.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between gap-3 p-3.5 border border-l-4"
                  style={{
                    backgroundColor: 'var(--color-canvas)',
                    borderColor: 'var(--color-border)',
                    borderLeftColor: a.course?.color ?? 'var(--color-primary)',
                    borderRadius: 'var(--radius-md)',
                  }}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate" style={{ color: 'var(--color-ink)' }}>
                      {a.title}
                    </div>
                    <p className="font-mono-num text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>
                      {a.course?.name} · Hạn {a.due_date} ({a.due_time})
                    </p>
                  </div>
                  <span
                    className="font-mono-num text-xs font-semibold px-2.5 py-1 shrink-0"
                    style={{
                      backgroundColor: 'var(--color-accent-soft)',
                      color: 'var(--color-accent)',
                      borderRadius: 'var(--radius-pill)',
                    }}
                  >
                    {a.priorityScore}đ
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Per-Course Progress */}
        <section className="sf-sheet p-5 sm:p-6">
          <div className="mb-4 pb-3 border-b" style={{ borderColor: 'var(--color-border)' }}>
            <h3 className="font-display text-lg" style={{ color: 'var(--color-ink)' }}>
              Tiến độ theo môn học
            </h3>
          </div>
          {!stats || stats.byCourse.length === 0 ? (
            <p className="text-sm py-8 text-center" style={{ color: 'var(--color-ink-muted)' }}>
              Chưa có môn học nào.
            </p>
          ) : (
            <div className="space-y-4">
              {stats.byCourse.map((c) => (
                <div key={c.courseId}>
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <span className="font-medium flex items-center gap-2" style={{ color: 'var(--color-ink)' }}>
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                      {c.courseName}
                    </span>
                    <span className="font-mono-num text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                      {c.done}/{c.total} ({c.completionRate}%)
                    </span>
                  </div>
                  <div
                    className="h-2 overflow-hidden"
                    style={{
                      backgroundColor: 'var(--color-surface-muted)',
                      borderRadius: 'var(--radius-pill)',
                    }}
                  >
                    <div
                      className="h-full sf-progress-fill"
                      style={{
                        transform: `scaleX(${c.completionRate / 100})`,
                        backgroundColor: c.color,
                        borderRadius: 'var(--radius-pill)',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
  icon,
  toneBg,
  toneInk,
}: {
  label: string;
  value: number;
  sub: string;
  icon: React.ReactNode;
  toneBg: string;
  toneInk: string;
}) {
  return (
    <div className="sf-sheet p-5 flex items-start justify-between">
      <div>
        <p className="font-mono-num text-[11px] font-medium tracking-wider" style={{ color: 'var(--color-ink-muted)' }}>
          {label}
        </p>
        <p className="font-mono-num text-3xl font-semibold mt-1.5" style={{ color: 'var(--color-ink)' }}>
          {value}
        </p>
        <p className="text-xs mt-1" style={{ color: 'var(--color-ink-muted)' }}>
          {sub}
        </p>
      </div>
      <div
        className="w-10 h-10 flex items-center justify-center shrink-0"
        style={{
          backgroundColor: toneBg,
          color: toneInk,
          borderRadius: 'var(--radius-md)',
        }}
      >
        {icon}
      </div>
    </div>
  );
}
