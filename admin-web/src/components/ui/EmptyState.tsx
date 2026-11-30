'use client';

import React from 'react';
import { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  className?: string;
}

const EmptyState: React.FC<EmptyStateProps> = ({ 
  icon: Icon, 
  title, 
  description,
  className = ""
}) => {
  return (
    <div className={`py-20 text-center bg-surface rounded-3xl border border-dashed border-accent border-opacity-30 ${className}`}>
      <Icon size={48} className="mx-auto text-accent opacity-20 mb-4" />
      <h3 className="text-xl font-bold text-text-primary">{title}</h3>
      <p className="text-text-secondary mt-2">{description}</p>
    </div>
  );
};

export default EmptyState;
