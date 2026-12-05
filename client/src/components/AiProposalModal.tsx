import { useState, type CSSProperties } from 'react';
import { CheckCircle2, ShieldCheck, Sparkles, X, XCircle } from 'lucide-react';
import type { AiProposal, Assignment, BreakdownPayload, WeeklyPlanPayload } from '../types/api';

interface Props {
  proposal: AiProposal;
  assignments: Assignment[];
  onApprove: (proposalId: number, sha256: string, selectedIndices: number[]) => Promise<void>;
  onReject: (proposalId: number) => Promise<void>;
  onClose: () => void;
}

export function AiProposalModal({ proposal, assignments, onApprove, onReject, onClose }: Props) {
  const isBreakdown = proposal.kind === 'breakdown';
  const breakdown = isBreakdown ? (proposal.payload as BreakdownPayload) : null;
  const weekly = !isBreakdown ? (proposal.payload as WeeklyPlanPayload) : null;

  const totalItems = breakdown ? breakdown.steps.length : weekly ? weekly.sessions.length : 0;
  const [selected, setSelected] = useState<Set<number>>(
    () => new Set(Array.from({ length: totalItems }, (_, i) => i))
  );
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState('');

  const assignmentMap = new Map(assignments.map((a) => [a.id, a]));

  const toggleIndex = (idx: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const handleApprove = async () => {
    setBusy(true);
    setModalError('');
    try {
      await onApprove(proposal.id, proposal.payload_sha256, Array.from(selected));
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Không thể duyệt đề xuất');
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    setBusy(true);
    setModalError('');
    try {
      await onReject(proposal.id);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Không thể từ chối đề xuất');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="sf-modal-backdrop fixed inset-0 z-50 backdrop-blur-xs flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(28, 33, 30, 0.48)' }}
    >
      <div
        className="sf-modal-card w-full max-w-2xl max-h-[85vh] flex flex-col border"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-modal)',
        }}
      >
        <div
          className="flex items-center justify-between px-6 py-4 border-b"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 flex items-center justify-center"
              style={{
                backgroundColor: 'var(--color-ai-surface)',
                color: 'var(--color-primary)',
                borderRadius: 'var(--radius-md)',
              }}
            >
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg" style={{ color: 'var(--color-ink)' }}>
                {isBreakdown ? 'Duyệt đề xuất chia nhỏ bài tập' : 'Duyệt kế hoạch học tuần'}
              </h2>
              <p className="text-xs flex items-center gap-1.5" style={{ color: 'var(--color-ink-muted)' }}>
                <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--color-success)' }} />
                Chế độ kiểm duyệt HITL · Nguồn:{' '}
                <span className="font-mono-num">{proposal.provider}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="sf-btn p-1.5 cursor-pointer"
            style={{ color: 'var(--color-ink-muted)', borderRadius: 'var(--radius-md)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          {modalError && (
            <div
              className="p-3 border text-sm"
              style={{
                backgroundColor: 'var(--color-danger-soft)',
                borderColor: 'var(--color-danger)',
                color: 'var(--color-danger)',
                borderRadius: 'var(--radius-md)',
              }}
            >
              {modalError}
            </div>
          )}

          <div
            className="p-3.5 border text-sm"
            style={{
              backgroundColor: 'var(--color-ai-surface)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-ink)',
              borderRadius: 'var(--radius-md)',
            }}
          >
            {proposal.payload.rationale}
          </div>

          {totalItems === 0 ? (
            <p className="text-sm text-center py-6" style={{ color: 'var(--color-ink-muted)' }}>
              Không có mục nào được đề xuất. Hãy kiểm tra lại bài tập chưa xong hoặc khung giờ rảnh.
            </p>
          ) : (
            <div className="space-y-2">
              {breakdown?.steps.map((step, idx) => (
                <label
                  key={idx}
                  className="sf-stagger-item flex items-start gap-3 p-3 border cursor-pointer"
                  style={
                    {
                      '--stagger-i': Math.min(idx, 7),
                      backgroundColor: 'var(--color-canvas)',
                      borderColor: 'var(--color-border)',
                      borderRadius: 'var(--radius-md)',
                    } as CSSProperties
                  }
                >
                  <input
                    type="checkbox"
                    checked={selected.has(idx)}
                    onChange={() => toggleIndex(idx)}
                    className="mt-1"
                  />
                  <div className="flex-1">
                    <div className="text-sm font-medium" style={{ color: 'var(--color-ink)' }}>
                      {step.title}
                    </div>
                    <div className="font-mono-num text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>
                      Ước lượng: {step.estimatedMinutes} phút
                    </div>
                  </div>
                </label>
              ))}

              {weekly?.sessions.map((s, idx) => {
                const task = assignmentMap.get(s.assignmentId);
                return (
                  <label
                    key={idx}
                    className="sf-stagger-item flex items-start gap-3 p-3 border cursor-pointer"
                    style={
                      {
                        '--stagger-i': Math.min(idx, 7),
                        backgroundColor: 'var(--color-canvas)',
                        borderColor: 'var(--color-border)',
                        borderRadius: 'var(--radius-md)',
                      } as CSSProperties
                    }
                  >
                    <input
                      type="checkbox"
                      checked={selected.has(idx)}
                      onChange={() => toggleIndex(idx)}
                      className="mt-1"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                          {task?.title ?? `Bài tập #${s.assignmentId}`}
                        </span>
                        <span
                          className="font-mono-num text-xs font-medium px-2.5 py-0.5"
                          style={{
                            backgroundColor: 'var(--color-surface)',
                            border: '1px solid var(--color-border)',
                            color: 'var(--color-primary)',
                            borderRadius: 'var(--radius-pill)',
                          }}
                        >
                          {s.scheduledDate} · {s.startTime}–{s.endTime}
                        </span>
                      </div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--color-ink-muted)' }}>
                        {s.note}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <div
          className="flex items-center justify-end gap-3 px-6 py-4 border-t"
          style={{
            borderColor: 'var(--color-border)',
            backgroundColor: 'var(--color-canvas)',
            borderBottomLeftRadius: 'var(--radius-lg)',
            borderBottomRightRadius: 'var(--radius-lg)',
          }}
        >
          <button
            type="button"
            disabled={busy}
            onClick={handleReject}
            className="sf-btn inline-flex items-center gap-1.5 px-4 py-2 border text-sm font-medium cursor-pointer"
            style={{
              backgroundColor: 'var(--color-surface)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-ink)',
              borderRadius: 'var(--radius-pill)',
            }}
          >
            <XCircle className="w-4 h-4" style={{ color: 'var(--color-danger)' }} />
            Từ chối
          </button>
          <button
            type="button"
            disabled={busy || selected.size === 0}
            onClick={handleApprove}
            className="sf-btn inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold disabled:opacity-50 cursor-pointer"
            style={{
              backgroundColor: 'var(--color-primary)',
              color: 'var(--color-on-primary)',
              borderRadius: 'var(--radius-pill)',
            }}
          >
            <CheckCircle2 className="w-4 h-4" />
            {busy ? 'Đang áp dụng...' : `Duyệt & Áp dụng (${selected.size})`}
          </button>
        </div>
      </div>
    </div>
  );
}
