import { Request, Response, NextFunction } from 'express';
import authService from '../services/auth.service';
import { createAuditLog } from '../utils/auditLogger';
import { extractAuditContext } from '../utils/request';

class AuthController {
  /**
   * Đăng ký tài khoản
   */
  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const { user, token } = await authService.register(req.body);

      const context = {
        actor: {
          _id: user._id.toString(),
          name: user.name
        },
        ip_address: req.ip || (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress,
        user_agent: req.headers['user-agent']
      };

      createAuditLog({
        context,
        action: "CREATE",
        resource: "USER",
        resourceId: user._id,
        summary: `Người dùng ${user.name} (${user.email}) đăng ký tài khoản mới`,
        before: null,
        after: { name: user.name, email: user.email, role: user.role },
      });

      res.status(201).json({
        success: true,
        message: 'Đăng ký tài khoản thành công',
        data: {
          token,
          user: {
            _id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            avatar_url: user.avatar_url,
            permissions: user.permissions
          }
        }
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Đăng nhập
   */
  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập đầy đủ email và mật khẩu' });
      }

      const { user, token } = await authService.login(email, password);

      // Ghi audit log đăng nhập thành công
      const context = {
        actor: {
          _id: user._id.toString(),
          name: user.name
        },
        ip_address: req.ip || (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress,
        user_agent: req.headers['user-agent']
      };

      createAuditLog({
        context,
        action: "LOGIN",
        resource: "USER",
        resourceId: user._id,
        summary: `Người dùng ${user.name} đăng nhập vào hệ thống`,
        before: null,
        after: null,
        metadata: { email: user.email }
      });

      res.status(200).json({
        success: true,
        message: 'Đăng nhập thành công',
        data: {
          token,
          user: {
            _id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            avatar_url: user.avatar_url,
            permissions: user.permissions
          }
        }
      });
    } catch (error: any) {
      res.status(401).json({
        success: false,
        message: error.message
      });
    }
  }

  /**
   * Lấy thông tin user hiện tại
   */
  async getMe(req: any, res: Response, next: NextFunction) {
    try {
      const user = await authService.getCurrentUser(req.user.id);
      if (!user) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });
      }

      res.status(200).json({
        success: true,
        data: user
      });
    } catch (error: any) {
      next(error);
    }
  }

  /**
   * Đổi mật khẩu
   */
  async changePassword(req: any, res: Response, next: NextFunction) {
    try {
      const { oldPassword, newPassword } = req.body;
      if (!oldPassword || !newPassword) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập đầy đủ thông tin' });
      }

      const context = extractAuditContext(req);
      await authService.changePassword(req.user.id, oldPassword, newPassword, context);

      res.status(200).json({
        success: true,
        message: 'Đổi mật khẩu thành công'
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  /**
   * Quên mật khẩu
   */
  async forgotPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập email' });
      }

      await authService.forgotPassword(email);

      res.status(200).json({
        success: true,
        message: 'Mật khẩu mới đã được gửi vào email của bạn'
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }
}

export default new AuthController();
