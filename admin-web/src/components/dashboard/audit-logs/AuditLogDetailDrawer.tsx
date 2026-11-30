'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, User, Activity, Database, Calendar, Info, Terminal, ChevronRight } from 'lucide-react';
import { AuditLog } from '@/services/audit-log.service';
import { formatDateTime } from './AuditLogTable';

interface AuditLogDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  log: AuditLog | null;
}

// Helper flat object để diff dễ dàng
function flattenObject(obj: any, prefix = ''): Record<string, any> {
  if (!obj || typeof obj !== 'object') return {};
  const res: Record<string, any> = {};
  
  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      const val = obj[key];
      const newKey = prefix ? `${prefix}.${key}` : key;
      
      // Không flatten array hoặc các object đặc biệt (như ObjectId string)
      if (
        val !== null && 
        typeof val === 'object' && 
        !Array.isArray(val) && 
        !(val instanceof Date) &&
        Object.keys(val).length > 0
      ) {
        Object.assign(res, flattenObject(val, newKey));
      } else {
        res[newKey] = val;
      }
    }
  }
  return res;
}

interface DiffItem {
  key: string;
  type: 'ADDED' | 'DELETED' | 'UPDATED';
  oldValue: any;
  newValue: any;
}

// So sánh 2 object và trả về danh sách các thay đổi
function computeDiff(before: any, after: any): DiffItem[] {
  const flatBefore = flattenObject(before);
  const flatAfter = flattenObject(after);
  
  const allKeys = Array.from(new Set([...Object.keys(flatBefore), ...Object.keys(flatAfter)]));
  const diffs: DiffItem[] = [];
  
  // Các field hệ thống không cần so sánh chi tiết làm loãng thông tin
  const ignoredKeys = ['updatedAt', 'password'];
  
  for (const key of allKeys) {
    if (ignoredKeys.includes(key)) continue;
    
    const hasBefore = Object.prototype.hasOwnProperty.call(flatBefore, key);
    const hasAfter = Object.prototype.hasOwnProperty.call(flatAfter, key);
    const valBefore = flatBefore[key];
    const valAfter = flatAfter[key];
    
    // Convert giá trị về string để so sánh (đề phòng Mongo ID object vs string)
    const strBefore = valBefore !== undefined && valBefore !== null ? JSON.stringify(valBefore) : '';
    const strAfter = valAfter !== undefined && valAfter !== null ? JSON.stringify(valAfter) : '';
    
    if (hasBefore && !hasAfter) {
      diffs.push({ key, type: 'DELETED', oldValue: valBefore, newValue: undefined });
    } else if (!hasBefore && hasAfter) {
      diffs.push({ key, type: 'ADDED', oldValue: undefined, newValue: valAfter });
    } else if (strBefore !== strAfter) {
      diffs.push({ key, type: 'UPDATED', oldValue: valBefore, newValue: valAfter });
    }
  }
  
  return diffs;
}

export default function AuditLogDetailDrawer({ isOpen, onClose, log }: AuditLogDetailDrawerProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!log) return null;

  const { date, time } = formatDateTime(log.createdAt);
  const diffs = computeDiff(log.before, log.after);
  const hasChanges = diffs.length > 0;

  const renderValue = (val: any) => {
    if (val === undefined || val === null) return <span className="text-text-secondary/40 italic">null</span>;
    if (typeof val === 'boolean') return val ? 'true' : 'false';
    if (typeof val === 'object') return JSON.stringify(val);
    return String(val);
  };

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Lớp nền mờ (Backdrop) */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.5 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] cursor-pointer"
          />

          {/* Drawer trượt bên phải */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed right-0 top-0 h-full w-full max-w-[650px] bg-surface z-[9999] shadow-2xl flex flex-col border-l border-accent border-opacity-20 text-text-primary"
          >
            {/* Header */}
            <div className="p-6 border-b border-accent border-opacity-10 flex items-center justify-between bg-background/20">
              <div>
                <h3 className="font-bold text-lg text-text-primary">Chi tiết Audit Log</h3>
                <p className="text-xs text-text-secondary">ID: {log._id}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 hover:bg-accent/10 rounded-full transition-all text-text-secondary hover:text-text-primary"
              >
                <X size={20} />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Box Tóm tắt hành động */}
              <div className="p-4 bg-background/40 rounded-xl border border-accent border-opacity-10 space-y-2">
                <div className="flex items-center gap-2 text-primary font-bold text-sm">
                  <Info size={16} />
                  <span>Nội dung ghi nhận</span>
                </div>
                <p className="text-text-primary font-medium text-sm leading-relaxed">
                  {log.summary}
                </p>
              </div>

              {/* Grid Thông tin Meta */}
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-start gap-2.5">
                  <div className="p-2 bg-primary/10 text-primary rounded-lg mt-0.5">
                    <User size={16} />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold tracking-wider text-text-secondary">Người thực hiện</span>
                    <p className="font-bold text-sm text-text-primary">{log.actor_name}</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="p-2 bg-primary/10 text-primary rounded-lg mt-0.5">
                    <Calendar size={16} />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold tracking-wider text-text-secondary">Thời gian</span>
                    <p className="font-bold text-sm text-text-primary">{date} {time}</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="p-2 bg-primary/10 text-primary rounded-lg mt-0.5">
                    <Activity size={16} />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold tracking-wider text-text-secondary">Hành động</span>
                    <div>
                      <span className={`inline-block mt-0.5 px-2 py-0.5 text-[10px] font-bold rounded ${
                        log.action === 'CREATE' ? 'bg-success/15 text-success' :
                        log.action === 'UPDATE' ? 'bg-primary/15 text-primary' :
                        log.action === 'DELETE' ? 'bg-error/15 text-error' : 'bg-accent/30 text-text-secondary'
                      }`}>
                        {log.action}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="p-2 bg-primary/10 text-primary rounded-lg mt-0.5">
                    <Database size={16} />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold tracking-wider text-text-secondary">Đối tượng</span>
                    <div>
                      <span className="inline-block mt-0.5 px-2 py-0.5 text-[10px] font-bold rounded bg-text-secondary/15 text-text-secondary">
                        {log.resource}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Thông tin Network / Client */}
              {(log.ip_address || log.user_agent) && (
                <div className="p-4 bg-background/20 rounded-xl border border-accent border-opacity-10 space-y-2.5 text-xs">
                  <span className="font-bold text-text-secondary uppercase tracking-wider block">Thông tin Client</span>
                  {log.ip_address && (
                    <div className="flex justify-between">
                      <span className="text-text-secondary">Địa chỉ IP:</span>
                      <span className="font-medium text-text-primary font-mono">{log.ip_address}</span>
                    </div>
                  )}
                  {log.user_agent && (
                    <div className="space-y-1">
                      <span className="text-text-secondary block">Thiết bị (User Agent):</span>
                      <span className="font-medium text-text-primary block font-mono bg-background/50 p-2 rounded text-[10px] leading-normal break-all">
                        {log.user_agent}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* So sánh khác biệt dữ liệu (JSON Diff) */}
              <div className="space-y-3">
                <h4 className="font-bold text-sm text-text-primary uppercase tracking-wider flex items-center gap-1.5 border-b border-accent border-opacity-15 pb-2">
                  <Terminal size={16} className="text-primary" />
                  <span>So sánh thay đổi dữ liệu</span>
                </h4>

                {hasChanges ? (
                  <div className="space-y-3">
                    {diffs.map((diff) => (
                      <div
                        key={diff.key}
                        className="rounded-lg border border-accent border-opacity-10 overflow-hidden text-xs"
                      >
                        {/* Tên trường thay đổi */}
                        <div className="bg-background/40 px-3 py-2 border-b border-accent border-opacity-10 font-mono font-bold text-text-primary flex items-center justify-between">
                          <span>{diff.key}</span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold uppercase ${
                            diff.type === 'ADDED' ? 'bg-success/15 text-success' :
                            diff.type === 'DELETED' ? 'bg-error/15 text-error' : 'bg-primary/15 text-primary'
                          }`}>
                            {diff.type === 'ADDED' ? 'Thêm' : diff.type === 'DELETED' ? 'Xóa' : 'Sửa'}
                          </span>
                        </div>

                        {/* Chi tiết nội dung trước - sau */}
                        <div className="p-3 bg-surface font-mono space-y-1.5">
                          {diff.type !== 'ADDED' && (
                            <div className="flex items-start bg-error/5 p-2 rounded border-l-2 border-error text-error/90">
                              <span className="w-6 font-bold flex-shrink-0 text-center text-error">-</span>
                              <span className="break-all whitespace-pre-wrap">{renderValue(diff.oldValue)}</span>
                            </div>
                          )}
                          {diff.type === 'UPDATED' && (
                            <div className="flex justify-center text-text-secondary/40 my-1">
                              <ChevronRight size={16} className="rotate-90" />
                            </div>
                          )}
                          {diff.type !== 'DELETED' && (
                            <div className="flex items-start bg-success/5 p-2 rounded border-l-2 border-success text-success/90">
                              <span className="w-6 font-bold flex-shrink-0 text-center text-success">+</span>
                              <span className="break-all whitespace-pre-wrap">{renderValue(diff.newValue)}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 bg-background/20 rounded-xl border border-dashed border-accent text-text-secondary/70 text-sm">
                    {log.action === 'LOGIN' ? (
                      <p>Không có thay đổi dữ liệu đối với hành động Đăng nhập.</p>
                    ) : log.action === 'FLUSH_CACHE' ? (
                      <p>Không có thay đổi dữ liệu đối với hành động Xóa cache.</p>
                    ) : (
                      <p>Hành động không ghi nhận thay đổi dữ liệu chi tiết.</p>
                    )}
                  </div>
                )}
              </div>

              {/* Hiển thị Raw Metadata (nếu có) */}
              {log.metadata && Object.keys(log.metadata).length > 0 && (
                <div className="space-y-2">
                  <span className="font-bold text-xs text-text-secondary uppercase tracking-wider block">Metadata hệ thống</span>
                  <pre className="p-3 bg-background/30 rounded-lg border border-accent border-opacity-10 text-[10px] font-mono overflow-x-auto text-text-primary">
                    {JSON.stringify(log.metadata, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body
  );
}
