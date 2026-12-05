import { Activity, AlertCircle, CheckCircle2, RefreshCw, ShieldAlert } from 'lucide-react';
import type { AiTrace } from '../types/api';

interface Props {
  traces: AiTrace[];
  onRefresh: () => Promise<void>;
}

export function AiTracesView({ traces, onRefresh }: Props) {
  return (
    <div className="space-y-4">
      <div className="sf-sheet p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 flex items-center justify-center"
            style={{
              backgroundColor: 'var(--color-ai-surface)',
              color: 'var(--color-primary)',
              borderRadius: 'var(--radius-md)',
            }}
          >
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-lg" style={{ color: 'var(--color-ink)' }}>
              Nhật ký thực thi AI (Traces)
            </h3>
            <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
              Theo dõi run_id, provider, model, số lần sửa lỗi Output Gate, độ trễ và quyết định (đã khử secret)
            </p>
          </div>
        </div>
        <button
          onClick={onRefresh}
          className="sf-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 border text-xs font-medium cursor-pointer"
          style={{
            backgroundColor: 'var(--color-surface)',
            borderColor: 'var(--color-border)',
            color: 'var(--color-ink)',
            borderRadius: 'var(--radius-pill)',
          }}
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Làm mới
        </button>
      </div>

      {traces.length === 0 ? (
        <div className="sf-sheet p-10 text-center text-sm" style={{ color: 'var(--color-ink-muted)' }}>
          Chưa có lượt gọi AI nào. Hãy thử bấm "AI Chia nhỏ" hoặc "AI Lập kế hoạch tuần".
        </div>
      ) : (
        <div className="space-y-3">
          {traces.map((t) => (
            <div key={t.id} className="sf-sheet p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <DecisionBadge decision={t.decision} />
                  <span className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                    {t.operation === 'breakdown' ? 'Chia nhỏ bài tập' : 'Lập kế hoạch tuần'}
                  </span>
                  <span
                    className="font-mono-num text-xs px-2.5 py-0.5"
                    style={{
                      backgroundColor: 'var(--color-surface-muted)',
                      color: 'var(--color-ink)',
                      borderRadius: 'var(--radius-pill)',
                    }}
                  >
                    {t.provider}/{t.model}
                  </span>
                </div>
                <span className="font-mono-num text-xs truncate max-w-full" style={{ color: 'var(--color-ink-muted)' }}>
                  run: {t.run_id.slice(0, 8)}… · {t.latency_ms}ms
                </span>
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                <span>
                  Prompt: <code className="font-mono-num" style={{ color: 'var(--color-ink)' }}>{t.prompt_version}</code>
                </span>
                <span>
                  Lần thử Output Gate: <strong className="font-mono-num" style={{ color: 'var(--color-ink)' }}>{t.attempts}</strong>
                </span>
                <span>
                  Tokens: <strong className="font-mono-num" style={{ color: 'var(--color-ink)' }}>{t.input_tokens}</strong> in /{' '}
                  <strong className="font-mono-num" style={{ color: 'var(--color-ink)' }}>{t.output_tokens}</strong> out
                </span>
                <span>
                  Input hash: <code className="font-mono-num" style={{ color: 'var(--color-ink)' }}>{t.input_hash.slice(0, 10)}</code>
                </span>
              </div>

              {t.error_summary && (
                <div
                  className="p-2.5 border text-xs break-words"
                  style={{
                    backgroundColor: 'var(--color-warning-soft)',
                    borderColor: 'var(--color-warning)',
                    color: 'var(--color-warning)',
                    borderRadius: 'var(--radius-sm)',
                  }}
                >
                  Ghi chú/Lỗi: {t.error_summary}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function DecisionBadge({ decision }: { decision: AiTrace['decision'] }) {
  if (decision === 'ESCALATE_HUMAN') {
    return (
      <span
        className="inline-flex items-center gap-1 px-2.5 py-0.5 border text-xs font-medium"
        style={{
          backgroundColor: 'var(--color-success-soft)',
          borderColor: 'var(--color-success)',
          color: 'var(--color-success)',
          borderRadius: 'var(--radius-pill)',
        }}
      >
        <CheckCircle2 className="w-3 h-3" /> LLM → Chờ duyệt
      </span>
    );
  }
  if (decision === 'FALLBACK') {
    return (
      <span
        className="inline-flex items-center gap-1 px-2.5 py-0.5 border text-xs font-medium"
        style={{
          backgroundColor: 'var(--color-warning-soft)',
          borderColor: 'var(--color-warning)',
          color: 'var(--color-warning)',
          borderRadius: 'var(--radius-pill)',
        }}
      >
        <AlertCircle className="w-3 h-3" /> Fallback T0
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 px-2.5 py-0.5 border text-xs font-medium"
      style={{
        backgroundColor: 'var(--color-danger-soft)',
        borderColor: 'var(--color-danger)',
        color: 'var(--color-danger)',
        borderRadius: 'var(--radius-pill)',
      }}
    >
      <ShieldAlert className="w-3 h-3" /> {decision}
    </span>
  );
}
