import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User';
import { cache } from '../utils/cache';

/**
 * Middleware bảo vệ các route yêu cầu đăng nhập
 */
export const protect = async (req: any, res: Response, next: NextFunction) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({ success: false, message: 'Vui lòng đăng nhập để truy cập' });
  }

  try {
    // Verify token
    const decoded: any = jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret');

    // Lấy thông tin user từ cache hoặc database
    const cacheKey = `auth:user:${decoded.id}`;
    let user = cache.get<any>(cacheKey);

    if (!user) {
      user = await User.findById(decoded.id).select('-password').lean();
      if (!user) {
        return res.status(401).json({ success: false, message: 'Người dùng không còn tồn tại' });
      }
      cache.set(cacheKey, user, 300); // Cache 5 phút
    }

    req.user = user;
    next();
  } catch {
    return res.status(401).json({ success: false, message: 'Token không hợp lệ hoặc đã hết hạn' });
  }
};

/**
 * Middleware phân quyền Admin
 */
export const authorize = (...roles: string[]) => {
  return (req: any, res: Response, next: NextFunction) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Quyền truy cập bị từ chối: Cần vai trò ${roles.join(', ')}`
      });
    }
    next();
  };
};
