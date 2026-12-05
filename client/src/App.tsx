import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import {
  Activity,
  Bell,
  BookOpen,
  CalendarDays,
  Database,
  LayoutDashboard,
  ListChecks,
  LogOut,
} from 'lucide-react';
import { api } from './api/client';
import { AiProposalModal } from './components/AiProposalModal';
import { AiTracesView } from './components/AiTracesView';
import { DashboardView } from './components/DashboardView';
import { TasksView } from './components/TasksView';
import { ThemeToggle } from './components/ThemeToggle';
import { WeeklyScheduleView } from './components/WeeklyScheduleView';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { AuthPage } from './pages/AuthPage';
import type {
  AiProposal,
  AiTrace,
  Assignment,
  AvailabilitySlot,
  Course,
  DashboardStats,
  FixedSchedule,
  StudySession,
} from './types/api';
import { getMondayOfWeek } from './utils/date';

type Tab = 'dashboard' | 'tasks' | 'schedule' | 'traces';

const TAB_ORDER: Tab[] = ['dashboard', 'tasks', 'schedule', 'traces'];

function MainApp() {
  const { user, loading, logout } = useAuth();
  const [tab, setTab] = useState<Tab>('dashboard');
  const [dir, setDir] = useState<1 | -1>(1);
  const tablistRef = useRef<HTMLDivElement>(null);
  const [ind, setInd] = useState({ x: 0, w: 0, ready: false });

  const [weekStart, setWeekStart] = useState(() => getMondayOfWeek());
  const [courses, setCourses] = useState<Course[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [fixedSchedules, setFixedSchedules] = useState<FixedSchedule[]>([]);
  const [availabilitySlots, setAvailabilitySlots] = useState<AvailabilitySlot[]>([]);
  const [studySessions, setStudySessions] = useState<StudySession[]>([]);
  const [pendingProposals, setPendingProposals] = useState<AiProposal[]>([]);
  const [traces, setTraces] = useState<AiTrace[]>([]);
  const [activeProposal, setActiveProposal] = useState<AiProposal | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [seeding, setSeeding] = useState(false);

  const selectTab = (next: Tab) => {
    if (next === tab) return;
    setDir(TAB_ORDER.indexOf(next) > TAB_ORDER.indexOf(tab) ? 1 : -1);
    setTab(next);
  };

  const refreshAll = useCallback(async () => {
    if (!user) return;
    try {
      const [cRes, aRes, sRes, wRes, pRes, tRes] = await Promise.all([
        api.listCourses(),
        api.listAssignments(),
        api.getStats(),
        api.getWeekSchedule(weekStart),
        api.listPendingProposals(),
        api.listTraces(),
      ]);
      setCourses(cRes.courses);
      setAssignments(aRes.assignments);
      setStats(sRes.stats);
      setFixedSchedules(wRes.fixedSchedules);
      setAvailabilitySlots(wRes.availabilitySlots);
      setStudySessions(wRes.studySessions);
      setPendingProposals(pRes.proposals);
      setTraces(tRes.traces);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tải dữ liệu');
    }
  }, [user, weekStart]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const measureIndicator = useCallback(() => {
    const list = tablistRef.current;
    if (!list) return;
    const activeIndex = TAB_ORDER.indexOf(tab);
    const activeEl = list.querySelectorAll<HTMLElement>('[data-sf-tab]')[activeIndex];
    if (activeEl && activeEl.offsetWidth > 0) {
      const inset = Math.min(12, Math.floor(activeEl.offsetWidth * 0.14));
      setInd({
        x: activeEl.offsetLeft + inset,
        w: Math.max(1, activeEl.offsetWidth - inset * 2),
        ready: true,
      });
    }
  }, [tab]);

  useLayoutEffect(() => {
    measureIndicator();
  }, [measureIndicator, user]);

  useEffect(() => {
    window.addEventListener('resize', measureIndicator);
    document.fonts?.ready?.then(() => measureIndicator());
    return () => window.removeEventListener('resize', measureIndicator);
  }, [measureIndicator]);

  const handleTabKeyDown = (e: KeyboardEvent) => {
    const idx = TAB_ORDER.indexOf(tab);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = TAB_ORDER[(idx + 1) % TAB_ORDER.length];
      selectTab(next);
      const btns = (e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[data-sf-tab]');
      btns[(idx + 1) % TAB_ORDER.length]?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prevIdx = (idx - 1 + TAB_ORDER.length) % TAB_ORDER.length;
      selectTab(TAB_ORDER[prevIdx]);
      const btns = (e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[data-sf-tab]');
      btns[prevIdx]?.focus();
    }
  };

  const handleSeedDemo = async () => {
    const hasExisting =
      courses.length > 0 ||
      assignments.length > 0 ||
      fixedSchedules.length > 0 ||
      availabilitySlots.length > 0;

    if (
      hasExisting &&
      !window.confirm(
        'Tài khoản hiện đang có dữ liệu. Bạn có muốn thay thế toàn bộ bằng bộ dữ liệu mẫu sạch để test không?'
      )
    ) {
      return;
    }

    setSeeding(true);
    setErrorMsg('');
    try {
      await api.seedDemoData(hasExisting);
      await refreshAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể nạp dữ liệu mẫu');
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen sf-desk-canvas flex items-center justify-center text-sm" style={{ color: 'var(--color-ink-muted)' }}>
        Đang mở sổ tay học tập...
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  const navItems: Array<{ id: Tab; label: string; shortLabel: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: 'Tổng quan', shortLabel: 'Tổng quan', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'tasks', label: 'Môn & Bài tập', shortLabel: 'Bài tập', icon: <ListChecks className="w-4 h-4" /> },
    { id: 'schedule', label: 'Lịch tuần', shortLabel: 'Lịch tuần', icon: <CalendarDays className="w-4 h-4" /> },
    { id: 'traces', label: 'Nhật ký AI', shortLabel: 'AI Trace', icon: <Activity className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen sf-desk-canvas overflow-x-hidden">
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-sm"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--color-surface) 92%, transparent)',
          borderColor: 'var(--color-border)',
        }}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 shrink-0">
            <div
              className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center"
              style={{
                backgroundColor: 'var(--color-primary)',
                color: 'var(--color-on-primary)',
                borderRadius: 'var(--radius-md)',
              }}
            >
              <BookOpen className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div>
              <span className="font-display text-base sm:text-lg leading-none block" style={{ color: 'var(--color-ink)' }}>
                StudyFlow
              </span>
              <span
                className="font-mono-num text-[10px] uppercase tracking-wider hidden lg:block"
                style={{ color: 'var(--color-ink-muted)' }}
              >
                Planner Desk
              </span>
            </div>
          </div>

          {/* Desktop Sliding Indicator Tabs */}
          <nav
            ref={tablistRef}
            role="tablist"
            aria-label="Điều hướng chính"
            onKeyDown={handleTabKeyDown}
            className="hidden md:inline-flex sf-tablist"
          >
            {ind.ready && (
              <span
                aria-hidden="true"
                className="sf-tab-indicator"
                style={{ transform: `translateX(${ind.x}px) scaleX(${ind.w})` }}
              />
            )}
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  role="tab"
                  data-sf-tab="true"
                  id={`tab-${item.id}`}
                  aria-selected={active}
                  aria-controls={`panel-${item.id}`}
                  tabIndex={active ? 0 : -1}
                  onClick={() => selectTab(item.id)}
                  className="sf-tab-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-medium cursor-pointer"
                  style={{
                    borderRadius: 'var(--radius-pill)',
                    backgroundColor: active ? 'var(--color-surface)' : 'transparent',
                    boxShadow: active ? '0 1px 2px rgba(28, 33, 30, 0.06)' : 'none',
                    color: active ? 'var(--color-ink)' : 'var(--color-ink-muted)',
                  }}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <ThemeToggle />
            <button
              onClick={handleSeedDemo}
              disabled={seeding}
              title="Nạp dữ liệu mẫu để test"
              className="sf-btn inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 border text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--color-surface)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-ink)',
                borderRadius: 'var(--radius-pill)',
              }}
            >
              <Database className="w-3.5 h-3.5" style={{ color: 'var(--color-primary)' }} />
              <span className="hidden sm:inline">{seeding ? 'Đang nạp...' : 'Dữ liệu mẫu'}</span>
            </button>
            {pendingProposals.length > 0 && (
              <button
                onClick={() => setActiveProposal(pendingProposals[0])}
                className="sf-btn inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-accent-soft)',
                  borderColor: 'var(--color-accent)',
                  color: 'var(--color-accent)',
                  borderRadius: 'var(--radius-pill)',
                }}
              >
                <Bell className="w-3.5 h-3.5 shrink-0" />
                <span className="font-mono-num">{pendingProposals.length}</span>
                <span className="hidden sm:inline">chờ duyệt</span>
              </button>
            )}
            <span className="text-xs font-medium hidden lg:inline px-1" style={{ color: 'var(--color-ink-muted)' }}>
              {user.fullName}
            </span>
            <button
              onClick={logout}
              title="Đăng xuất"
              className="sf-btn p-2 cursor-pointer"
              style={{
                color: 'var(--color-ink-muted)',
                borderRadius: 'var(--radius-md)',
              }}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Accessible Tab Strip (375px safe) */}
        <nav
          role="tablist"
          aria-label="Điều hướng di động"
          onKeyDown={handleTabKeyDown}
          className="md:hidden grid grid-cols-4 gap-1 px-2 py-1.5 border-t"
          style={{
            borderColor: 'var(--color-border)',
            backgroundColor: 'var(--color-surface-muted)',
          }}
        >
          {navItems.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                role="tab"
                data-sf-tab="true"
                aria-selected={active}
                aria-controls={`panel-${item.id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => selectTab(item.id)}
                className="sf-btn flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium cursor-pointer"
                style={{
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: active ? 'var(--color-surface)' : 'transparent',
                  color: active ? 'var(--color-primary)' : 'var(--color-ink-muted)',
                }}
              >
                {item.icon}
                <span className="truncate max-w-full px-0.5">{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </header>

      <main className="max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-7">
        {errorMsg && (
          <div
            className="mb-5 p-3.5 border text-sm flex items-center justify-between gap-3"
            style={{
              backgroundColor: 'var(--color-danger-soft)',
              borderColor: 'var(--color-danger)',
              color: 'var(--color-danger)',
              borderRadius: 'var(--radius-md)',
            }}
          >
            <span className="break-words">{errorMsg}</span>
            <button
              onClick={() => setErrorMsg('')}
              className="text-xs font-semibold underline shrink-0 cursor-pointer"
            >
              Đóng
            </button>
          </div>
        )}

        <div className="sf-panels">
          <div
            key={tab}
            role="tabpanel"
            id={`panel-${tab}`}
            aria-labelledby={`tab-${tab}`}
            className="sf-panel"
            style={{ '--dir': dir } as CSSProperties}
          >
            {tab === 'dashboard' && (
              <DashboardView
                stats={stats}
                assignments={assignments}
                onGoToTasks={() => selectTab('tasks')}
                onGoToSchedule={() => selectTab('schedule')}
                onSeedDemo={handleSeedDemo}
                seeding={seeding}
              />
            )}
            {tab === 'tasks' && (
              <TasksView
                courses={courses}
                assignments={assignments}
                onRefresh={refreshAll}
                onOpenProposal={(p) => {
                  setActiveProposal(p);
                  refreshAll();
                }}
                onError={setErrorMsg}
              />
            )}
            {tab === 'schedule' && (
              <WeeklyScheduleView
                weekStart={weekStart}
                onChangeWeek={setWeekStart}
                courses={courses}
                assignments={assignments}
                fixedSchedules={fixedSchedules}
                availabilitySlots={availabilitySlots}
                studySessions={studySessions}
                onRefresh={refreshAll}
                onOpenProposal={(p) => {
                  setActiveProposal(p);
                  refreshAll();
                }}
                onSeedDemo={handleSeedDemo}
                seeding={seeding}
                onError={setErrorMsg}
              />
            )}
            {tab === 'traces' && <AiTracesView traces={traces} onRefresh={refreshAll} />}
          </div>
        </div>
      </main>

      {activeProposal && (
        <AiProposalModal
          proposal={activeProposal}
          assignments={assignments}
          onClose={() => setActiveProposal(null)}
          onApprove={async (id, sha, indices) => {
            await api.approveProposal(id, sha, indices);
            const remaining = pendingProposals.filter((p) => p.id !== id);
            setActiveProposal(remaining[0] ?? null);
            await refreshAll();
          }}
          onReject={async (id) => {
            await api.rejectProposal(id);
            const remaining = pendingProposals.filter((p) => p.id !== id);
            setActiveProposal(remaining[0] ?? null);
            await refreshAll();
          }}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <MainApp />
      </AuthProvider>
    </ThemeProvider>
  );
}
