import { Errors } from '../contracts/errors.js';
import { addDaysIso, computeDashboardStats, rankAssignments, todayLocalDate } from '../domain/planner.js';
import type { AssignmentRepo } from '../repos/assignmentRepo.js';
import type { CourseRepo } from '../repos/courseRepo.js';

export class StudyService {
  constructor(
    private readonly courseRepo: CourseRepo,
    private readonly assignmentRepo: AssignmentRepo
  ) {}

  listCourses(userId: number) {
    return this.courseRepo.listByUser(userId);
  }

  createCourse(userId: number, data: { name: string; code: string; color: string }) {
    return this.courseRepo.create(userId, data);
  }

  async updateCourse(
    userId: number,
    id: number,
    data: Partial<{ name: string; code: string; color: string }>
  ) {
    const course = await this.courseRepo.update(userId, id, data);
    if (!course) throw Errors.notFound('Không tìm thấy môn học');
    return course;
  }

  async deleteCourse(userId: number, id: number) {
    const deleted = await this.courseRepo.delete(userId, id);
    if (!deleted) throw Errors.notFound('Không tìm thấy môn học');
  }

  async listRankedAssignments(userId: number) {
    const todayStr = todayLocalDate();
    const [assignments, subtasks, courses] = await Promise.all([
      this.assignmentRepo.listByUser(userId),
      this.assignmentRepo.listAllSubtasksByUser(userId),
      this.courseRepo.listByUser(userId),
    ]);
    return rankAssignments(assignments, subtasks, courses, todayStr);
  }

  async getDashboardStats(userId: number) {
    const todayStr = todayLocalDate();
    const weekEndStr = addDaysIso(todayStr, 6);
    const [assignments, courses] = await Promise.all([
      this.assignmentRepo.listByUser(userId),
      this.courseRepo.listByUser(userId),
    ]);
    return computeDashboardStats(assignments, courses, todayStr, weekEndStr);
  }

  async createAssignment(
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
  ) {
    const course = await this.courseRepo.findById(userId, data.courseId);
    if (!course) throw Errors.notFound('Môn học không tồn tại');
    return this.assignmentRepo.create(userId, data);
  }

  async updateAssignment(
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
  ) {
    if (data.courseId !== undefined) {
      const course = await this.courseRepo.findById(userId, data.courseId);
      if (!course) throw Errors.notFound('Môn học không tồn tại');
    }
    const assignment = await this.assignmentRepo.update(userId, id, data);
    if (!assignment) throw Errors.notFound('Không tìm thấy bài tập');
    return assignment;
  }

  async deleteAssignment(userId: number, id: number) {
    const deleted = await this.assignmentRepo.delete(userId, id);
    if (!deleted) throw Errors.notFound('Không tìm thấy bài tập');
  }

  async createSubtask(
    userId: number,
    assignmentId: number,
    data: { title: string; estimatedMinutes: number }
  ) {
    const assignment = await this.assignmentRepo.findById(userId, assignmentId);
    if (!assignment) throw Errors.notFound('Không tìm thấy bài tập');
    const existing = await this.assignmentRepo.listSubtasks(userId, assignmentId);
    return this.assignmentRepo.createSubtask(
      userId,
      assignmentId,
      data.title,
      data.estimatedMinutes,
      existing.length
    );
  }

  async updateSubtask(
    userId: number,
    subtaskId: number,
    data: Partial<{ title: string; isDone: boolean; estimatedMinutes: number }>
  ) {
    const subtask = await this.assignmentRepo.updateSubtask(userId, subtaskId, data);
    if (!subtask) throw Errors.notFound('Không tìm thấy bước nhỏ');
    return subtask;
  }

  async deleteSubtask(userId: number, subtaskId: number) {
    const deleted = await this.assignmentRepo.deleteSubtask(userId, subtaskId);
    if (!deleted) throw Errors.notFound('Không tìm thấy bước nhỏ');
  }
}
