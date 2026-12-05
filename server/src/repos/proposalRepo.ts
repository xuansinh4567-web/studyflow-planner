import type { DbExecutor } from '../config/db.js';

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
  constructor(private readonly db: DbExecutor) {}

  async create(data: {
    userId: number;
    kind: 'breakdown' | 'weekly_plan';
    targetId: number | null;
    provider: string;
    payloadJson: string;
    payloadSha256: string;
    expiresAt: string;
  }): Promise<AiProposalRow> {
    const res = await this.db.run(
      `INSERT INTO ai_proposals (user_id, kind, target_id, provider, payload_json, payload_sha256, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        data.userId,
        data.kind,
        data.targetId,
        data.provider,
        data.payloadJson,
        data.payloadSha256,
        data.expiresAt,
      ]
    );
    return (await this.findById(data.userId, res.lastInsertRowid))!;
  }

  async findById(userId: number, id: number): Promise<AiProposalRow | undefined> {
    return this.db.queryOne<AiProposalRow>(
      'SELECT * FROM ai_proposals WHERE id = ? AND user_id = ?',
      [id, userId]
    );
  }

  async listPending(userId: number): Promise<AiProposalRow[]> {
    return this.db.queryAll<AiProposalRow>(
      `SELECT * FROM ai_proposals
       WHERE user_id = ? AND status = 'pending_review'
       ORDER BY created_at DESC, id DESC`,
      [userId]
    );
  }

  async markDecided(
    userId: number,
    id: number,
    status: 'approved' | 'rejected'
  ): Promise<boolean> {
    const res = await this.db.run(
      `UPDATE ai_proposals
       SET status = ?, decided_at = ?
       WHERE id = ? AND user_id = ? AND status = 'pending_review'`,
      [status, new Date().toISOString(), id, userId]
    );
    return res.changes > 0;
  }
}
