import type { SqliteDb } from '../config/db.js';

export interface FixedScheduleRow {
  id: number;
  user_id: number;
  course_id: number | null;
  title: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  location: string;
}

export interface AvailabilitySlotRow {
  id: number;
  user_id: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
}

export interface StudySessionRow {
  id: number;
  user_id: number;
  assignment_id: number;
  scheduled_date: string;
  start_time: string;
  end_time: string;
  note: string;
  status: 'planned' | 'completed' | 'skipped';
  proposal_id: number | null;
}

export class ScheduleRepo {
  constructor(private readonly db: SqliteDb) {}

  listFixed(userId: number): FixedScheduleRow[] {
    return this.db
      .prepare('SELECT * FROM fixed_schedules WHERE user_id = ? ORDER BY day_of_week ASC, start_time ASC')
      .all(userId) as unknown as FixedScheduleRow[];
  }

  createFixed(
    userId: number,
    data: {
      courseId: number | null;
      title: string;
      dayOfWeek: number;
      startTime: string;
      endTime: string;
      location: string;
    }
  ): FixedScheduleRow {
    const res = this.db
      .prepare(
        `INSERT INTO fixed_schedules (user_id, course_id, title, day_of_week, start_time, end_time, location)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(userId, data.courseId, data.title, data.dayOfWeek, data.startTime, data.endTime, data.location);
    return this.db
      .prepare('SELECT * FROM fixed_schedules WHERE id = ? AND user_id = ?')
      .get(Number(res.lastInsertRowid), userId) as unknown as FixedScheduleRow;
  }

  deleteFixed(userId: number, id: number): boolean {
    const res = this.db
      .prepare('DELETE FROM fixed_schedules WHERE id = ? AND user_id = ?')
      .run(id, userId);
    return Number(res.changes) > 0;
  }

  listAvailability(userId: number): AvailabilitySlotRow[] {
    return this.db
      .prepare('SELECT * FROM availability_slots WHERE user_id = ? ORDER BY day_of_week ASC, start_time ASC')
      .all(userId) as unknown as AvailabilitySlotRow[];
  }

  createAvailability(
    userId: number,
    data: { dayOfWeek: number; startTime: string; endTime: string }
  ): AvailabilitySlotRow {
    const res = this.db
      .prepare('INSERT INTO availability_slots (user_id, day_of_week, start_time, end_time) VALUES (?, ?, ?, ?)')
      .run(userId, data.dayOfWeek, data.startTime, data.endTime);
    return this.db
      .prepare('SELECT * FROM availability_slots WHERE id = ? AND user_id = ?')
      .get(Number(res.lastInsertRowid), userId) as unknown as AvailabilitySlotRow;
  }

  deleteAvailability(userId: number, id: number): boolean {
    const res = this.db
      .prepare('DELETE FROM availability_slots WHERE id = ? AND user_id = ?')
      .run(id, userId);
    return Number(res.changes) > 0;
  }

  listSessions(userId: number, startDate?: string, endDate?: string): StudySessionRow[] {
    if (startDate && endDate) {
      return this.db
        .prepare(
          `SELECT * FROM study_sessions
           WHERE user_id = ? AND scheduled_date >= ? AND scheduled_date <= ?
           ORDER BY scheduled_date ASC, start_time ASC`
        )
        .all(userId, startDate, endDate) as unknown as StudySessionRow[];
    }
    return this.db
      .prepare('SELECT * FROM study_sessions WHERE user_id = ? ORDER BY scheduled_date ASC, start_time ASC')
      .all(userId) as unknown as StudySessionRow[];
  }

  createSession(
    userId: number,
    data: {
      assignmentId: number;
      scheduledDate: string;
      startTime: string;
      endTime: string;
      note: string;
      proposalId: number | null;
    }
  ): StudySessionRow {
    const res = this.db
      .prepare(
        `INSERT INTO study_sessions (user_id, assignment_id, scheduled_date, start_time, end_time, note, proposal_id)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        userId,
        data.assignmentId,
        data.scheduledDate,
        data.startTime,
        data.endTime,
        data.note,
        data.proposalId
      );
    return this.db
      .prepare('SELECT * FROM study_sessions WHERE id = ? AND user_id = ?')
      .get(Number(res.lastInsertRowid), userId) as unknown as StudySessionRow;
  }

  updateSessionStatus(
    userId: number,
    id: number,
    status: 'planned' | 'completed' | 'skipped'
  ): StudySessionRow | undefined {
    const res = this.db
      .prepare('UPDATE study_sessions SET status = ? WHERE id = ? AND user_id = ?')
      .run(status, id, userId);
    if (Number(res.changes) === 0) return undefined;
    return this.db
      .prepare('SELECT * FROM study_sessions WHERE id = ? AND user_id = ?')
      .get(id, userId) as unknown as StudySessionRow;
  }

  deleteSession(userId: number, id: number): boolean {
    const res = this.db
      .prepare('DELETE FROM study_sessions WHERE id = ? AND user_id = ?')
      .run(id, userId);
    return Number(res.changes) > 0;
  }
}
