'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Calendar, User2, ChevronRight, Trophy } from 'lucide-react';
import { dashboardService } from '@/services/dashboard.service';

interface MatchDisplay {
  id: string;
  gameName: string;
  date: string;
  players: number;
  winner: string;
}

const RecentMatches = () => {
  const router = useRouter();
  const [matches, setMatches] = useState<MatchDisplay[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRecentMatches = async () => {
      try {
        setLoading(true);
        const data = await dashboardService.getRecentMatches(5);
        
        // Map backend data to display format
        const formattedMatches = data.map((m: any) => {
          const winner = m.players?.find((p: any) => p.is_winner)?.name || 'Chưa có';
          return {
            id: m.match_id || m._id,
            gameName: m.board_game_name || 'N/A',
            date: m.play_date 
              ? new Date(m.play_date).toLocaleString('vi-VN', { 
                  day: '2-digit', 
                  month: '2-digit', 
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                }) 
              : 'N/A',
            players: m.player_count || 0,
            winner: winner,
          };
        });
        
        setMatches(formattedMatches);
      } catch (error) {
        console.error('Error loading recent matches:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchRecentMatches();
  }, []);

  if (loading) {
    return (
      <div className="glass-card rounded-xl p-8 h-[400px] flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-xl p-8 overflow-hidden">
      <div className="flex items-center justify-between mb-8 border-b border-white/5 pb-4">
        <div>
          <h3 className="text-xl font-bold">Trận đấu gần đây</h3>
          <p className="text-text-secondary text-sm mt-1">Lịch sử ghi điểm các ván board game mới nhất.</p>
        </div>
        <Link href="/dashboard/matches" className="text-primary font-bold text-sm hover:underline flex items-center gap-1 group">
          Xem tất cả
          <ChevronRight size={16} className="group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>

      <div className="overflow-x-auto no-scrollbar">
        {matches.length === 0 ? (
          <div className="py-20 text-center">
            <p className="text-text-secondary">Chưa có trận đấu nào được ghi lại.</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/5">
                <th className="pb-4 font-bold text-xs uppercase tracking-widest text-text-secondary">Tựa Game</th>
                <th className="pb-4 font-bold text-xs uppercase tracking-widest text-text-secondary">Ngày chơi</th>
                <th className="pb-4 font-bold text-xs uppercase tracking-widest text-text-secondary">Người chơi</th>
                <th className="pb-4 font-bold text-xs uppercase tracking-widest text-text-secondary">Người thắng</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {matches.map((match, idx) => (
                <motion.tr 
                  key={match.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 * idx }}
                  onClick={() => router.push(`/dashboard/matches/${match.id}`)}
                  className="group hover:bg-surface/50 transition-colors cursor-pointer"
                >
                  <td className="py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                        <Calendar className="text-primary w-5 h-5" />
                      </div>
                      <span className="font-bold">{match.gameName}</span>
                    </div>
                  </td>
                  <td className="py-4 text-sm text-text-secondary">{match.date}</td>
                  <td className="py-4">
                    <div className="flex items-center gap-2 text-sm">
                      <User2 size={14} className="text-text-secondary" />
                      {match.players} người
                    </div>
                  </td>
                  <td className="py-4">
                    <div className="flex items-center gap-2">
                      <Trophy size={14} className="text-success" />
                      <span className="text-sm font-medium">{match.winner}</span>
                    </div>
                  </td>
                  <td className="py-4 text-right">
                    <button className="p-2 hover:bg-white/5 rounded-lg transition-colors text-text-secondary">
                      <ChevronRight size={18} />
                    </button>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default RecentMatches;
