import type { DbExecutor } from '../config/db.js';

export interface CourseRow {
  id: number;
  user_id: number;
  name: string;
  code: string;
  color: string;
  created_at: string;
}

export class CourseRepo {
  constructor(private readonly db: DbExecutor) {}

  async listByUser(userId: number): Promise<CourseRow[]> {
    return this.db.queryAll<CourseRow>(
      'SELECT * FROM courses WHERE user_id = ? ORDER BY name ASC',
      [userId]
    );
  }

  async findById(userId: number, id: number): Promise<CourseRow | undefined> {
    return this.db.queryOne<CourseRow>(
      'SELECT * FROM courses WHERE id = ? AND user_id = ?',
      [id, userId]
    );
  }

  async create(userId: number, data: { name: string; code: string; color: string }): Promise<CourseRow> {
    const res = await this.db.run(
      'INSERT INTO courses (user_id, name, code, color) VALUES (?, ?, ?, ?)',
      [userId, data.name, data.code, data.color]
    );
    return (await this.findById(userId, res.lastInsertRowid))!;
  }

  async update(
    userId: number,
    id: number,
    data: Partial<{ name: string; code: string; color: string }>
  ): Promise<CourseRow | undefined> {
    const existing = await this.findById(userId, id);
    if (!existing) return undefined;
    await this.db.run(
      'UPDATE courses SET name = ?, code = ?, color = ? WHERE id = ? AND user_id = ?',
      [
        data.name ?? existing.name,
        data.code ?? existing.code,
        data.color ?? existing.color,
        id,
        userId,
      ]
    );
    return this.findById(userId, id);
  }

  async delete(userId: number, id: number): Promise<boolean> {
    const res = await this.db.run('DELETE FROM courses WHERE id = ? AND user_id = ?', [id, userId]);
    return res.changes > 0;
  }
}
