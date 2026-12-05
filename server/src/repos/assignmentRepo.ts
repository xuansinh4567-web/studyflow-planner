import type { DbExecutor } from '../config/db.js';

export interface AssignmentRow {
  id: number;
  user_id: number;
  course_id: number;
  title: string;
  description: string;
  due_date: string;
  due_time: string;
  priority: 'low' | 'medium' | 'high';
  status: 'todo' | 'in_progress' | 'done';
  estimated_minutes: number;
  created_at: string;
  completed_at: string | null;
}

export interface SubtaskRow {
  id: number;
  user_id: number;
  assignment_id: number;
  title: string;
  estimated_minutes: number;
  is_done: number;
  sort_order: number;
}

export class AssignmentRepo {
  constructor(private readonly db: DbExecutor) {}

  async listByUser(userId: number): Promise<AssignmentRow[]> {
    return this.db.queryAll<AssignmentRow>(
      'SELECT * FROM assignments WHERE user_id = ? ORDER BY due_date ASC, id DESC',
      [userId]
    );
  }

  async findById(userId: number, id: number): Promise<AssignmentRow | undefined> {
    return this.db.queryOne<AssignmentRow>(
      'SELECT * FROM assignments WHERE id = ? AND user_id = ?',
      [id, userId]
    );
  }

  async create(
    userId: number,
    data: {
      courseId: number;
      title: string;
      description: string;
      dueDate: string;
      dueTime: string;
      priority: 'low' | 'medium' | 'high';
      estimatedMinutes: number;
    }
  ): Promise<AssignmentRow> {
    const res = await this.db.run(
      `INSERT INTO assignments (user_id, course_id, title, description, due_date, due_time, priority, estimated_minutes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        data.courseId,
        data.title,
        data.description,
        data.dueDate,
        data.dueTime,
        data.priority,
        data.estimatedMinutes,
      ]
    );
    return (await this.findById(userId, res.lastInsertRowid))!;
  }

  async update(
    userId: number,
    id: number,
    data: Partial<{
      courseId: number;
      title: string;
      description: string;
      dueDate: string;
      dueTime: string;
      priority: 'low' | 'medium' | 'high';
      status: 'todo' | 'in_progress' | 'done';
      estimatedMinutes: number;
    }>
  ): Promise<AssignmentRow | undefined> {
    const existing = await this.findById(userId, id);
    if (!existing) return undefined;

    const nextStatus = data.status ?? existing.status;
    let completedAt = existing.completed_at;
    if (nextStatus === 'done' && existing.status !== 'done') {
      completedAt = new Date().toISOString();
    } else if (nextStatus !== 'done') {
      completedAt = null;
    }

    await this.db.run(
      `UPDATE assignments
       SET course_id = ?, title = ?, description = ?, due_date = ?, due_time = ?,
           priority = ?, status = ?, estimated_minutes = ?, completed_at = ?
       WHERE id = ? AND user_id = ?`,
      [
        data.courseId ?? existing.course_id,
        data.title ?? existing.title,
        data.description ?? existing.description,
        data.dueDate ?? existing.due_date,
        data.dueTime ?? existing.due_time,
        data.priority ?? existing.priority,
        nextStatus,
        data.estimatedMinutes ?? existing.estimated_minutes,
        completedAt,
        id,
        userId,
      ]
    );
    return this.findById(userId, id);
  }

  async delete(userId: number, id: number): Promise<boolean> {
    const res = await this.db.run('DELETE FROM assignments WHERE id = ? AND user_id = ?', [
      id,
      userId,
    ]);
    return res.changes > 0;
  }

  async listSubtasks(userId: number, assignmentId: number): Promise<SubtaskRow[]> {
    return this.db.queryAll<SubtaskRow>(
      'SELECT * FROM subtasks WHERE user_id = ? AND assignment_id = ? ORDER BY sort_order ASC, id ASC',
      [userId, assignmentId]
    );
  }

  async listAllSubtasksByUser(userId: number): Promise<SubtaskRow[]> {
    return this.db.queryAll<SubtaskRow>(
      'SELECT * FROM subtasks WHERE user_id = ? ORDER BY sort_order ASC, id ASC',
      [userId]
    );
  }

  async createSubtask(
    userId: number,
    assignmentId: number,
    title: string,
    estimatedMinutes: number,
    sortOrder = 0
  ): Promise<SubtaskRow> {
    const res = await this.db.run(
      `INSERT INTO subtasks (user_id, assignment_id, title, estimated_minutes, sort_order)
       VALUES (?, ?, ?, ?, ?)`,
      [userId, assignmentId, title, estimatedMinutes, sortOrder]
    );
    return (await this.db.queryOne<SubtaskRow>(
      'SELECT * FROM subtasks WHERE id = ? AND user_id = ?',
      [res.lastInsertRowid, userId]
    ))!;
  }

  async updateSubtask(
    userId: number,
    subtaskId: number,
    data: Partial<{ title: string; isDone: boolean; estimatedMinutes: number }>
  ): Promise<SubtaskRow | undefined> {
    const existing = await this.db.queryOne<SubtaskRow>(
      'SELECT * FROM subtasks WHERE id = ? AND user_id = ?',
      [subtaskId, userId]
    );
    if (!existing) return undefined;

    await this.db.run(
      'UPDATE subtasks SET title = ?, is_done = ?, estimated_minutes = ? WHERE id = ? AND user_id = ?',
      [
        data.title ?? existing.title,
        data.isDone === undefined ? existing.is_done : data.isDone ? 1 : 0,
        data.estimatedMinutes ?? existing.estimated_minutes,
        subtaskId,
        userId,
      ]
    );
    return this.db.queryOne<SubtaskRow>('SELECT * FROM subtasks WHERE id = ? AND user_id = ?', [
      subtaskId,
      userId,
    ]);
  }

  async deleteSubtask(userId: number, subtaskId: number): Promise<boolean> {
    const res = await this.db.run('DELETE FROM subtasks WHERE id = ? AND user_id = ?', [
      subtaskId,
      userId,
    ]);
    return res.changes > 0;
  }
}
