'use client';

import React from 'react';
import { User, Mail, Award } from 'lucide-react';
import { User as UserType } from '@/services/user.service';

interface BasicInfoFieldsProps {
  formData: Partial<UserType>;
  onChange: (updates: Partial<UserType>) => void;
}

const BasicInfoFields: React.FC<BasicInfoFieldsProps> = ({ formData, onChange }) => {
  return (
    <div className="space-y-6">
      {/* Name Field */}
      <div className="space-y-2">
        <label className="text-sm font-bold text-text-primary flex items-center gap-2">
          <User size={16} className="text-primary" />
          Họ và tên <span className="text-error">*</span>
        </label>
        <input
          type="text"
          required
          value={formData.name || ''}
          onChange={(e) => onChange({ name: e.target.value })}
          placeholder="Nhập tên người chơi..."
          className="w-full px-4 py-3 bg-accent/5 border border-accent/10 rounded-2xl focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
        />
      </div>

      {/* Email Field */}
      <div className="space-y-2">
        <label className="text-sm font-bold text-text-primary flex items-center gap-2">
          <Mail size={16} className="text-primary" />
          Email
        </label>
        <input
          type="email"
          value={formData.email || ''}
          onChange={(e) => onChange({ email: e.target.value })}
          placeholder="example@gmail.com"
          className="w-full px-4 py-3 bg-accent/5 border border-accent/10 rounded-2xl focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
        />
      </div>

      {/* Role Selection */}
      <div className="space-y-2">
        <label className="text-sm font-bold text-text-primary flex items-center gap-2">
          <Award size={16} className="text-primary" />
          Vai trò hệ thống
        </label>
        <div className="relative">
          <select
            value={formData.role || 'USER'}
            onChange={(e) => onChange({ role: e.target.value as any })}
            className="w-full px-4 py-3 bg-accent/5 border border-accent/10 rounded-2xl focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all appearance-none cursor-pointer"
          >
            <option value="USER">USER (Theo phân quyền dưới)</option>
            <option value="ADMIN">ADMIN (Toàn quyền)</option>
          </select>
          <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none opacity-50">
            <Award size={16} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default BasicInfoFields;
