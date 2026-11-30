import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import User, { IUser } from '../models/User';
import * as emailService from './email.service';
import { createAuditLog, AuditContext } from '../utils/auditLogger';
import mongoose from 'mongoose';

class AuthService {
  /**
   * Đăng ký người dùng mới (luôn gán role USER, không nhận role từ request)
   */
  async register(userData: any): Promise<{ user: IUser; token: string }> {
    const rawName = typeof userData?.name === 'string' ? userData.name.trim() : '';
    const normalizedEmail = typeof userData?.email === 'string' ? userData.email.trim().toLowerCase() : '';
    const password = typeof userData?.password === 'string' ? userData.password : '';
    const avatarUrl = typeof userData?.avatar_url === 'string' && userData.avatar_url.trim()
      ? userData.avatar_url.trim()
      : undefined;

    if (rawName.length < 2 || rawName.length > 60) {
      throw new Error('Tên hiển thị phải từ 2 đến 60 ký tự');
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!normalizedEmail || !emailRegex.test(normalizedEmail)) {
      throw new Error('Email không hợp lệ');
    }

    if (password.length < 6) {
      throw new Error('Mật khẩu phải có ít nhất 6 ký tự');
    }

    // Kiểm tra email đã tồn tại chưa
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      throw new Error('Email này đã được sử dụng');
    }

    // Hash mật khẩu
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Tạo user mới (cố định role = USER để chống leo thang đặc quyền)
    const user = new User({
      email: normalizedEmail,
      password: hashedPassword,
      name: rawName,
      avatar_url: avatarUrl,
      role: 'USER',
      permissions: {
        MATCH: ['READ', 'CREATE', 'EDIT'],
        BOARDGAME: ['READ'],
        USER: ['READ'],
        CATEGORY: ['READ'],
      },
    });

    const savedUser = await user.save();
    emailService.sendWelcomeEmail(savedUser).catch((err) => {
      console.error('Lỗi khi gửi email chào mừng (register):', err);
    });
    const token = this.generateToken(savedUser._id.toString());

    return { user: savedUser, token };
  }

  /**
   * Đăng nhập
   */
  async login(email: string, password: string): Promise<{ user: IUser; token: string }> {
    if (typeof email !== 'string' || typeof password !== 'string') {
      throw new Error('Email hoặc mật khẩu không đúng');
    }

    const normalizedEmail = email.trim();
    if (!normalizedEmail) {
      throw new Error('Email hoặc mật khẩu không đúng');
    }

    // Tìm user theo email
    const user = await User.findOne({ email: normalizedEmail });
    if (!user || !user.password) {
      throw new Error('Email hoặc mật khẩu không đúng');
    }

    // Kiểm tra mật khẩu
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      throw new Error('Email hoặc mật khẩu không đúng');
    }

    // Tạo JWT token
    const token = this.generateToken(user._id.toString());

    return { user, token };
  }

  /**
   * Tạo JWT Token
   */
  private generateToken(userId: string): string {
    const secret = process.env.JWT_SECRET || 'fallback-secret';
    const expiresIn = process.env.JWT_EXPIRES_IN || '7d';

    return jwt.sign({ id: userId }, secret, { 
      expiresIn: expiresIn as any 
    });
  }

  /**
   * Lấy thông tin user hiện tại từ token (dùng sau khi middleware đã verify)
   */
  async getCurrentUser(userId: string): Promise<IUser | null> {
    return await User.findById(userId).select('-password');
  }

  /**
   * Đổi mật khẩu
   */
  async changePassword(userId: string, oldPass: string, newPass: string, context?: AuditContext): Promise<void> {
    if (typeof oldPass !== 'string' || typeof newPass !== 'string') {
      throw new Error('Mật khẩu không hợp lệ');
    }

    const user = await User.findById(userId);
    if (!user || !user.password) {
      throw new Error('Không tìm thấy người dùng');
    }

    const isMatch = await bcrypt.compare(oldPass, user.password);
    if (!isMatch) {
      throw new Error('Mật khẩu cũ không chính xác');
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPass, salt);
    await user.save();

    // Ghi audit log bất đồng bộ
    createAuditLog({
      context,
      action: "UPDATE",
      resource: "USER",
      resourceId: user._id as mongoose.Types.ObjectId,
      summary: `Người dùng ${context?.actor?.name || "System"} thay đổi mật khẩu tài khoản`,
      before: null,
      after: null
    });
  }

  /**
   * Quên mật khẩu - Tạo pass random và gửi mail
   */
  async forgotPassword(email: string): Promise<void> {
    if (typeof email !== 'string' || !email.trim()) {
      throw new Error('Email không hợp lệ');
    }

    const normalizedEmail = email.trim();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      throw new Error('Email không tồn tại trong hệ thống');
    }

    // Tạo mật khẩu ngẫu nhiên 6 ký tự
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let randomPass = '';
    for (let i = 0; i < 6; i++) {
      randomPass += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(randomPass, salt);
    await user.save();

    // Gửi email
    await emailService.sendPasswordResetEmail(user, randomPass);
  }
}

export default new AuthService();
