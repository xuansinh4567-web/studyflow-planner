import type { SqliteDb } from '../config/db.js';

export interface UserRow {
  id: number;
  email: string;
  password_hash: string;
  full_name: string;
  created_at: string;
}

export class UserRepo {
  constructor(private readonly db: SqliteDb) {}

  findByEmail(email: string): UserRow | undefined {
    return this.db
      .prepare('SELECT id, email, password_hash, full_name, created_at FROM users WHERE email = ?')
      .get(email) as UserRow | undefined;
  }

  findById(id: number): Omit<UserRow, 'password_hash'> | undefined {
    return this.db
      .prepare('SELECT id, email, full_name, created_at FROM users WHERE id = ?')
      .get(id) as Omit<UserRow, 'password_hash'> | undefined;
  }

  create(email: string, passwordHash: string, fullName: string): number {
    const res = this.db
      .prepare('INSERT INTO users (email, password_hash, full_name) VALUES (?, ?, ?)')
      .run(email, passwordHash, fullName);
    return Number(res.lastInsertRowid);
  }

  findByOAuth(provider: string, providerUserId: string): UserRow | undefined {
    return this.db
      .prepare(
        `SELECT u.id, u.email, u.password_hash, u.full_name, u.created_at
         FROM oauth_accounts oa
         JOIN users u ON u.id = oa.user_id
         WHERE oa.provider = ? AND oa.provider_user_id = ?`
      )
      .get(provider, providerUserId) as UserRow | undefined;
  }

  linkOAuth(userId: number, provider: string, providerUserId: string): void {
    this.db
      .prepare(
        'INSERT OR IGNORE INTO oauth_accounts (user_id, provider, provider_user_id) VALUES (?, ?, ?)'
      )
      .run(userId, provider, providerUserId);
  }
}
