'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Users, Edit2, Trash2, Trophy, Gamepad2, Target, User as UserIcon, Frown, Clock, Award } from 'lucide-react';
import Image from 'next/image';
import { userService, User } from '@/services/user.service';
import { useRouter } from 'next/navigation';
import PlayerModal from '@/components/players/PlayerModal';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import PageHeader from '@/components/ui/PageHeader';
import SearchInput from '@/components/ui/SearchInput';
import EmptyState from '@/components/ui/EmptyState';
import { toast } from 'sonner';

import Pagination from '@/components/ui/Pagination';
import TableSkeleton from '@/components/ui/TableSkeleton';

export default function PlayersPage() {
  const router = useRouter();
  const [players, setPlayers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState({
    totalPages: 1,
    totalResults: 0,
    limit: 10
  });
  
  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPlayer, setEditingPlayer] = useState<User | null>(null);
  
  // Confirm dialog states
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [deletingPlayer, setDeletingPlayer] = useState<User | null>(null);

  const fetchPlayers = React.useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await userService.getAdminUsers({ 
        page: currentPage, 
        limit: pagination.limit,
        search: searchQuery
      });
      
      const { results, totalPages, totalResults } = res.data;
      setPlayers(results || []);
      setPagination(prev => ({ ...prev, totalPages, totalResults }));
    } catch (err) {
      // Lỗi đã được api.client.ts xử lý hiển thị toast
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, searchQuery, pagination.limit]);

  useEffect(() => {
    fetchPlayers();
  }, [fetchPlayers]);

  const handleSavePlayer = async (userData: Partial<User>) => {
    try {
      if (editingPlayer) {
        await userService.updateUser(editingPlayer._id, userData);
      } else {
        await userService.createUser(userData);
      }
      toast.success(editingPlayer ? 'Cập nhật thành công' : 'Thêm người chơi thành công');
      fetchPlayers();
    } catch (err) {
      // Lỗi đã được api.client.ts xử lý hiển thị toast
      throw err;
    }
  };

  const handleDeleteClick = (player: User) => {
    setDeletingPlayer(player);
    setIsConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingPlayer) return;
    try {
      await userService.deleteUser(deletingPlayer._id);
      toast.success(`Đã xóa người chơi ${deletingPlayer.name}`);
      fetchPlayers();
    } catch (err) {
      // Lỗi đã được api.client.ts xử lý hiển thị toast
    } finally {
      setIsConfirmOpen(false);
      setDeletingPlayer(null);
    }
  };

  return (
    <div className="space-y-8 pb-20">
      <PageHeader 
        title="Quản lý Người chơi"
        description={`Tổng số ${pagination.totalResults} thành viên trong hệ thống.`}
        action={{
          label: "Thêm Người chơi",
          icon: Plus,
          onClick: () => {
            setEditingPlayer(null);
            setIsModalOpen(true);
          }
        }}
      />

      <div className="flex flex-col sm:flex-row items-center gap-4">
        <SearchInput 
          value={searchQuery}
          onChange={(val) => {
            setSearchQuery(val);
            setCurrentPage(1);
          }}
          placeholder="Tìm tên hoặc email..."
        />
      </div>

      <div className="mt-8">
        <AnimatePresence mode="popLayout">
          {isLoading ? (
            <TableSkeleton columns={5} rows={10} hasAvatar={true} />
          ) : players.length > 0 ? (
            <>
              <div className="bg-surface rounded-2xl border border-accent border-opacity-10 overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-background/50">
                        <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary">
                          Người chơi
                        </th>
                        <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary">
                          Vai trò
                        </th>
                        <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary text-center">
                          Số trận
                        </th>
                        <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary text-center">
                          Thắng
                        </th>
                        <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary text-center">
                          Tỉ lệ
                        </th>
                        <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary text-center">
                          Chót
                        </th>
                        <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary">
                          Sở trường
                        </th>
                        <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary">
                          Trận cuối
                        </th>
                        <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary text-right">
                          Thao tác
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-accent divide-opacity-10">
                      {players.map((player) => {
                        const winRate = player.stats?.win_rate || 0;
                        const lastPlaceRate = player.stats?.last_place_rate || 0;
                        const lastPlayedAt = player.stats?.last_played_at;

                        const avatarSrc = player.avatar_url
                          ? player.avatar_url.includes("http")
                            ? player.avatar_url
                            : `https://lh3.googleusercontent.com/d/${player.avatar_url}`
                          : null;

                        return (
                          <motion.tr
                            key={player._id}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => router.push(`/dashboard/players/${player._id}`)}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault();
                                router.push(`/dashboard/players/${player._id}`);
                              }
                            }}
                            role="button"
                            tabIndex={0}
                            className="hover:bg-accent/5 transition-colors group cursor-pointer focus:outline-none focus:bg-accent/5"
                          >
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center overflow-hidden flex-shrink-0">
                                  {avatarSrc ? (
                                    <div className="relative w-full h-full">
                                      <Image src={avatarSrc} alt={player.name} fill className="object-cover" />
                                    </div>
                                  ) : (
                                    <UserIcon className="text-primary w-5 h-5" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="font-bold text-text-primary group-hover:text-primary transition-colors truncate">
                                    {player.name}
                                  </p>
                                  <p className="text-text-secondary text-xs truncate">
                                    {player.email || "—"}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                player.role === 'ADMIN' 
                                  ? 'bg-primary/10 text-primary' 
                                  : 'bg-accent/10 text-text-secondary'
                              }`}>
                                {player.role}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-center">
                              <div className="flex items-center justify-center gap-1 text-sm font-bold text-text-primary">
                                <Gamepad2 size={14} className="text-primary/60" />
                                <span>{player.stats?.total_games_played || 0}</span>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-center">
                              <div className="flex items-center justify-center gap-1 text-sm font-bold text-success">
                                <Trophy size={14} className="text-amber-500/60" />
                                <span>{player.stats?.total_wins || 0}</span>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-center">
                              <div className="flex flex-col items-center">
                                <span className={`text-sm font-bold ${winRate >= 50 ? 'text-success' : winRate >= 30 ? 'text-primary' : 'text-text-primary'}`}>
                                  {winRate}%
                                </span>
                                <div className="w-12 h-1 bg-accent/10 rounded-full mt-1 overflow-hidden">
                                  <div className="h-full bg-primary" style={{ width: `${winRate}%` }} />
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-center">
                              <div className="flex items-center justify-center gap-1 text-sm font-bold text-text-secondary group-hover:text-error transition-colors">
                                <Frown size={14} className="opacity-60" />
                                <span>{player.stats?.total_last_places || 0}</span>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              {player.stats?.most_played_game ? (
                                <div className="flex items-center gap-2 max-w-[150px]">
                                  <div className="p-1.5 bg-primary/10 rounded-md">
                                    <Award size={12} className="text-primary" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold text-text-primary truncate" title={player.stats.most_played_game.name}>
                                      {player.stats.most_played_game.name}
                                    </p>
                                    <p className="text-[10px] text-text-secondary">
                                      {player.stats.most_played_game.count} trận
                                    </p>
                                  </div>
                                </div>
                              ) : (
                                <span className="text-xs text-text-secondary italic">Chưa có</span>
                              )}
                            </td>
                            <td className="px-6 py-4">
                              {lastPlayedAt ? (
                                <div className="flex items-center gap-1.5 text-xs text-text-secondary">
                                  <Clock size={12} />
                                  <span>{new Date(lastPlayedAt).toLocaleDateString('vi-VN')}</span>
                                </div>
                              ) : (
                                <span className="text-xs text-text-secondary opacity-50">—</span>
                              )}
                            </td>
                            <td className="px-6 py-4 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    setEditingPlayer(player);
                                    setIsModalOpen(true);
                                  }}
                                  className="p-2 text-text-secondary hover:text-primary hover:bg-primary/10 rounded-lg transition-all"
                                  title="Chỉnh sửa"
                                >
                                  <Edit2 size={18} />
                                </button>
                                <button
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    handleDeleteClick(player);
                                  }}
                                  className="p-2 text-text-secondary hover:text-error hover:bg-error/10 rounded-lg transition-all"
                                  title="Xóa"
                                >
                                  <Trash2 size={18} />
                                </button>
                              </div>
                            </td>
                          </motion.tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <Pagination 
                currentPage={currentPage}
                totalPages={pagination.totalPages}
                onPageChange={setCurrentPage}
                isLoading={isLoading}
              />
            </>
          ) : (
            <EmptyState 
              icon={Users}
              title="Không tìm thấy người chơi nào"
              description="Hãy thử thay đổi từ khóa tìm kiếm hoặc thêm người chơi mới."
            />
          )}
        </AnimatePresence>
      </div>

      {/* Modals */}
      <PlayerModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSavePlayer}
        player={editingPlayer}
      />

      <ConfirmDialog
        isOpen={isConfirmOpen}
        title="Xóa người chơi?"
        message={`Bạn có chắc chắn muốn xóa "${deletingPlayer?.name}"? Hành động này không thể hoàn tác và sẽ ảnh hưởng đến thống kê trận đấu.`}
        onConfirm={handleConfirmDelete}
        onCancel={() => setIsConfirmOpen(false)}
        confirmText="Xóa vĩnh viễn"
        type="danger"
      />
    </div>
  );
}
