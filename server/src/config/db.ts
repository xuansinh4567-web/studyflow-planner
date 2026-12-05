import fs from 'node:fs';
import path from 'node:path';
import type { Client, InArgs, Transaction } from '@libsql/client';
import { createClient as createWebClient } from '@libsql/client/web';

export interface DbRunResult {
  lastInsertRowid: number;
  changes: number;
}

export interface DbExecutor {
  queryAll<T>(sql: string, args?: InArgs): Promise<T[]>;
  queryOne<T>(sql: string, args?: InArgs): Promise<T | undefined>;
  run(sql: string, args?: InArgs): Promise<DbRunResult>;
}

export interface SqliteDb extends DbExecutor {
  ensureSchema(): Promise<void>;
  transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  close(): void;
}

function wrapExecutor(client: Client | Transaction): DbExecutor {
  return {
    async queryAll<T>(sql: string, args?: InArgs): Promise<T[]> {
      const res = await client.execute(args ? { sql, args } : sql);
      return res.rows as unknown as T[];
    },
    async queryOne<T>(sql: string, args?: InArgs): Promise<T | undefined> {
      const res = await client.execute(args ? { sql, args } : sql);
      return (res.rows[0] as unknown as T | undefined) ?? undefined;
    },
    async run(sql: string, args?: InArgs): Promise<DbRunResult> {
      const res = await client.execute(args ? { sql, args } : sql);
      return {
        lastInsertRowid: res.lastInsertRowid !== undefined ? Number(res.lastInsertRowid) : 0,
        changes: res.rowsAffected,
      };
    },
  };
}

const SCHEMA_SQL = `
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS oauth_accounts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider TEXT NOT NULL,
    provider_user_id TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(provider, provider_user_id)
  );

  CREATE TABLE IF NOT EXISTS courses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    code TEXT NOT NULL DEFAULT '',
    color TEXT NOT NULL DEFAULT '#3b82f6',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS assignments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    due_date TEXT NOT NULL,
    due_time TEXT NOT NULL DEFAULT '23:59',
    priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
    status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done')),
    estimated_minutes INTEGER NOT NULL DEFAULT 60,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    completed_at TEXT
  );

  CREATE TABLE IF NOT EXISTS subtasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    estimated_minutes INTEGER NOT NULL DEFAULT 30,
    is_done INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS fixed_schedules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id INTEGER REFERENCES courses(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    location TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS availability_slots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS study_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
    scheduled_date TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'completed', 'skipped')),
    proposal_id INTEGER REFERENCES ai_proposals(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS ai_proposals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('breakdown', 'weekly_plan')),
    target_id INTEGER,
    provider TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    payload_sha256 TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review', 'approved', 'rejected')),
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    decided_at TEXT
  );

  CREATE TABLE IF NOT EXISTS ai_traces (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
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
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_assignments_user_due ON assignments(user_id, due_date);
  CREATE INDEX IF NOT EXISTS idx_sessions_user_date ON study_sessions(user_id, scheduled_date);
  CREATE INDEX IF NOT EXISTS idx_proposals_user_status ON ai_proposals(user_id, status);
`;

export function createDatabase(dbPathOrUrl: string, authToken?: string): SqliteDb {
  let url = dbPathOrUrl;
  const isRemote =
    dbPathOrUrl.startsWith('libsql://') ||
    dbPathOrUrl.startsWith('https://') ||
    dbPathOrUrl.startsWith('http://');

  if (!isRemote && dbPathOrUrl !== ':memory:' && !dbPathOrUrl.startsWith('file:')) {
    const targetPath = process.env.VERCEL ? path.join('/tmp', path.basename(dbPathOrUrl)) : dbPathOrUrl;
    const resolved = path.resolve(targetPath);
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    url = `file:${resolved}`;
  }

  let clientPromise: Promise<Client> | null = null;
  const getClient = async (): Promise<Client> => {
    if (!clientPromise) {
      if (isRemote) {
        clientPromise = Promise.resolve(
          createWebClient(authToken ? { url, authToken } : { url }) as unknown as Client
        );
      } else {
        clientPromise = import('@libsql/client').then((mod) =>
          mod.createClient(authToken ? { url, authToken } : { url })
        );
      }
    }
    return clientPromise;
  };

  let schemaReady: Promise<void> | null = null;

  return {
    async queryAll<T>(sql: string, args?: InArgs): Promise<T[]> {
      const client = await getClient();
      return wrapExecutor(client).queryAll<T>(sql, args);
    },
    async queryOne<T>(sql: string, args?: InArgs): Promise<T | undefined> {
      const client = await getClient();
      return wrapExecutor(client).queryOne<T>(sql, args);
    },
    async run(sql: string, args?: InArgs): Promise<DbRunResult> {
      const client = await getClient();
      return wrapExecutor(client).run(sql, args);
    },
    async ensureSchema(): Promise<void> {
      if (!schemaReady) {
        schemaReady = getClient()
          .then((client) => client.executeMultiple(SCHEMA_SQL))
          .then(() => undefined);
      }
      return schemaReady;
    },
    async transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
      const client = await getClient();
      const tx = await client.transaction('write');
      try {
        const result = await fn(wrapExecutor(tx));
        await tx.commit();
        return result;
      } catch (err) {
        await tx.rollback();
        throw err;
      }
    },
    close() {
      if (clientPromise) {
        void clientPromise.then((c) => c.close());
      }
    },
  };
}
