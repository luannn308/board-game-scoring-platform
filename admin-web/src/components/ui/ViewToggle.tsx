'use client';

import React from 'react';
import { LayoutGrid, List } from 'lucide-react';

interface ViewToggleProps {
  viewType: 'grid' | 'list';
  onViewChange: (viewType: 'grid' | 'list') => void;
}

const ViewToggle: React.FC<ViewToggleProps> = ({ viewType, onViewChange }) => {
  return (
    <div className="flex bg-surface p-1.5 rounded-2xl border border-accent border-opacity-10 shadow-sm shrink-0">
      <button
        onClick={() => onViewChange('list')}
        className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold transition-all ${
          viewType === 'list'
            ? 'bg-primary text-white shadow-lg shadow-primary/20'
            : 'text-text-secondary hover:bg-accent hover:bg-opacity-5'
        }`}
      >
        <List size={18} />
        <span className="text-sm">Danh sách</span>
      </button>
      <button
        onClick={() => onViewChange('grid')}
        className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold transition-all ${
          viewType === 'grid'
            ? 'bg-primary text-white shadow-lg shadow-primary/20'
            : 'text-text-secondary hover:bg-accent hover:bg-opacity-5'
        }`}
      >
        <LayoutGrid size={18} />
        <span className="text-sm">Lưới</span>
      </button>
    </div>
  );
};

export default ViewToggle;
