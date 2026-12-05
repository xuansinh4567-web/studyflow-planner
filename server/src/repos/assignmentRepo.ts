import type { SqliteDb } from '../config/db.js';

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
  constructor(private readonly db: SqliteDb) {}

  listByUser(userId: number): AssignmentRow[] {
    return this.db
      .prepare('SELECT * FROM assignments WHERE user_id = ? ORDER BY due_date ASC, id DESC')
      .all(userId) as unknown as AssignmentRow[];
  }

  findById(userId: number, id: number): AssignmentRow | undefined {
    return this.db
      .prepare('SELECT * FROM assignments WHERE id = ? AND user_id = ?')
      .get(id, userId) as AssignmentRow | undefined;
  }

  create(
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
  ): AssignmentRow {
    const res = this.db
      .prepare(
        `INSERT INTO assignments (user_id, course_id, title, description, due_date, due_time, priority, estimated_minutes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        userId,
        data.courseId,
        data.title,
        data.description,
        data.dueDate,
        data.dueTime,
        data.priority,
        data.estimatedMinutes
      );
    return this.findById(userId, Number(res.lastInsertRowid))!;
  }

  update(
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
  ): AssignmentRow | undefined {
    const existing = this.findById(userId, id);
    if (!existing) return undefined;

    const nextStatus = data.status ?? existing.status;
    let completedAt = existing.completed_at;
    if (nextStatus === 'done' && existing.status !== 'done') {
      completedAt = new Date().toISOString();
    } else if (nextStatus !== 'done') {
      completedAt = null;
    }

    this.db
      .prepare(
        `UPDATE assignments
         SET course_id = ?, title = ?, description = ?, due_date = ?, due_time = ?,
             priority = ?, status = ?, estimated_minutes = ?, completed_at = ?
         WHERE id = ? AND user_id = ?`
      )
      .run(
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
        userId
      );
    return this.findById(userId, id);
  }

  delete(userId: number, id: number): boolean {
    const res = this.db
      .prepare('DELETE FROM assignments WHERE id = ? AND user_id = ?')
      .run(id, userId);
    return Number(res.changes) > 0;
  }

  listSubtasks(userId: number, assignmentId: number): SubtaskRow[] {
    return this.db
      .prepare(
        'SELECT * FROM subtasks WHERE user_id = ? AND assignment_id = ? ORDER BY sort_order ASC, id ASC'
      )
      .all(userId, assignmentId) as unknown as SubtaskRow[];
  }

  listAllSubtasksByUser(userId: number): SubtaskRow[] {
    return this.db
      .prepare('SELECT * FROM subtasks WHERE user_id = ? ORDER BY sort_order ASC, id ASC')
      .all(userId) as unknown as SubtaskRow[];
  }

  createSubtask(
    userId: number,
    assignmentId: number,
    title: string,
    estimatedMinutes: number,
    sortOrder = 0
  ): SubtaskRow {
    const res = this.db
      .prepare(
        `INSERT INTO subtasks (user_id, assignment_id, title, estimated_minutes, sort_order)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(userId, assignmentId, title, estimatedMinutes, sortOrder);
    return this.db
      .prepare('SELECT * FROM subtasks WHERE id = ? AND user_id = ?')
      .get(Number(res.lastInsertRowid), userId) as unknown as SubtaskRow;
  }

  updateSubtask(
    userId: number,
    subtaskId: number,
    data: Partial<{ title: string; isDone: boolean; estimatedMinutes: number }>
  ): SubtaskRow | undefined {
    const existing = this.db
      .prepare('SELECT * FROM subtasks WHERE id = ? AND user_id = ?')
      .get(subtaskId, userId) as SubtaskRow | undefined;
    if (!existing) return undefined;

    this.db
      .prepare(
        'UPDATE subtasks SET title = ?, is_done = ?, estimated_minutes = ? WHERE id = ? AND user_id = ?'
      )
      .run(
        data.title ?? existing.title,
        data.isDone === undefined ? existing.is_done : data.isDone ? 1 : 0,
        data.estimatedMinutes ?? existing.estimated_minutes,
        subtaskId,
        userId
      );
    return this.db
      .prepare('SELECT * FROM subtasks WHERE id = ? AND user_id = ?')
      .get(subtaskId, userId) as unknown as SubtaskRow;
  }

  deleteSubtask(userId: number, subtaskId: number): boolean {
    const res = this.db
      .prepare('DELETE FROM subtasks WHERE id = ? AND user_id = ?')
      .run(subtaskId, userId);
    return Number(res.changes) > 0;
  }
}
