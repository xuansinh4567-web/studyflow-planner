import type { SqliteDb } from '../config/db.js';

export interface AiProposalRow {
  id: number;
  user_id: number;
  kind: 'breakdown' | 'weekly_plan';
  target_id: number | null;
  provider: string;
  payload_json: string;
  payload_sha256: string;
  status: 'pending_review' | 'approved' | 'rejected';
  expires_at: string;
  created_at: string;
  decided_at: string | null;
}

export class ProposalRepo {
  constructor(private readonly db: SqliteDb) {}

  create(data: {
    userId: number;
    kind: 'breakdown' | 'weekly_plan';
    targetId: number | null;
    provider: string;
    payloadJson: string;
    payloadSha256: string;
    expiresAt: string;
  }): AiProposalRow {
    const res = this.db
      .prepare(
        `INSERT INTO ai_proposals (user_id, kind, target_id, provider, payload_json, payload_sha256, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        data.userId,
        data.kind,
        data.targetId,
        data.provider,
        data.payloadJson,
        data.payloadSha256,
        data.expiresAt
      );
    return this.findById(data.userId, Number(res.lastInsertRowid))!;
  }

  findById(userId: number, id: number): AiProposalRow | undefined {
    return this.db
      .prepare('SELECT * FROM ai_proposals WHERE id = ? AND user_id = ?')
      .get(id, userId) as AiProposalRow | undefined;
  }

  listPending(userId: number): AiProposalRow[] {
    return this.db
      .prepare(
        `SELECT * FROM ai_proposals
         WHERE user_id = ? AND status = 'pending_review'
         ORDER BY created_at DESC, id DESC`
      )
      .all(userId) as unknown as AiProposalRow[];
  }

  markDecided(
    userId: number,
    id: number,
    status: 'approved' | 'rejected'
  ): boolean {
    const res = this.db
      .prepare(
        `UPDATE ai_proposals
         SET status = ?, decided_at = ?
         WHERE id = ? AND user_id = ? AND status = 'pending_review'`
      )
      .run(status, new Date().toISOString(), id, userId);
    return Number(res.changes) > 0;
  }
}
