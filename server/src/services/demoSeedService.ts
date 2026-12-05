import type { SqliteDb } from '../config/db.js';
import { Errors } from '../contracts/errors.js';
import { AssignmentRepo } from '../repos/assignmentRepo.js';
import { CourseRepo } from '../repos/courseRepo.js';
import { ScheduleRepo } from '../repos/scheduleRepo.js';
import { addDaysIso, todayLocalDate } from '../domain/planner.js';

export class DemoSeedService {
  constructor(
    private readonly db: SqliteDb,
    private readonly courseRepo: CourseRepo,
    private readonly assignmentRepo: AssignmentRepo,
    private readonly scheduleRepo: ScheduleRepo
  ) {}

  async seedForUser(userId: number, replaceExisting = false) {
    const [existingCourses, existingFixed, existingAvail] = await Promise.all([
      this.courseRepo.listByUser(userId),
      this.scheduleRepo.listFixed(userId),
      this.scheduleRepo.listAvailability(userId),
    ]);

    const hasAnyData =
      existingCourses.length > 0 || existingFixed.length > 0 || existingAvail.length > 0;

    if (hasAnyData && !replaceExisting) {
      throw Errors.conflict(
        'Tài khoản đã có dữ liệu. Chọn chế độ thay thế dữ liệu cũ nếu muốn nạp lại bộ mẫu.'
      );
    }

    const today = todayLocalDate();

    return this.db.transaction(async (tx) => {
      const txCourse = new CourseRepo(tx);
      const txAssignment = new AssignmentRepo(tx);
      const txSchedule = new ScheduleRepo(tx);

      if (replaceExisting) {
        await tx.run('DELETE FROM study_sessions WHERE user_id = ?', [userId]);
        await tx.run('DELETE FROM ai_proposals WHERE user_id = ?', [userId]);
        await tx.run('DELETE FROM fixed_schedules WHERE user_id = ?', [userId]);
        await tx.run('DELETE FROM availability_slots WHERE user_id = ?', [userId]);
        await tx.run('DELETE FROM subtasks WHERE user_id = ?', [userId]);
        await tx.run('DELETE FROM assignments WHERE user_id = ?', [userId]);
        await tx.run('DELETE FROM courses WHERE user_id = ?', [userId]);
      }

      const dsa = await txCourse.create(userId, {
        name: 'Cấu trúc dữ liệu & Giải thuật',
        code: 'CS201',
        color: '#3b82f6',
      });
      const math = await txCourse.create(userId, {
        name: 'Giải tích 2',
        code: 'MATH102',
        color: '#10b981',
      });
      const eng = await txCourse.create(userId, {
        name: 'Tiếng Anh chuyên ngành',
        code: 'ENG204',
        color: '#8b5cf6',
      });
      const net = await txCourse.create(userId, {
        name: 'Mạng máy tính',
        code: 'NET301',
        color: '#f59e0b',
      });

      // Assignments spanning overdue, today, this week, done
      const a1 = await txAssignment.create(userId, {
        courseId: dsa.id,
        title: 'Cài đặt cây AVL & phân tích độ phức tạp',
        description: 'Viết code C++/TS kèm unit test kiểm tra phép quay trái/phải.',
        dueDate: addDaysIso(today, 2),
        dueTime: '23:59',
        priority: 'high',
        estimatedMinutes: 150,
      });
      await txAssignment.createSubtask(userId, a1.id, 'Đọc lại lý thuyết cân bằng cây AVL', 30, 0);
      await txAssignment.createSubtask(userId, a1.id, 'Cài đặt insert + xoay đơn/xoay kép', 60, 1);
      await txAssignment.createSubtask(userId, a1.id, 'Viết bộ test & đo thời gian chạy', 45, 2);

      const a2 = await txAssignment.create(userId, {
        courseId: math.id,
        title: 'Nộp bài tập chương Tích phân bội',
        description: 'Hoàn thành 10 câu tự luận phần đổi biến tọa độ cực.',
        dueDate: addDaysIso(today, -1),
        dueTime: '17:00',
        priority: 'high',
        estimatedMinutes: 90,
      });
      await txAssignment.update(userId, a2.id, { status: 'in_progress' });

      await txAssignment.create(userId, {
        courseId: net.id,
        title: 'Lab Wireshark: Phân tích gói tin TCP/HTTP',
        description: 'Bắt gói tin 3-way handshake và xuất báo cáo PDF.',
        dueDate: addDaysIso(today, 4),
        dueTime: '23:59',
        priority: 'medium',
        estimatedMinutes: 120,
      });

      await txAssignment.create(userId, {
        courseId: eng.id,
        title: 'Chuẩn bị slide thuyết trình Technical Topic',
        description: '8–10 slide tiếng Anh trình bày trong 7 phút.',
        dueDate: addDaysIso(today, 6),
        dueTime: '20:00',
        priority: 'medium',
        estimatedMinutes: 90,
      });

      const a5 = await txAssignment.create(userId, {
        courseId: dsa.id,
        title: 'Bài tập Stack & Queue cơ bản',
        description: '',
        dueDate: addDaysIso(today, -3),
        dueTime: '23:59',
        priority: 'medium',
        estimatedMinutes: 60,
      });
      await txAssignment.update(userId, a5.id, { status: 'done' });

      const a6 = await txAssignment.create(userId, {
        courseId: math.id,
        title: 'Ôn tập Chuỗi số & Chuỗi lũy thừa',
        description: '',
        dueDate: addDaysIso(today, -2),
        dueTime: '23:59',
        priority: 'low',
        estimatedMinutes: 60,
      });
      await txAssignment.update(userId, a6.id, { status: 'done' });

      // Fixed schedules (Mon-Fri, non-overlapping)
      const fixedItems = [
        { courseId: dsa.id, title: 'Cấu trúc dữ liệu & GT', dayOfWeek: 1, startTime: '07:30', endTime: '09:30', location: 'P.301-B1' },
        { courseId: math.id, title: 'Giải tích 2', dayOfWeek: 1, startTime: '13:30', endTime: '15:30', location: 'P.204-A2' },
        { courseId: net.id, title: 'Mạng máy tính', dayOfWeek: 2, startTime: '09:30', endTime: '11:30', location: 'Lab 402' },
        { courseId: dsa.id, title: 'Thực hành CTDL', dayOfWeek: 3, startTime: '07:30', endTime: '09:30', location: 'Lab 105' },
        { courseId: eng.id, title: 'Tiếng Anh CN', dayOfWeek: 4, startTime: '13:30', endTime: '15:30', location: 'P.108-C1' },
        { courseId: math.id, title: 'Bài tập Giải tích 2', dayOfWeek: 5, startTime: '09:30', endTime: '11:30', location: 'P.204-A2' },
      ];
      for (const f of fixedItems) {
        await txSchedule.createFixed(userId, f);
      }

      // Free availability windows (evenings + weekend, non-overlapping with fixed)
      const availItems = [
        { dayOfWeek: 1, startTime: '19:00', endTime: '21:30' },
        { dayOfWeek: 2, startTime: '19:30', endTime: '21:30' },
        { dayOfWeek: 3, startTime: '19:00', endTime: '21:00' },
        { dayOfWeek: 4, startTime: '19:00', endTime: '21:30' },
        { dayOfWeek: 5, startTime: '19:00', endTime: '21:00' },
        { dayOfWeek: 6, startTime: '09:00', endTime: '11:30' },
        { dayOfWeek: 6, startTime: '14:30', endTime: '17:00' },
        { dayOfWeek: 7, startTime: '09:00', endTime: '11:30' },
      ];
      for (const av of availItems) {
        await txSchedule.createAvailability(userId, av);
      }

      return {
        coursesCount: 4,
        assignmentsCount: 6,
        fixedSchedulesCount: fixedItems.length,
        availabilitySlotsCount: availItems.length,
      };
    });
  }
}
