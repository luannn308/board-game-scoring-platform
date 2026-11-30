'use client';

import React from 'react';
import { Gamepad2, Trophy, Target, Frown } from 'lucide-react';

interface StatsOverviewProps {
  stats?: {
    total_games_played: number;
    total_wins: number;
    win_rate: number;
    total_last_places: number;
  };
}

const StatsOverview: React.FC<StatsOverviewProps> = ({ stats }) => {
  if (!stats) return null;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-accent/5 rounded-2xl border border-accent/10">
      <div className="flex flex-col items-center justify-center p-2">
        <Gamepad2 size={16} className="text-primary mb-1" />
        <span className="text-xs text-text-secondary">Trận</span>
        <span className="text-sm font-bold text-text-primary">{stats.total_games_played}</span>
      </div>
      <div className="flex flex-col items-center justify-center p-2">
        <Trophy size={16} className="text-amber-500 mb-1" />
        <span className="text-xs text-text-secondary">Thắng</span>
        <span className="text-sm font-bold text-success">{stats.total_wins}</span>
      </div>
      <div className="flex flex-col items-center justify-center p-2">
        <Target size={16} className="text-secondary mb-1" />
        <span className="text-xs text-text-secondary">Thắng %</span>
        <span className="text-sm font-bold text-text-primary">{stats.win_rate}%</span>
      </div>
      <div className="flex flex-col items-center justify-center p-2">
        <Frown size={16} className="text-error mb-1 opacity-60" />
        <span className="text-xs text-text-secondary">Chót</span>
        <span className="text-sm font-bold text-text-primary">{stats.total_last_places}</span>
      </div>
    </div>
  );
};

export default StatsOverview;
