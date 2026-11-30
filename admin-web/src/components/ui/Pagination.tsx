'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { motion } from 'framer-motion';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  isLoading?: boolean;
}

const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  onPageChange,
  isLoading = false,
}) => {
  if (totalPages <= 1) return null;

  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  // Logic hiển thị thu gọn nếu quá nhiều trang
  const getVisiblePages = () => {
    if (totalPages <= 5) return pages;
    
    if (currentPage <= 3) return [1, 2, 3, '...', totalPages];
    if (currentPage >= totalPages - 2) return [1, '...', totalPages - 2, totalPages - 1, totalPages];
    
    return [1, '...', currentPage, '...', totalPages];
  };

  return (
    <div className="flex items-center justify-end gap-2 mt-8 py-4">
      <button
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1 || isLoading}
        className="w-10 h-10 flex items-center justify-center rounded-lg bg-surface border border-accent/30 disabled:opacity-30 hover:bg-primary/5 hover:border-primary/30 transition-all shadow-sm text-text-primary"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>

      <div className="flex items-center gap-1.5">
        {getVisiblePages().map((page, index) => (
          page === '...' ? (
            <span key={`dots-${index}`} className="px-2 text-text-secondary/50 font-medium">...</span>
          ) : (
            <button
              key={page}
              onClick={() => onPageChange(Number(page))}
              disabled={isLoading}
              className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold transition-all duration-300 ${
                currentPage === page
                  ? "bg-primary text-white shadow-primary/30 shadow-lg scale-105"
                  : "bg-surface border border-accent/30 text-text-primary hover:border-primary/50 hover:bg-primary/5 active:scale-95"
              }`}
            >
              {page}
            </button>
          )
        ))}
      </div>

      <button
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages || isLoading}
        className="w-10 h-10 flex items-center justify-center rounded-lg bg-surface border border-accent/30 disabled:opacity-30 hover:bg-primary/5 hover:border-primary/30 transition-all shadow-sm text-text-primary"
      >
        <ChevronRight className="w-5 h-5" />
      </button>
    </div>
  );
};

export default Pagination;
