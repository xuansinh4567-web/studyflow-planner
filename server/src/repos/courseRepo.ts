import type { SqliteDb } from '../config/db.js';

export interface CourseRow {
  id: number;
  user_id: number;
  name: string;
  code: string;
  color: string;
  created_at: string;
}

export class CourseRepo {
  constructor(private readonly db: SqliteDb) {}

  listByUser(userId: number): CourseRow[] {
    return this.db
      .prepare('SELECT * FROM courses WHERE user_id = ? ORDER BY name ASC')
      .all(userId) as unknown as CourseRow[];
  }

  findById(userId: number, id: number): CourseRow | undefined {
    return this.db
      .prepare('SELECT * FROM courses WHERE id = ? AND user_id = ?')
      .get(id, userId) as CourseRow | undefined;
  }

  create(userId: number, data: { name: string; code: string; color: string }): CourseRow {
    const res = this.db
      .prepare('INSERT INTO courses (user_id, name, code, color) VALUES (?, ?, ?, ?)')
      .run(userId, data.name, data.code, data.color);
    return this.findById(userId, Number(res.lastInsertRowid))!;
  }

  update(
    userId: number,
    id: number,
    data: Partial<{ name: string; code: string; color: string }>
  ): CourseRow | undefined {
    const existing = this.findById(userId, id);
    if (!existing) return undefined;
    this.db
      .prepare('UPDATE courses SET name = ?, code = ?, color = ? WHERE id = ? AND user_id = ?')
      .run(
        data.name ?? existing.name,
        data.code ?? existing.code,
        data.color ?? existing.color,
        id,
        userId
      );
    return this.findById(userId, id);
  }

  delete(userId: number, id: number): boolean {
    const res = this.db
      .prepare('DELETE FROM courses WHERE id = ? AND user_id = ?')
      .run(id, userId);
    return Number(res.changes) > 0;
  }
}
