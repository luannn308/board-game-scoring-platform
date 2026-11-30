'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { LucideIcon, TrendingUp, TrendingDown } from 'lucide-react';
import { clsx } from 'clsx';

interface StatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  trend?: {
    value: number;
    isUp: boolean;
  };
  customTrend?: React.ReactNode;
  color?: 'primary' | 'success' | 'error' | 'secondary';
  delay?: number;
}

const StatCard = ({ title, value, icon: Icon, trend, customTrend, color = 'primary', delay = 0 }: StatCardProps) => {
  const colorMap = {
    primary: 'text-primary bg-primary/10',
    success: 'text-success bg-success/10',
    error: 'text-error bg-error/10',
    secondary: 'text-secondary bg-secondary/10',
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay, duration: 0.4 }}
      whileHover={{ y: -5 }}
      className="glass-card rounded-xl p-6 flex flex-col gap-4"
    >
      <div className="flex items-center justify-between">
        <div className={clsx("w-12 h-12 rounded-lg flex items-center justify-center shadow-sm", colorMap[color])}>
          <Icon size={24} />
        </div>
        {trend && (
          <div className={clsx(
            "flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-full",
            trend.isUp ? "bg-success/10 text-success" : "bg-error/10 text-error"
          )}>
            {trend.isUp ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
            {trend.value}%
          </div>
        )}
        {!trend && customTrend && (
          <div>
            {customTrend}
          </div>
        )}
      </div>

      <div>
        <p className="text-text-secondary text-sm font-medium">{title}</p>
        <h3 className="text-2xl font-bold mt-1 tracking-tight">{value}</h3>
      </div>
    </motion.div>
  );
};

export default StatCard;
