import { Response, NextFunction } from 'express';
import { PermissionAction, PermissionResource } from '../models/User';

/**
 * Middleware kiểm tra quyền truy cập chi tiết
 * @param resource Đối tượng cần kiểm tra (MATCH, BOARDGAME, USER, CATEGORY)
 * @param action Hành động cần kiểm tra (READ, CREATE, EDIT, DELETE)
 */
export const checkPermission = (resource: PermissionResource, action: PermissionAction) => {
  return (req: any, res: Response, next: NextFunction) => {
    const user = req.user;

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Vui lòng đăng nhập để thực hiện hành động này'
      });
    }

    // Admin luôn có toàn quyền
    if (user.role === 'ADMIN') {
      return next();
    }

    // Kiểm tra quyền theo vai trò và permissions trong nhóm hiện tại (đã qua bước xác thực thành viên ở requireGroupContext)
    const groupRole = req.groupRole;
    if (groupRole) {
      if (groupRole === 'OWNER' || groupRole === 'ADMIN') {
        return next();
      }

      if (groupRole === 'MEMBER') {
        const memberPermissions = req.groupMember?.permissions;
        if (memberPermissions && typeof memberPermissions === 'object') {
          const allowedActions = memberPermissions[resource] || [];
          if (Array.isArray(allowedActions) && allowedActions.includes(action)) {
            return next();
          }
          return res.status(403).json({
            success: false,
            message: `Bạn không có quyền ${action} trên đối tượng ${resource} trong nhóm này`
          });
        }

        // Mặc định thành viên mới chỉ có quyền Xem (READ)
        if (action === 'READ') {
          return next();
        }

        return res.status(403).json({
          success: false,
          message: `Bạn không có quyền ${action} trên đối tượng ${resource} trong nhóm này`
        });
      }
    }

    // Kiểm tra quyền của User thường
    const userPermissions = user.permissions || {};
    const resourcePermissions = userPermissions[resource] || [];

    if (resourcePermissions.includes(action)) {
      return next();
    }

    return res.status(403).json({
      success: false,
      message: `Bạn không có quyền ${action} trên đối tượng ${resource}`
    });
  };
};
