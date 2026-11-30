'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Clock, ShieldAlert, Cpu, Eye, Globe } from 'lucide-react';
import { AuditLog } from '@/services/audit-log.service';

interface AuditLogTableProps {
  logs: AuditLog[];
  onSelectLog: (log: AuditLog) => void;
}

// Hàm format thời gian đẹp
export const formatDateTime = (dateStr: string) => {
  if (!dateStr) return { date: '—', time: '—' };
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return { date: '—', time: '—' };
  
  const pad = (num: number) => num.toString().padStart(2, '0');
  
  const date = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  
  return { date, time };
};

// Cấu hình Badge cho Action
const getActionBadgeClass = (action: string) => {
  switch (action) {
    case 'CREATE':
      return 'bg-success/10 text-success border border-success/20';
    case 'UPDATE':
      return 'bg-primary/10 text-primary border border-primary/20';
    case 'DELETE':
      return 'bg-error/10 text-error border border-error/20';
    case 'LOGIN':
      return 'bg-amber-500/10 text-amber-700 border border-amber-500/20';
    case 'RECALCULATE_STATS':
      return 'bg-blue-500/10 text-blue-700 border border-blue-500/20';
    case 'FLUSH_CACHE':
      return 'bg-rose-500/10 text-rose-700 border border-rose-500/20';
    default:
      return 'bg-text-secondary/10 text-text-secondary border border-accent/20';
  }
};

// Cấu hình Badge cho Resource
const getResourceBadgeClass = (resource: string) => {
  switch (resource) {
    case 'MATCH':
      return 'bg-indigo-500/10 text-indigo-700';
    case 'BOARDGAME':
      return 'bg-emerald-500/10 text-emerald-700';
    case 'USER':
      return 'bg-teal-500/10 text-teal-700';
    case 'CATEGORY':
      return 'bg-orange-500/10 text-orange-700';
    case 'TOURNAMENT':
      return 'bg-purple-500/10 text-purple-700';
    case 'SYSTEM':
      return 'bg-red-500/10 text-red-700';
    default:
      return 'bg-text-secondary/10 text-text-secondary';
  }
};

export default function AuditLogTable({ logs, onSelectLog }: AuditLogTableProps) {
  return (
    <div className="bg-surface rounded-xl border border-accent border-opacity-10 overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-background/50 border-b border-accent border-opacity-10">
              <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary min-w-[140px]">
                Thời gian
              </th>
              <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary min-w-[150px]">
                Người thực hiện (Actor)
              </th>
              <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary text-center min-w-[120px]">
                Hành động
              </th>
              <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary text-center min-w-[130px]">
                Đối tượng
              </th>
              <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary">
                Nội dung chi tiết
              </th>
              <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary text-right min-w-[100px]">
                Thao tác
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-accent divide-opacity-10">
            {logs.map((log) => {
              const { date, time } = formatDateTime(log.createdAt);
              
              return (
                <motion.tr
                  key={log._id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => onSelectLog(log)}
                  className="hover:bg-accent/5 transition-colors group cursor-pointer focus:outline-none focus:bg-accent/5"
                >
                  {/* Thời gian */}
                  <td className="px-6 py-4">
                    <div className="flex flex-col text-sm text-text-primary">
                      <span className="font-bold">{date}</span>
                      <span className="text-xs text-text-secondary flex items-center gap-1 mt-0.5">
                        <Clock size={12} className="opacity-75" />
                        {time}
                      </span>
                    </div>
                  </td>

                  {/* Người thực hiện (Actor) */}
                  <td className="px-6 py-4">
                    <div className="flex flex-col min-w-0">
                      <p className="font-bold text-text-primary truncate">
                        {log.actor_name}
                      </p>
                      {log.ip_address && (
                        <span className="text-xs text-text-secondary flex items-center gap-1 truncate mt-0.5">
                          <Globe size={11} className="opacity-75 flex-shrink-0" />
                          {log.ip_address}
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Hành động */}
                  <td className="px-6 py-4 text-center">
                    <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-bold tracking-wider ${getActionBadgeClass(log.action)}`}>
                      {log.action}
                    </span>
                  </td>

                  {/* Đối tượng */}
                  <td className="px-6 py-4 text-center">
                    <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${getResourceBadgeClass(log.resource)}`}>
                      {log.resource}
                    </span>
                  </td>

                  {/* Nội dung chi tiết */}
                  <td className="px-6 py-4">
                    <div className="text-sm text-text-primary line-clamp-2 max-w-[400px] leading-relaxed">
                      {log.summary}
                    </div>
                  </td>

                  {/* Thao tác (Xem chi tiết) */}
                  <td className="px-6 py-4 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectLog(log);
                      }}
                      className="p-2 text-text-secondary hover:text-primary hover:bg-primary/10 rounded-lg transition-all"
                      title="Xem chi tiết log"
                    >
                      <Eye size={18} />
                    </button>
                  </td>
                </motion.tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
