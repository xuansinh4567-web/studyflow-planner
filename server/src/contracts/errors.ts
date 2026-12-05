export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const Errors = {
  badRequest: (msg: string, details?: unknown) => new AppError(400, 'BAD_REQUEST', msg, details),
  unauthorized: (msg = 'Chưa đăng nhập hoặc token không hợp lệ') =>
    new AppError(401, 'UNAUTHORIZED', msg),
  forbidden: (msg = 'Không có quyền truy cập') => new AppError(403, 'FORBIDDEN', msg),
  notFound: (msg = 'Không tìm thấy dữ liệu') => new AppError(404, 'NOT_FOUND', msg),
  conflict: (msg: string) => new AppError(409, 'CONFLICT', msg),
  gone: (msg: string) => new AppError(410, 'EXPIRED', msg),
};
