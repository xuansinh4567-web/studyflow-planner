import { Pool, type PoolClient } from 'pg';

export type SqlArgs = ReadonlyArray<string | number | boolean | null>;

export interface DbRunResult {
  lastInsertRowid: number;
  changes: number;
}

export interface DbExecutor {
  queryAll<T>(sql: string, args?: SqlArgs): Promise<T[]>;
  queryOne<T>(sql: string, args?: SqlArgs): Promise<T | undefined>;
  run(sql: string, args?: SqlArgs): Promise<DbRunResult>;
}

export interface SqliteDb extends DbExecutor {
  ensureSchema(): Promise<void>;
  transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  close(): void;
}

function toPgPlaceholders(sql: string): string {
  let idx = 0;
  let inSingleQuote = false;
  let out = '';
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") {
      inSingleQuote = !inSingleQuote;
      out += ch;
    } else if (ch === '?' && !inSingleQuote) {
      idx += 1;
      out += `$${idx}`;
    } else {
      out += ch;
    }
  }
  return out;
}

function withReturningId(sql: string): string {
  const trimmed = sql.trim().replace(/;$/, '');
  if (!/^insert\s+into\s+/i.test(trimmed) || /\breturning\b/i.test(trimmed)) {
    return trimmed;
  }
  return `${trimmed} RETURNING id`;
}

function wrapExecutor(runner: Pick<Pool, 'query'> | Pick<PoolClient, 'query'>): DbExecutor {
  return {
    async queryAll<T>(sql: string, args: SqlArgs = []): Promise<T[]> {
      const res = await runner.query(toPgPlaceholders(sql), [...args]);
      return res.rows as T[];
    },
    async queryOne<T>(sql: string, args: SqlArgs = []): Promise<T | undefined> {
      const res = await runner.query(toPgPlaceholders(sql), [...args]);
      return (res.rows[0] as T | undefined) ?? undefined;
    },
    async run(sql: string, args: SqlArgs = []): Promise<DbRunResult> {
      const pgSql = toPgPlaceholders(withReturningId(sql));
      const res = await runner.query(pgSql, [...args]);
      const insertedId = res.rows?.[0]?.id;
      return {
        lastInsertRowid: insertedId !== undefined ? Number(insertedId) : 0,
        changes: res.rowCount ?? 0,
      };
    },
  };
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS oauth_accounts (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider TEXT NOT NULL,
    provider_user_id TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(provider, provider_user_id)
  )`,
  `CREATE TABLE IF NOT EXISTS courses (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    code TEXT NOT NULL DEFAULT '',
    color TEXT NOT NULL DEFAULT '#3b82f6',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS assignments (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    due_date TEXT NOT NULL,
    due_time TEXT NOT NULL DEFAULT '23:59',
    priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
    status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done')),
    estimated_minutes INTEGER NOT NULL DEFAULT 60,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS subtasks (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    estimated_minutes INTEGER NOT NULL DEFAULT 30,
    is_done INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS fixed_schedules (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id INTEGER REFERENCES courses(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    location TEXT NOT NULL DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS availability_slots (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS ai_proposals (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('breakdown', 'weekly_plan')),
    target_id INTEGER,
    provider TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    payload_sha256 TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review', 'approved', 'rejected')),
    expires_at TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    decided_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS study_sessions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
    scheduled_date TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'completed', 'skipped')),
    proposal_id INTEGER REFERENCES ai_proposals(id) ON DELETE SET NULL
  )`,
  `CREATE TABLE IF NOT EXISTS ai_traces (
    id SERIAL PRIMARY KEY,
    run_id TEXT NOT NULL UNIQUE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    operation TEXT NOT NULL CHECK (operation IN ('breakdown', 'weekly_plan')),
    provider TEXT NOT NULL,
    model TEXT NOT NULL,
    prompt_version TEXT NOT NULL,
    schema_version TEXT NOT NULL,
    input_hash TEXT NOT NULL,
    attempts INTEGER NOT NULL,
    latency_ms INTEGER NOT NULL,
    input_tokens INTEGER NOT NULL DEFAULT 0,
    output_tokens INTEGER NOT NULL DEFAULT 0,
    decision TEXT NOT NULL CHECK (decision IN ('EXECUTED', 'ESCALATE_HUMAN', 'FALLBACK', 'REJECTED')),
    error_summary TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE INDEX IF NOT EXISTS idx_assignments_user_due ON assignments(user_id, due_date)`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user_date ON study_sessions(user_id, scheduled_date)`,
  `CREATE INDEX IF NOT EXISTS idx_proposals_user_status ON ai_proposals(user_id, status)`,
];

export function createDatabase(connectionStringOrMemory: string): SqliteDb {
  let poolPromise: Promise<Pool> | null = null;

  const getPool = async (): Promise<Pool> => {
    if (!poolPromise) {
      if (connectionStringOrMemory === ':memory:' || !connectionStringOrMemory) {
        poolPromise = import('pg-mem').then(({ newDb }) => {
          const mem = newDb();
          const { Pool: MemPool } = mem.adapters.createPg();
          return new MemPool() as unknown as Pool;
        });
      } else {
        const isLocal =
          connectionStringOrMemory.includes('localhost') ||
          connectionStringOrMemory.includes('127.0.0.1');
        const pool = new Pool({
          connectionString: connectionStringOrMemory,
          ssl: isLocal ? false : { rejectUnauthorized: false },
          max: 5,
        });
        poolPromise = Promise.resolve(pool);
      }
    }
    return poolPromise;
  };

  let schemaReady: Promise<void> | null = null;

  return {
    async queryAll<T>(sql: string, args?: SqlArgs): Promise<T[]> {
      const pool = await getPool();
      return wrapExecutor(pool).queryAll<T>(sql, args);
    },
    async queryOne<T>(sql: string, args?: SqlArgs): Promise<T | undefined> {
      const pool = await getPool();
      return wrapExecutor(pool).queryOne<T>(sql, args);
    },
    async run(sql: string, args?: SqlArgs): Promise<DbRunResult> {
      const pool = await getPool();
      return wrapExecutor(pool).run(sql, args);
    },
    async ensureSchema(): Promise<void> {
      if (!schemaReady) {
        schemaReady = (async () => {
          const pool = await getPool();
          for (const stmt of SCHEMA_STATEMENTS) {
            await pool.query(stmt);
          }
        })();
      }
      return schemaReady;
    },
    async transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
      const pool = await getPool();
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await fn(wrapExecutor(client));
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
    close() {
      if (poolPromise) {
        void poolPromise.then((p) => p.end());
      }
    },
  };
}
