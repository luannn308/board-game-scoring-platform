'use client';

import React from 'react';

interface SkeletonLoaderProps {
  viewType: 'grid' | 'list';
  count?: number;
  className?: string;
}

const SkeletonLoader: React.FC<SkeletonLoaderProps> = ({ 
  viewType, 
  count = 6,
  className = ""
}) => {
  return (
    <div className={`
      ${viewType === 'grid'
        ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        : "flex flex-col gap-4"}
      ${className}
    `}>
      {Array.from({ length: count }).map((_, i) => (
        <div 
          key={i} 
          className={`bg-surface animate-pulse border border-accent border-opacity-5 ${
            viewType === 'grid' ? 'h-64 rounded-3xl' : 'h-24 rounded-2xl'
          }`}
        ></div>
      ))}
    </div>
  );
};

export default SkeletonLoader;
