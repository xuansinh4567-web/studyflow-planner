import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BookOpen, CheckCircle2, ShieldCheck } from 'lucide-react';
import { api } from '../api/client';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (opts: {
            client_id: string;
            callback: (res: { credential?: string }) => void;
          }) => void;
          renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
        };
      };
    };
  }
}

export function AuthPage() {
  const { login, loginWithGoogle, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleClientId, setGoogleClientId] = useState<string | null>(null);
  const googleBtnRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    api
      .getGoogleConfig()
      .then((cfg) => {
        if (active && cfg.enabled && cfg.clientId) {
          setGoogleClientId(cfg.clientId);
        }
      })
      .catch(() => {
        // Ignore config fetch failure; fallback button shows setup hint
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!googleClientId || !googleBtnRef.current) return;

    const initGoogleButton = () => {
      const gsi = window.google?.accounts?.id;
      if (!gsi || !googleBtnRef.current) return;
      gsi.initialize({
        client_id: googleClientId,
        callback: async (res) => {
          if (!res.credential) return;
          setError('');
          setSubmitting(true);
          try {
            await loginWithGoogle(res.credential);
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Đăng nhập Google thất bại');
          } finally {
            setSubmitting(false);
          }
        },
      });
      googleBtnRef.current.innerHTML = '';
      gsi.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        width: 340,
        text: 'continue_with',
        shape: 'pill',
      });
    };

    if (window.google?.accounts?.id) {
      initGoogleButton();
      return;
    }

    const scriptId = 'google-gsi-script';
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = initGoogleButton;
      document.head.appendChild(script);
    } else {
      script.addEventListener('load', initGoogleButton);
      return () => script?.removeEventListener('load', initGoogleButton);
    }
  }, [googleClientId, loginWithGoogle]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(email, password, fullName);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Có lỗi xảy ra');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen sf-desk-canvas relative flex items-center justify-center p-4 sm:p-8">
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-6 items-stretch">
        {/* Left: Editorial Planner Desk Preview */}
        <section
          className="sf-sheet p-7 sm:p-9 flex flex-col justify-between gap-6"
          style={{ backgroundColor: 'var(--color-surface)' }}
        >
          <div>
            <div className="flex items-center gap-3 mb-6">
              <div
                className="w-10 h-10 flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--color-primary)',
                  color: 'var(--color-on-primary)',
                  borderRadius: 'var(--radius-md)',
                }}
              >
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <span className="font-display text-xl block leading-tight" style={{ color: 'var(--color-ink)' }}>
                  StudyFlow
                </span>
                <span
                  className="font-mono-num text-[11px] uppercase tracking-wider"
                  style={{ color: 'var(--color-ink-muted)' }}
                >
                  Academic Planner · HITL AI
                </span>
              </div>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl leading-snug mb-3" style={{ color: 'var(--color-ink)' }}>
              Biến lịch học và deadline rời rạc thành một tuần học sáng rõ.
            </h1>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
              Ghi bài tập theo môn, xem lưới giờ 07:00–22:00 không trùng lịch, và để AI chia nhỏ đầu việc từ khung giờ rảnh thực tế của bạn.
            </p>
          </div>

          {/* Mini Planner Artifact Fragment */}
          <div
            className="p-4 space-y-2.5 border"
            style={{
              backgroundColor: 'var(--color-canvas)',
              borderColor: 'var(--color-border)',
              borderRadius: 'var(--radius-md)',
            }}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono-num uppercase tracking-wide" style={{ color: 'var(--color-ink-muted)' }}>
                Mẫu tuần học · Thứ 2
              </span>
              <span
                className="px-2 py-0.5 text-[11px] font-medium inline-flex items-center gap-1"
                style={{
                  backgroundColor: 'var(--color-ai-surface)',
                  color: 'var(--color-primary)',
                  borderRadius: 'var(--radius-pill)',
                }}
              >
                <ShieldCheck className="w-3 h-3" /> Bạn duyệt trước
              </span>
            </div>
            <div
              className="p-2.5 border-l-4 text-xs flex items-center justify-between"
              style={{
                backgroundColor: 'var(--color-surface)',
                borderColor: 'var(--color-border)',
                borderLeftColor: 'var(--color-primary)',
                borderRadius: 'var(--radius-sm)',
              }}
            >
              <div>
                <div className="font-semibold" style={{ color: 'var(--color-ink)' }}>
                  Cấu trúc dữ liệu & Giải thuật
                </div>
                <div className="font-mono-num text-[11px]" style={{ color: 'var(--color-ink-muted)' }}>
                  07:30–09:30 · P.301-B1
                </div>
              </div>
              <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--color-success)' }} />
            </div>
            <div
              className="p-2.5 border border-dashed text-xs flex items-center justify-between"
              style={{
                backgroundColor: 'var(--color-success-soft)',
                borderColor: 'var(--color-success)',
                borderRadius: 'var(--radius-sm)',
                color: 'var(--color-success)',
              }}
            >
              <span className="font-medium">Phiên tự học AI xếp vào giờ rảnh</span>
              <span className="font-mono-num text-[11px]">19:00–21:00</span>
            </div>
          </div>
        </section>

        {/* Right: Auth Sheet */}
        <section className="sf-sheet p-7 sm:p-9 flex flex-col justify-center">
          <div
            role="tablist"
            aria-label="Chế độ tài khoản"
            className="grid grid-cols-2 p-1 mb-6 border"
            style={{
              backgroundColor: 'var(--color-surface-muted)',
              borderColor: 'var(--color-border)',
              borderRadius: 'var(--radius-pill)',
            }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className="sf-btn py-2 text-sm font-medium cursor-pointer"
              style={{
                borderRadius: 'var(--radius-pill)',
                backgroundColor: mode === 'login' ? 'var(--color-surface)' : 'transparent',
                color: mode === 'login' ? 'var(--color-ink)' : 'var(--color-ink-muted)',
              }}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className="sf-btn py-2 text-sm font-medium cursor-pointer"
              style={{
                borderRadius: 'var(--radius-pill)',
                backgroundColor: mode === 'register' ? 'var(--color-surface)' : 'transparent',
                color: mode === 'register' ? 'var(--color-ink)' : 'var(--color-ink-muted)',
              }}
            >
              Đăng ký
            </button>
          </div>

          {error && (
            <div
              className="mb-4 p-3 border text-sm"
              style={{
                backgroundColor: 'var(--color-danger-soft)',
                borderColor: 'var(--color-danger)',
                color: 'var(--color-danger)',
                borderRadius: 'var(--radius-md)',
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--color-ink)' }}>
                  Họ và tên
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nguyễn Văn A"
                  className="w-full px-3.5 py-2.5 border text-sm"
                  style={{
                    backgroundColor: 'var(--color-surface)',
                    borderColor: 'var(--color-border)',
                    borderRadius: 'var(--radius-md)',
                    color: 'var(--color-ink)',
                  }}
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--color-ink)' }}>
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="sinhvien@example.com"
                className="w-full px-3.5 py-2.5 border text-sm"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor: 'var(--color-border)',
                  borderRadius: 'var(--radius-md)',
                  color: 'var(--color-ink)',
                }}
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--color-ink)' }}>
                Mật khẩu
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 6 ký tự"
                className="w-full px-3.5 py-2.5 border text-sm"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor: 'var(--color-border)',
                  borderRadius: 'var(--radius-md)',
                  color: 'var(--color-ink)',
                }}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="sf-btn w-full py-2.5 px-4 font-semibold text-sm disabled:opacity-50 cursor-pointer"
              style={{
                backgroundColor: 'var(--color-primary)',
                color: 'var(--color-on-primary)',
                borderRadius: 'var(--radius-pill)',
              }}
            >
              {submitting ? 'Đang xử lý...' : mode === 'login' ? 'Vào bàn học' : 'Tạo sổ tay mới'}
            </button>
          </form>

          <div className="mt-5">
            <div className="relative flex items-center justify-center mb-4">
              <div className="w-full border-t" style={{ borderColor: 'var(--color-border)' }} />
              <span
                className="px-3 text-xs font-medium shrink-0"
                style={{ backgroundColor: 'var(--color-surface)', color: 'var(--color-ink-muted)' }}
              >
                hoặc
              </span>
            </div>

            {googleClientId ? (
              <div ref={googleBtnRef} className="flex justify-center min-h-[40px]" />
            ) : (
              <button
                type="button"
                onClick={() =>
                  setError('Chưa cấu hình GOOGLE_CLIENT_ID trong .env phía server để bật Google Sign-In.')
                }
                className="sf-btn w-full py-2.5 px-4 border text-sm font-medium inline-flex items-center justify-center gap-2.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-ink)',
                  borderRadius: 'var(--radius-pill)',
                }}
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
                  />
                </svg>
                <span>Tiếp tục với Google</span>
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
