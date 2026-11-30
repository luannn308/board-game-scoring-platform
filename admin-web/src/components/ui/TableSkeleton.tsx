'use client';

import React from 'react';
import { motion } from 'framer-motion';

interface TableSkeletonProps {
  columns: number;
  rows?: number;
  hasAvatar?: boolean;
  actionColumn?: boolean;
}

const TableSkeleton: React.FC<TableSkeletonProps> = ({ 
  columns, 
  rows = 5,
  hasAvatar = false,
  actionColumn = true
}) => {
  return (
    <div className="bg-surface rounded-2xl border border-accent border-opacity-10 overflow-hidden shadow-sm animate-pulse">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-background/50">
              {Array.from({ length: columns }).map((_, i) => (
                <th key={i} className="px-6 py-4">
                  <div className="h-3 w-20 bg-accent/10 rounded-full"></div>
                </th>
              ))}
              {actionColumn && (
                <th className="px-6 py-4 text-right">
                  <div className="h-3 w-16 bg-accent/10 rounded-full ml-auto"></div>
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-accent divide-opacity-10">
            {Array.from({ length: rows }).map((_, rowIndex) => (
              <tr key={rowIndex}>
                {Array.from({ length: columns }).map((_, colIndex) => (
                  <td key={colIndex} className="px-6 py-4">
                    {colIndex === 0 && hasAvatar ? (
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-accent/5 flex-shrink-0"></div>
                        <div className="space-y-2">
                          <div className="h-4 w-32 bg-accent/10 rounded-full"></div>
                          <div className="h-3 w-24 bg-accent/5 rounded-full"></div>
                        </div>
                      </div>
                    ) : (
                      <div className={`h-4 bg-accent/10 rounded-full ${
                        colIndex % 2 === 0 ? 'w-24' : 'w-32'
                      }`}></div>
                    )}
                  </td>
                ))}
                {actionColumn && (
                  <td className="px-6 py-4">
                    <div className="flex justify-end gap-2">
                      <div className="w-9 h-9 bg-accent/5 rounded-lg"></div>
                      <div className="w-9 h-9 bg-accent/5 rounded-lg"></div>
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default TableSkeleton;
