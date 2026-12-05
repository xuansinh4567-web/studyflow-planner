import type { DbExecutor } from '../config/db.js';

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
  constructor(private readonly db: DbExecutor) {}

  async listFixed(userId: number): Promise<FixedScheduleRow[]> {
    return this.db.queryAll<FixedScheduleRow>(
      'SELECT * FROM fixed_schedules WHERE user_id = ? ORDER BY day_of_week ASC, start_time ASC',
      [userId]
    );
  }

  async createFixed(
    userId: number,
    data: {
      courseId: number | null;
      title: string;
      dayOfWeek: number;
      startTime: string;
      endTime: string;
      location: string;
    }
  ): Promise<FixedScheduleRow> {
    const res = await this.db.run(
      `INSERT INTO fixed_schedules (user_id, course_id, title, day_of_week, start_time, end_time, location)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        data.courseId,
        data.title,
        data.dayOfWeek,
        data.startTime,
        data.endTime,
        data.location,
      ]
    );
    return (await this.db.queryOne<FixedScheduleRow>(
      'SELECT * FROM fixed_schedules WHERE id = ? AND user_id = ?',
      [res.lastInsertRowid, userId]
    ))!;
  }

  async deleteFixed(userId: number, id: number): Promise<boolean> {
    const res = await this.db.run('DELETE FROM fixed_schedules WHERE id = ? AND user_id = ?', [
      id,
      userId,
    ]);
    return res.changes > 0;
  }

  async listAvailability(userId: number): Promise<AvailabilitySlotRow[]> {
    return this.db.queryAll<AvailabilitySlotRow>(
      'SELECT * FROM availability_slots WHERE user_id = ? ORDER BY day_of_week ASC, start_time ASC',
      [userId]
    );
  }

  async createAvailability(
    userId: number,
    data: { dayOfWeek: number; startTime: string; endTime: string }
  ): Promise<AvailabilitySlotRow> {
    const res = await this.db.run(
      'INSERT INTO availability_slots (user_id, day_of_week, start_time, end_time) VALUES (?, ?, ?, ?)',
      [userId, data.dayOfWeek, data.startTime, data.endTime]
    );
    return (await this.db.queryOne<AvailabilitySlotRow>(
      'SELECT * FROM availability_slots WHERE id = ? AND user_id = ?',
      [res.lastInsertRowid, userId]
    ))!;
  }

  async deleteAvailability(userId: number, id: number): Promise<boolean> {
    const res = await this.db.run('DELETE FROM availability_slots WHERE id = ? AND user_id = ?', [
      id,
      userId,
    ]);
    return res.changes > 0;
  }

  async listSessions(userId: number, startDate?: string, endDate?: string): Promise<StudySessionRow[]> {
    if (startDate && endDate) {
      return this.db.queryAll<StudySessionRow>(
        `SELECT * FROM study_sessions
         WHERE user_id = ? AND scheduled_date >= ? AND scheduled_date <= ?
         ORDER BY scheduled_date ASC, start_time ASC`,
        [userId, startDate, endDate]
      );
    }
    return this.db.queryAll<StudySessionRow>(
      'SELECT * FROM study_sessions WHERE user_id = ? ORDER BY scheduled_date ASC, start_time ASC',
      [userId]
    );
  }

  async createSession(
    userId: number,
    data: {
      assignmentId: number;
      scheduledDate: string;
      startTime: string;
      endTime: string;
      note: string;
      proposalId: number | null;
    }
  ): Promise<StudySessionRow> {
    const res = await this.db.run(
      `INSERT INTO study_sessions (user_id, assignment_id, scheduled_date, start_time, end_time, note, proposal_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        data.assignmentId,
        data.scheduledDate,
        data.startTime,
        data.endTime,
        data.note,
        data.proposalId,
      ]
    );
    return (await this.db.queryOne<StudySessionRow>(
      'SELECT * FROM study_sessions WHERE id = ? AND user_id = ?',
      [res.lastInsertRowid, userId]
    ))!;
  }

  async updateSessionStatus(
    userId: number,
    id: number,
    status: 'planned' | 'completed' | 'skipped'
  ): Promise<StudySessionRow | undefined> {
    const res = await this.db.run(
      'UPDATE study_sessions SET status = ? WHERE id = ? AND user_id = ?',
      [status, id, userId]
    );
    if (res.changes === 0) return undefined;
    return this.db.queryOne<StudySessionRow>(
      'SELECT * FROM study_sessions WHERE id = ? AND user_id = ?',
      [id, userId]
    );
  }

  async deleteSession(userId: number, id: number): Promise<boolean> {
    const res = await this.db.run('DELETE FROM study_sessions WHERE id = ? AND user_id = ?', [
      id,
      userId,
    ]);
    return res.changes > 0;
  }
}
