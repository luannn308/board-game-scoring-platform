'use client';

import React from 'react';
import { Target, Save, Check } from 'lucide-react';

interface PermissionsGridProps {
  permissions?: Record<string, string[]>;
  role?: string;
  onTogglePermission: (resource: string, action: string) => void;
}

const resources = [
  { key: 'MATCH', label: 'Trận đấu' },
  { key: 'BOARDGAME', label: 'Board Game' },
  { key: 'CATEGORY', label: 'Thể loại' },
  { key: 'USER', label: 'Người chơi' }
];

const actions = [
  { key: 'READ', label: 'Xem' },
  { key: 'CREATE', label: 'Thêm' },
  { key: 'EDIT', label: 'Sửa' },
  { key: 'DELETE', label: 'Xóa' }
];

const PermissionsGrid: React.FC<PermissionsGridProps> = ({ 
  permissions = {}, 
  role, 
  onTogglePermission 
}) => {
  const isAdmin = role === 'ADMIN';

  return (
    <div className="space-y-4 pt-4 border-t border-accent/10">
      <div className="flex items-center justify-between">
        <label className="text-sm font-bold text-text-primary flex items-center gap-2">
          <Target size={16} className="text-primary" />
          Phân quyền chi tiết (Basic Access)
        </label>
        {isAdmin && (
          <span className="text-[10px] bg-primary/10 text-primary px-2 py-1 rounded font-bold">ADMIN mặc định có toàn quyền</span>
        )}
      </div>

      <div className={`overflow-hidden rounded-2xl border border-accent/10 bg-accent/5 ${isAdmin ? 'opacity-50 pointer-events-none' : ''}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-accent/10">
                <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-text-secondary">Đối tượng</th>
                {actions.map(action => (
                  <th key={action.key} className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-text-secondary text-center">
                    {action.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-accent/5">
              {resources.map(resource => (
                <tr key={resource.key} className="hover:bg-accent/5 transition-colors">
                  <td className="px-4 py-3 text-sm font-bold text-text-primary">{resource.label}</td>
                  {actions.map(action => {
                    const isChecked = ((permissions as any)[resource.key] || []).includes(action.key);
                    return (
                      <td key={action.key} className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => onTogglePermission(resource.key, action.key)}
                          className={`w-6 h-6 rounded-lg border-2 transition-all flex items-center justify-center mx-auto
                            ${isChecked 
                              ? 'bg-primary border-primary text-white' 
                              : 'border-accent/20 hover:border-primary/50'
                            }`}
                        >
                          {isChecked && <Check size={14} />}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default PermissionsGrid;
