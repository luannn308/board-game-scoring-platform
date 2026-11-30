import { Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import Group, { IGroup } from '../models/Group';
import GroupMember, { GroupMemberRole, IGroupMember } from '../models/GroupMember';
import User from '../models/User';
import { cache } from '../utils/cache';

/**
 * Middleware nhận diện ngữ cảnh Nhóm (Group Context) qua Header X-Group-Id.
 * - Nếu không có Header X-Group-Id: Fallback về CLB Homefun (is_default: true) nếu là thành viên hoặc request công khai.
 * - Nếu có Header X-Group-Id: Xác thực ID nhóm và bắt buộc kiểm tra tư cách thành viên nhóm với mọi user thường.
 */
export const requireGroupContext = async (req: any, res: Response, next: NextFunction) => {
  try {
    // Defense-in-depth: giải mã JWT gắn req.user nếu middleware này chạy trước protect
    if (!req.user && req.headers?.authorization && req.headers.authorization.startsWith('Bearer')) {
      const token = req.headers.authorization.split(' ')[1];
      try {
        const decoded: any = jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret');
        const userCacheKey = `auth:user:${decoded.id}`;
        let user = cache.get<any>(userCacheKey);
        if (!user) {
          user = await User.findById(decoded.id).select('-password').lean();
          if (user) {
            cache.set(userCacheKey, user, 300);
          }
        }
        if (user) {
          req.user = user;
        }
      } catch {
        return res.status(401).json({
          success: false,
          message: 'Token không hợp lệ hoặc đã hết hạn',
        });
      }
    }

    const headerGroupId = req.headers['x-group-id'] || req.headers['X-Group-Id'];

    let group: IGroup | null = null;

    if (!headerGroupId) {
      // 1. Cơ chế Default Fallback cho Client cũ Homefun
      const cacheKey = 'group:default';
      group = cache.get<IGroup>(cacheKey) || null;

      if (!group) {
        group = await Group.findOne({ is_default: true }).lean();
        if (!group) {
          group = await Group.findOne({ slug: 'homefun' }).lean();
        }
        if (group) {
          cache.set(cacheKey, group, 600);
        }
      }

      if (!group) {
        return res.status(500).json({
          success: false,
          message: 'Hệ thống chưa thiết lập nhóm mặc định. Vui lòng chạy migration script.',
        });
      }
    } else {
      // 2. Xác thực khi Client gửi kèm Header X-Group-Id
      const groupIdStr = Array.isArray(headerGroupId) ? headerGroupId[0] : String(headerGroupId);
      if (!mongoose.Types.ObjectId.isValid(groupIdStr)) {
        return res.status(400).json({
          success: false,
          message: 'Mã định danh nhóm (X-Group-Id) không hợp lệ',
        });
      }

      const cacheKey = `group:detail:${groupIdStr}`;
      group = cache.get<IGroup>(cacheKey) || null;

      if (!group) {
        group = await Group.findById(groupIdStr).lean();
        if (group) {
          cache.set(cacheKey, group, 300);
        }
      }

      if (!group) {
        return res.status(404).json({
          success: false,
          message: 'Nhóm không tồn tại hoặc đã bị giải tán',
        });
      }
    }

    req.group = group;

    // Kiểm tra trạng thái hoạt động của nhóm (chỉ cho phép System Admin truy cập khi bị SUSPENDED)
    if (group.status === 'SUSPENDED' && req.user?.role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        code: 'GROUP_SUSPENDED',
        message: 'Nhóm này hiện đang bị tạm dừng hoạt động',
      });
    }

    // Nếu request đã được xác thực (có req.user), lấy quyền thành viên của user trong nhóm
    if (req.user && req.user._id) {
      const memberCacheKey = `group:member:${group._id}:${req.user._id}`;
      let member = cache.get<IGroupMember>(memberCacheKey) || null;

      if (!member) {
        member = await GroupMember.findOne({
          group_id: group._id,
          user_id: req.user._id,
        }).lean();

        if (member) {
          cache.set(memberCacheKey, member, 300);
        }
      }

      if (member) {
        const memberStatus = member.status || 'ACTIVE';
        if (memberStatus === 'REMOVED') {
          if (req.user.role === 'ADMIN') {
            req.groupRole = 'OWNER';
          } else {
            return res.status(403).json({
              success: false,
              message: 'Bạn không phải là thành viên của nhóm này',
            });
          }
        } else if (memberStatus === 'PENDING') {
          if (req.user.role === 'ADMIN') {
            req.groupRole = 'OWNER';
          } else {
            return res.status(403).json({
              success: false,
              code: 'GROUP_MEMBERSHIP_PENDING',
              message: 'Yêu cầu tham gia nhóm của bạn đang chờ Chủ nhóm phê duyệt',
            });
          }
        } else {
          req.groupMember = member;
          req.groupRole = member.role;
        }
      } else if (req.user.role === 'ADMIN') {
        req.groupRole = 'OWNER';
      } else {
        return res.status(403).json({
          success: false,
          message: 'Bạn không phải là thành viên của nhóm này',
        });
      }
    }

    next();
  } catch (error: any) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Lỗi kiểm tra ngữ cảnh nhóm',
    });
  }
};

/**
 * Middleware phân quyền trong nhóm (Group RBAC)
 */
export const requireGroupRole = (...roles: GroupMemberRole[]) => {
  return (req: any, res: Response, next: NextFunction) => {
    // Quản trị viên hệ thống có toàn quyền bypass
    if (req.user && req.user.role === 'ADMIN') {
      return next();
    }

    if (!req.groupRole || !roles.includes(req.groupRole)) {
      return res.status(403).json({
        success: false,
        message: `Hành động này yêu cầu quyền ${roles.join(' hoặc ')} trong nhóm`,
      });
    }

    next();
  };
};
