'use client';

import React from 'react';
import { Search, Calendar, RefreshCw } from 'lucide-react';
import { AuditLogFilters } from '@/services/audit-log.service';

interface AuditLogFilterProps {
  filters: AuditLogFilters;
  onChange: (filters: AuditLogFilters) => void;
  onReset: () => void;
}

const ACTION_OPTIONS = [
  { value: '', label: 'Tất cả hành động' },
  { value: 'CREATE', label: 'Tạo mới (CREATE)' },
  { value: 'UPDATE', label: 'Cập nhật (UPDATE)' },
  { value: 'DELETE', label: 'Xóa (DELETE)' },
  { value: 'LOGIN', label: 'Đăng nhập (LOGIN)' },
  { value: 'RECALCULATE_STATS', label: 'Tính toán lại thống kê' },
  { value: 'FLUSH_CACHE', label: 'Xóa cache hệ thống' },
];

const RESOURCE_OPTIONS = [
  { value: '', label: 'Tất cả đối tượng' },
  { value: 'MATCH', label: 'Ván chơi (MATCH)' },
  { value: 'BOARDGAME', label: 'Board Game' },
  { value: 'USER', label: 'Người dùng (USER)' },
  { value: 'CATEGORY', label: 'Thể loại (CATEGORY)' },
  { value: 'TOURNAMENT', label: 'Giải đấu (TOURNAMENT)' },
  { value: 'SYSTEM', label: 'Hệ thống (SYSTEM)' },
];

export default function AuditLogFilter({ filters, onChange, onReset }: AuditLogFilterProps) {
  const handleInputChange = (key: keyof AuditLogFilters, value: any) => {
    onChange({
      ...filters,
      [key]: value,
    });
  };

  return (
    <div className="bg-surface p-6 rounded-xl border border-accent border-opacity-10 shadow-sm space-y-4">
      {/* Hàng 1: Search chung và Actor */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Tìm kiếm chung */}
        <div className="relative md:col-span-2">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-text-secondary w-5 h-5" />
          <input
            type="text"
            placeholder="Tìm kiếm nội dung tóm tắt log..."
            value={filters.search || ''}
            onChange={(e) => handleInputChange('search', e.target.value)}
            className="w-full pl-12 pr-4 py-3 bg-background/30 border border-accent border-opacity-20 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-text-primary placeholder:text-text-secondary/50 text-sm"
          />
        </div>

        {/* Tìm kiếm người thực hiện */}
        <div className="relative">
          <input
            type="text"
            placeholder="Tên người thực hiện (Actor)..."
            value={filters.actor || ''}
            onChange={(e) => handleInputChange('actor', e.target.value)}
            className="w-full px-4 py-3 bg-background/30 border border-accent border-opacity-20 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-text-primary placeholder:text-text-secondary/50 text-sm"
          />
        </div>
      </div>

      {/* Hàng 2: Bộ lọc chuyên sâu & Date Range */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 items-end">
        {/* Bộ lọc Action */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-text-secondary uppercase tracking-wider">Hành động</label>
          <select
            value={filters.action || ''}
            onChange={(e) => handleInputChange('action', e.target.value)}
            className="w-full px-3 py-2.5 bg-background/30 border border-accent border-opacity-20 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-text-primary text-sm appearance-none cursor-pointer"
          >
            {ACTION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Bộ lọc Resource */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-text-secondary uppercase tracking-wider">Đối tượng tác động</label>
          <select
            value={filters.resource || ''}
            onChange={(e) => handleInputChange('resource', e.target.value)}
            className="w-full px-3 py-2.5 bg-background/30 border border-accent border-opacity-20 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-text-primary text-sm appearance-none cursor-pointer"
          >
            {RESOURCE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Từ ngày */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-text-secondary uppercase tracking-wider flex items-center gap-1">
            <Calendar size={12} /> Từ ngày
          </label>
          <input
            type="date"
            value={filters.startDate || ''}
            onChange={(e) => handleInputChange('startDate', e.target.value)}
            className="w-full px-3 py-2 bg-background/30 border border-accent border-opacity-20 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-text-primary text-sm cursor-pointer"
          />
        </div>

        {/* Đến ngày & Nút Reset */}
        <div className="space-y-1.5 flex gap-2 items-end">
          <div className="flex-1 space-y-1.5">
            <label className="text-xs font-bold text-text-secondary uppercase tracking-wider flex items-center gap-1">
              <Calendar size={12} /> Đến ngày
            </label>
            <input
              type="date"
              value={filters.endDate || ''}
              onChange={(e) => handleInputChange('endDate', e.target.value)}
              className="w-full px-3 py-2 bg-background/30 border border-accent border-opacity-20 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-text-primary text-sm cursor-pointer"
            />
          </div>

          <button
            type="button"
            onClick={onReset}
            className="p-2.5 bg-background hover:bg-accent/20 border border-accent rounded-lg text-text-primary transition-all flex items-center justify-center gap-1 flex-shrink-0"
            title="Đặt lại bộ lọc"
          >
            <RefreshCw size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
