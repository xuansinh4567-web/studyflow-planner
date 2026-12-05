import type { SqliteDb } from '../config/db.js';
import { Errors } from '../contracts/errors.js';
import type { AssignmentRepo } from '../repos/assignmentRepo.js';
import type { CourseRepo } from '../repos/courseRepo.js';
import type { ScheduleRepo } from '../repos/scheduleRepo.js';
import { addDaysIso, todayLocalDate } from '../domain/planner.js';

export class DemoSeedService {
  constructor(
    private readonly db: SqliteDb,
    private readonly courseRepo: CourseRepo,
    private readonly assignmentRepo: AssignmentRepo,
    private readonly scheduleRepo: ScheduleRepo
  ) {}

  seedForUser(userId: number, replaceExisting = false) {
    const existingCourses = this.courseRepo.listByUser(userId);
    const existingFixed = this.scheduleRepo.listFixed(userId);
    const existingAvail = this.scheduleRepo.listAvailability(userId);

    const hasAnyData =
      existingCourses.length > 0 || existingFixed.length > 0 || existingAvail.length > 0;

    if (hasAnyData && !replaceExisting) {
      throw Errors.conflict(
        'Tài khoản đã có dữ liệu. Chọn chế độ thay thế dữ liệu cũ nếu muốn nạp lại bộ mẫu.'
      );
    }

    const today = todayLocalDate();

    this.db.exec('BEGIN');
    try {
      if (replaceExisting) {
        this.db.prepare('DELETE FROM study_sessions WHERE user_id = ?').run(userId);
        this.db.prepare('DELETE FROM ai_proposals WHERE user_id = ?').run(userId);
        this.db.prepare('DELETE FROM fixed_schedules WHERE user_id = ?').run(userId);
        this.db.prepare('DELETE FROM availability_slots WHERE user_id = ?').run(userId);
        this.db.prepare('DELETE FROM subtasks WHERE user_id = ?').run(userId);
        this.db.prepare('DELETE FROM assignments WHERE user_id = ?').run(userId);
        this.db.prepare('DELETE FROM courses WHERE user_id = ?').run(userId);
      }

      const dsa = this.courseRepo.create(userId, {
        name: 'Cấu trúc dữ liệu & Giải thuật',
        code: 'CS201',
        color: '#3b82f6',
      });
      const math = this.courseRepo.create(userId, {
        name: 'Giải tích 2',
        code: 'MATH102',
        color: '#10b981',
      });
      const eng = this.courseRepo.create(userId, {
        name: 'Tiếng Anh chuyên ngành',
        code: 'ENG204',
        color: '#8b5cf6',
      });
      const net = this.courseRepo.create(userId, {
        name: 'Mạng máy tính',
        code: 'NET301',
        color: '#f59e0b',
      });

      // Assignments spanning overdue, today, this week, done
      const a1 = this.assignmentRepo.create(userId, {
        courseId: dsa.id,
        title: 'Cài đặt cây AVL & phân tích độ phức tạp',
        description: 'Viết code C++/TS kèm unit test kiểm tra phép quay trái/phải.',
        dueDate: addDaysIso(today, 2),
        dueTime: '23:59',
        priority: 'high',
        estimatedMinutes: 150,
      });
      this.assignmentRepo.createSubtask(userId, a1.id, 'Đọc lại lý thuyết cân bằng cây AVL', 30, 0);
      this.assignmentRepo.createSubtask(userId, a1.id, 'Cài đặt insert + xoay đơn/xoay kép', 60, 1);
      this.assignmentRepo.createSubtask(userId, a1.id, 'Viết bộ test & đo thời gian chạy', 45, 2);

      const a2 = this.assignmentRepo.create(userId, {
        courseId: math.id,
        title: 'Nộp bài tập chương Tích phân bội',
        description: 'Hoàn thành 10 câu tự luận phần đổi biến tọa độ cực.',
        dueDate: addDaysIso(today, -1),
        dueTime: '17:00',
        priority: 'high',
        estimatedMinutes: 90,
      });
      this.assignmentRepo.update(userId, a2.id, { status: 'in_progress' });

      this.assignmentRepo.create(userId, {
        courseId: net.id,
        title: 'Lab Wireshark: Phân tích gói tin TCP/HTTP',
        description: 'Bắt gói tin 3-way handshake và xuất báo cáo PDF.',
        dueDate: addDaysIso(today, 4),
        dueTime: '23:59',
        priority: 'medium',
        estimatedMinutes: 120,
      });

      this.assignmentRepo.create(userId, {
        courseId: eng.id,
        title: 'Chuẩn bị slide thuyết trình Technical Topic',
        description: '8–10 slide tiếng Anh trình bày trong 7 phút.',
        dueDate: addDaysIso(today, 6),
        dueTime: '20:00',
        priority: 'medium',
        estimatedMinutes: 90,
      });

      const a5 = this.assignmentRepo.create(userId, {
        courseId: dsa.id,
        title: 'Bài tập Stack & Queue cơ bản',
        description: '',
        dueDate: addDaysIso(today, -3),
        dueTime: '23:59',
        priority: 'medium',
        estimatedMinutes: 60,
      });
      this.assignmentRepo.update(userId, a5.id, { status: 'done' });

      const a6 = this.assignmentRepo.create(userId, {
        courseId: math.id,
        title: 'Ôn tập Chuỗi số & Chuỗi lũy thừa',
        description: '',
        dueDate: addDaysIso(today, -2),
        dueTime: '23:59',
        priority: 'low',
        estimatedMinutes: 60,
      });
      this.assignmentRepo.update(userId, a6.id, { status: 'done' });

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
        this.scheduleRepo.createFixed(userId, f);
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
        this.scheduleRepo.createAvailability(userId, av);
      }

      this.db.exec('COMMIT');
      return {
        coursesCount: 4,
        assignmentsCount: 6,
        fixedSchedulesCount: fixedItems.length,
        availabilitySlotsCount: availItems.length,
      };
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }
}
