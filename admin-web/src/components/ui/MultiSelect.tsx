'use client';

import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from "@/lib/utils";

interface Option {
  _id: string;
  name: string;
}

interface MultiSelectProps {
  options: Option[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
}

export const MultiSelect: React.FC<MultiSelectProps> = ({ 
  options, 
  selectedIds, 
  onChange,
  placeholder = 'Chọn thể loại...',
  disabled = false
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleOption = (id: string) => {
    const newIds = selectedIds.includes(id)
      ? selectedIds.filter(i => i !== id)
      : [...selectedIds, id];
    onChange(newIds);
  };

  const selectedOptions = options.filter(opt => selectedIds.includes(opt._id));

  return (
    <div className={cn("relative", disabled && "opacity-60 cursor-not-allowed pointer-events-none")} ref={dropdownRef}>
      <div 
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className={cn(
          "w-full px-4 py-3 bg-background border border-accent border-opacity-20 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all shadow-sm flex items-center justify-between min-h-[52px]",
          !disabled ? "cursor-pointer" : "cursor-not-allowed"
        )}
      >
        <div className="flex flex-wrap gap-2">
          {selectedOptions.length > 0 ? (
            selectedOptions.map(opt => (
              <span 
                key={opt._id}
                className="flex items-center gap-1 px-2 py-1 bg-primary/10 text-primary text-xs font-bold rounded-lg border border-primary/20"
              >
                {opt.name}
                <X 
                  size={12} 
                  className={cn(!disabled && "cursor-pointer hover:text-primary/70")} 
                  onClick={(e) => {
                    if (disabled) return;
                    e.stopPropagation();
                    toggleOption(opt._id);
                  }}
                />
              </span>
            ))
          ) : (
            <span className="text-text-secondary opacity-60">{placeholder}</span>
          )}
        </div>
        <ChevronDown 
          size={20} 
          className={`text-text-secondary transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} 
        />
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 5, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="absolute z-50 w-full bg-surface border border-accent border-opacity-20 rounded-2xl shadow-2xl overflow-hidden max-h-60 overflow-y-auto"
          >
            <div className="p-2 space-y-1">
              {options.length > 0 ? (
                options.map(opt => {
                  const isSelected = selectedIds.includes(opt._id);
                  return (
                    <div 
                      key={opt._id}
                      onClick={() => toggleOption(opt._id)}
                      className={`flex items-center justify-between px-3 py-2.5 rounded-xl cursor-pointer transition-colors ${
                        isSelected 
                          ? 'bg-primary/10 text-primary' 
                          : 'hover:bg-accent/5 text-text-primary'
                      }`}
                    >
                      <span className="text-sm font-medium">{opt.name}</span>
                      <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all ${
                        isSelected 
                          ? 'bg-primary border-primary' 
                          : 'border-accent border-opacity-20'
                      }`}>
                        {isSelected && <Check size={14} className="text-white" strokeWidth={3} />}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="px-3 py-4 text-center text-text-secondary text-sm">
                  Không có dữ liệu
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
