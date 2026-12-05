import type { SqliteDb } from '../config/db.js';
import { Errors } from '../contracts/errors.js';
import { addDaysIso, hasTimeOverlap, todayLocalDate } from '../domain/planner.js';
import type { CourseRepo } from '../repos/courseRepo.js';
import type {
  AvailabilitySlotRow,
  FixedScheduleRow,
  ScheduleRepo,
  StudySessionRow,
} from '../repos/scheduleRepo.js';

export class ScheduleService {
  constructor(
    private readonly db: SqliteDb,
    private readonly scheduleRepo: ScheduleRepo,
    private readonly courseRepo: CourseRepo
  ) {}

  getWeekView(userId: number, rawWeekStart?: unknown) {
    const weekStart =
      typeof rawWeekStart === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawWeekStart)
        ? rawWeekStart
        : todayLocalDate();
    const weekEnd = addDaysIso(weekStart, 6);

    return {
      weekStart,
      weekEnd,
      fixedSchedules: this.scheduleRepo.listFixed(userId),
      availabilitySlots: this.scheduleRepo.listAvailability(userId),
      studySessions: this.scheduleRepo.listSessions(userId, weekStart, weekEnd),
    };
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
    if (data.courseId !== null) {
      const course = this.courseRepo.findById(userId, data.courseId);
      if (!course) throw Errors.notFound('Môn học không tồn tại');
    }

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const existingFixed = this.scheduleRepo
        .listFixed(userId)
        .filter((f) => f.day_of_week === data.dayOfWeek);

      const conflictFixed = existingFixed.find((f) =>
        hasTimeOverlap(data.startTime, data.endTime, f.start_time, f.end_time)
      );
      if (conflictFixed) {
        throw Errors.conflict(
          `Trùng giờ với lịch học cố định "${conflictFixed.title}" (${conflictFixed.start_time}–${conflictFixed.end_time})`
        );
      }

      const existingAvail = this.scheduleRepo
        .listAvailability(userId)
        .filter((a) => a.day_of_week === data.dayOfWeek);
      const conflictAvail = existingAvail.find((a) =>
        hasTimeOverlap(data.startTime, data.endTime, a.start_time, a.end_time)
      );
      if (conflictAvail) {
        throw Errors.conflict(
          `Trùng với khung giờ rảnh đã khai báo (${conflictAvail.start_time}–${conflictAvail.end_time})`
        );
      }

      const created = this.scheduleRepo.createFixed(userId, data);
      this.db.exec('COMMIT');
      return created;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  deleteFixed(userId: number, id: number) {
    const deleted = this.scheduleRepo.deleteFixed(userId, id);
    if (!deleted) throw Errors.notFound('Không tìm thấy lịch học cố định');
  }

  createAvailability(
    userId: number,
    data: { dayOfWeek: number; startTime: string; endTime: string }
  ): AvailabilitySlotRow {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const existingFixed = this.scheduleRepo
        .listFixed(userId)
        .filter((f) => f.day_of_week === data.dayOfWeek);
      const conflictFixed = existingFixed.find((f) =>
        hasTimeOverlap(data.startTime, data.endTime, f.start_time, f.end_time)
      );
      if (conflictFixed) {
        throw Errors.conflict(
          `Khung giờ rảnh bị trùng với lịch học cố định "${conflictFixed.title}" (${conflictFixed.start_time}–${conflictFixed.end_time})`
        );
      }

      const existingAvail = this.scheduleRepo
        .listAvailability(userId)
        .filter((a) => a.day_of_week === data.dayOfWeek);
      const conflictAvail = existingAvail.find((a) =>
        hasTimeOverlap(data.startTime, data.endTime, a.start_time, a.end_time)
      );
      if (conflictAvail) {
        throw Errors.conflict(
          `Khung giờ rảnh bị chồng lấn với khung giờ (${conflictAvail.start_time}–${conflictAvail.end_time})`
        );
      }

      const created = this.scheduleRepo.createAvailability(userId, data);
      this.db.exec('COMMIT');
      return created;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  deleteAvailability(userId: number, id: number) {
    const deleted = this.scheduleRepo.deleteAvailability(userId, id);
    if (!deleted) throw Errors.notFound('Không tìm thấy khung giờ rảnh');
  }

  updateSessionStatus(
    userId: number,
    id: number,
    status: 'planned' | 'completed' | 'skipped'
  ): StudySessionRow {
    const session = this.scheduleRepo.updateSessionStatus(userId, id, status);
    if (!session) throw Errors.notFound('Không tìm thấy phiên học');
    return session;
  }

  deleteSession(userId: number, id: number) {
    const deleted = this.scheduleRepo.deleteSession(userId, id);
    if (!deleted) throw Errors.notFound('Không tìm thấy phiên học');
  }
}
