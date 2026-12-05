import type { DbExecutor } from '../config/db.js';

export interface UserRow {
  id: number;
  email: string;
  password_hash: string;
  full_name: string;
  created_at: string;
}

export class UserRepo {
  constructor(private readonly db: DbExecutor) {}

  async findByEmail(email: string): Promise<UserRow | undefined> {
    return this.db.queryOne<UserRow>(
      'SELECT id, email, password_hash, full_name, created_at FROM users WHERE email = ?',
      [email]
    );
  }

  async findById(id: number): Promise<Omit<UserRow, 'password_hash'> | undefined> {
    return this.db.queryOne<Omit<UserRow, 'password_hash'>>(
      'SELECT id, email, full_name, created_at FROM users WHERE id = ?',
      [id]
    );
  }

  async create(email: string, passwordHash: string, fullName: string): Promise<number> {
    const res = await this.db.run(
      'INSERT INTO users (email, password_hash, full_name) VALUES (?, ?, ?)',
      [email, passwordHash, fullName]
    );
    return res.lastInsertRowid;
  }

  async findByOAuth(provider: string, providerUserId: string): Promise<UserRow | undefined> {
    return this.db.queryOne<UserRow>(
      `SELECT u.id, u.email, u.password_hash, u.full_name, u.created_at
       FROM oauth_accounts oa
       JOIN users u ON u.id = oa.user_id
       WHERE oa.provider = ? AND oa.provider_user_id = ?`,
      [provider, providerUserId]
    );
  }

  async linkOAuth(userId: number, provider: string, providerUserId: string): Promise<void> {
    await this.db.run(
      'INSERT INTO oauth_accounts (user_id, provider, provider_user_id) VALUES (?, ?, ?) ON CONFLICT (provider, provider_user_id) DO NOTHING',
      [userId, provider, providerUserId]
    );
  }
}
