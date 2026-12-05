import type { DbExecutor } from '../config/db.js';
import type { AiTraceEntity, GateDecision } from '../contracts/schemas.js';

export class TraceRepo {
  constructor(private readonly db: DbExecutor) {}

  async create(input: {
    runId: string;
    userId: number;
    operation: 'breakdown' | 'weekly_plan';
    provider: string;
    model: string;
    promptVersion: string;
    schemaVersion: string;
    inputHash: string;
    attempts: number;
    latencyMs: number;
    inputTokens: number;
    outputTokens: number;
    decision: GateDecision;
    errorSummary: string;
  }): Promise<AiTraceEntity> {
    await this.db.run(
      `INSERT INTO ai_traces (
         run_id, user_id, operation, provider, model, prompt_version, schema_version,
         input_hash, attempts, latency_ms, input_tokens, output_tokens, decision, error_summary
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.runId,
        input.userId,
        input.operation,
        input.provider,
        input.model,
        input.promptVersion,
        input.schemaVersion,
        input.inputHash,
        input.attempts,
        input.latencyMs,
        input.inputTokens,
        input.outputTokens,
        input.decision,
        input.errorSummary,
      ]
    );
    return (await this.db.queryOne<AiTraceEntity>(
      'SELECT * FROM ai_traces WHERE run_id = ? AND user_id = ?',
      [input.runId, input.userId]
    ))!;
  }

  async listByUser(userId: number, limit = 50): Promise<AiTraceEntity[]> {
    return this.db.queryAll<AiTraceEntity>(
      'SELECT * FROM ai_traces WHERE user_id = ? ORDER BY id DESC LIMIT ?',
      [userId, limit]
    );
  }
}
