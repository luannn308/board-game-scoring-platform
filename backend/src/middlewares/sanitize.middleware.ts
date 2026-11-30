import { Request, Response, NextFunction } from 'express';

/**
 * Kiểm tra đệ quy xem dữ liệu có chứa key toán tử MongoDB (bắt đầu bằng `$`)
 * hoặc key gây prototype pollution (`__proto__`, `constructor`, `prototype`) hay không.
 */
export const hasDangerousMongoKey = (value: unknown, depth = 0): boolean => {
  if (depth > 20 || value === null || typeof value !== 'object') {
    return false;
  }

  if (Array.isArray(value)) {
    return value.some((item) => hasDangerousMongoKey(item, depth + 1));
  }

  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (
      key.startsWith('$') ||
      key === '__proto__' ||
      key === 'constructor' ||
      key === 'prototype'
    ) {
      return true;
    }

    if (hasDangerousMongoKey((value as Record<string, unknown>)[key], depth + 1)) {
      return true;
    }
  }

  return false;
};

/**
 * Middleware chống NoSQL Injection toàn cục (tương thích Express 5).
 * Từ chối request (400) nếu `req.body`, `req.query` hoặc `req.params` chứa toán tử MongoDB (`$...`).
 */
export const preventNoSqlInjection = (req: Request, res: Response, next: NextFunction) => {
  if (
    hasDangerousMongoKey(req.body) ||
    hasDangerousMongoKey(req.query) ||
    hasDangerousMongoKey(req.params)
  ) {
    return res.status(400).json({
      success: false,
      message: 'Dữ liệu đầu vào không hợp lệ',
    });
  }

  next();
};
