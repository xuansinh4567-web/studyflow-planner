import type { SqliteDb } from '../config/db.js';
import { Errors } from '../contracts/errors.js';
import { addDaysIso, hasTimeOverlap, todayLocalDate } from '../domain/planner.js';
import type { CourseRepo } from '../repos/courseRepo.js';
import {
  ScheduleRepo,
  type AvailabilitySlotRow,
  type FixedScheduleRow,
  type StudySessionRow,
} from '../repos/scheduleRepo.js';

export class ScheduleService {
  constructor(
    private readonly db: SqliteDb,
    private readonly scheduleRepo: ScheduleRepo,
    private readonly courseRepo: CourseRepo
  ) {}

  async getWeekView(userId: number, rawWeekStart?: unknown) {
    const weekStart =
      typeof rawWeekStart === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawWeekStart)
        ? rawWeekStart
        : todayLocalDate();
    const weekEnd = addDaysIso(weekStart, 6);

    const [fixedSchedules, availabilitySlots, studySessions] = await Promise.all([
      this.scheduleRepo.listFixed(userId),
      this.scheduleRepo.listAvailability(userId),
      this.scheduleRepo.listSessions(userId, weekStart, weekEnd),
    ]);

    return {
      weekStart,
      weekEnd,
      fixedSchedules,
      availabilitySlots,
      studySessions,
    };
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
    if (data.courseId !== null) {
      const course = await this.courseRepo.findById(userId, data.courseId);
      if (!course) throw Errors.notFound('Môn học không tồn tại');
    }

    return this.db.transaction(async (tx) => {
      const txSchedule = new ScheduleRepo(tx);
      const existingFixed = (await txSchedule.listFixed(userId)).filter(
        (f) => f.day_of_week === data.dayOfWeek
      );

      const conflictFixed = existingFixed.find((f) =>
        hasTimeOverlap(data.startTime, data.endTime, f.start_time, f.end_time)
      );
      if (conflictFixed) {
        throw Errors.conflict(
          `Trùng giờ với lịch học cố định "${conflictFixed.title}" (${conflictFixed.start_time}–${conflictFixed.end_time})`
        );
      }

      const existingAvail = (await txSchedule.listAvailability(userId)).filter(
        (a) => a.day_of_week === data.dayOfWeek
      );
      const conflictAvail = existingAvail.find((a) =>
        hasTimeOverlap(data.startTime, data.endTime, a.start_time, a.end_time)
      );
      if (conflictAvail) {
        throw Errors.conflict(
          `Trùng với khung giờ rảnh đã khai báo (${conflictAvail.start_time}–${conflictAvail.end_time})`
        );
      }

      return txSchedule.createFixed(userId, data);
    });
  }

  async deleteFixed(userId: number, id: number) {
    const deleted = await this.scheduleRepo.deleteFixed(userId, id);
    if (!deleted) throw Errors.notFound('Không tìm thấy lịch học cố định');
  }

  async createAvailability(
    userId: number,
    data: { dayOfWeek: number; startTime: string; endTime: string }
  ): Promise<AvailabilitySlotRow> {
    return this.db.transaction(async (tx) => {
      const txSchedule = new ScheduleRepo(tx);
      const existingFixed = (await txSchedule.listFixed(userId)).filter(
        (f) => f.day_of_week === data.dayOfWeek
      );
      const conflictFixed = existingFixed.find((f) =>
        hasTimeOverlap(data.startTime, data.endTime, f.start_time, f.end_time)
      );
      if (conflictFixed) {
        throw Errors.conflict(
          `Khung giờ rảnh bị trùng với lịch học cố định "${conflictFixed.title}" (${conflictFixed.start_time}–${conflictFixed.end_time})`
        );
      }

      const existingAvail = (await txSchedule.listAvailability(userId)).filter(
        (a) => a.day_of_week === data.dayOfWeek
      );
      const conflictAvail = existingAvail.find((a) =>
        hasTimeOverlap(data.startTime, data.endTime, a.start_time, a.end_time)
      );
      if (conflictAvail) {
        throw Errors.conflict(
          `Khung giờ rảnh bị chồng lấn với khung giờ (${conflictAvail.start_time}–${conflictAvail.end_time})`
        );
      }

      return txSchedule.createAvailability(userId, data);
    });
  }

  async deleteAvailability(userId: number, id: number) {
    const deleted = await this.scheduleRepo.deleteAvailability(userId, id);
    if (!deleted) throw Errors.notFound('Không tìm thấy khung giờ rảnh');
  }

  async updateSessionStatus(
    userId: number,
    id: number,
    status: 'planned' | 'completed' | 'skipped'
  ): Promise<StudySessionRow> {
    const session = await this.scheduleRepo.updateSessionStatus(userId, id, status);
    if (!session) throw Errors.notFound('Không tìm thấy phiên học');
    return session;
  }

  async deleteSession(userId: number, id: number) {
    const deleted = await this.scheduleRepo.deleteSession(userId, id);
    if (!deleted) throw Errors.notFound('Không tìm thấy phiên học');
  }
}
