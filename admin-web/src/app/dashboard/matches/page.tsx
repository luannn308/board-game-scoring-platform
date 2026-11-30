"use client";

import React, { useState, useEffect, useCallback } from "react";
import PageHeader from "@/components/ui/PageHeader";
import { matchService, Match } from "@/services/match.service";
import MatchFilters from "@/components/matches/MatchFilters";

import EmptyState from "@/components/ui/EmptyState";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { Swords, Plus, History, Edit2, Trash2, Calendar, Users, Trophy } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import MatchDetailsModal from "@/components/matches/MatchDetailsModal";
import Pagination from "@/components/ui/Pagination";
import TableSkeleton from "@/components/ui/TableSkeleton";

export default function MatchesPage() {
    const router = useRouter();
    const [matches, setMatches] = useState<Match[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [filters, setFilters] = useState({});

    // Pagination states
    const [currentPage, setCurrentPage] = useState(1);
    const [pagination, setPagination] = useState({
        totalPages: 1,
        totalResults: 0,
        limit: 10
    });

    // States for deletion
    const [isDeleting, setIsDeleting] = useState(false);
    const [matchToDelete, setMatchToDelete] = useState<string | null>(null);

    // States for viewing details
    const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);
    const [isViewModalOpen, setIsViewModalOpen] = useState(false);

    const fetchMatches = useCallback(async (currentFilters = {}, page = 1) => {
        setIsLoading(true);
        try {
            const response = await matchService.getAdminMatches({
                ...currentFilters,
                page: page,
                limit: pagination.limit
            });
            const { results, totalPages, totalResults } = response.data;
            setMatches(results || []);
            setPagination(prev => ({ ...prev, totalPages, totalResults }));
        } catch (error) {
            // Lỗi đã được api.client.ts xử lý hiển thị toast
        } finally {
            setIsLoading(false);
        }
    }, [pagination.limit]);

    useEffect(() => {
        fetchMatches(filters, currentPage);
    }, [fetchMatches, filters, currentPage]);

    const handleFilterChange = (newFilters: any) => {
        setFilters(newFilters);
        setCurrentPage(1); // Reset to page 1 when filters change
    };

    const handleDeleteClick = (id: string) => {
        setMatchToDelete(id);
    };

    const confirmDelete = async () => {
        if (!matchToDelete) return;

        setIsDeleting(true);
        try {
            await matchService.deleteMatch(matchToDelete);
            toast.success("Đã xóa trận đấu thành công");
            fetchMatches(filters, currentPage); // Refetch to update list and pagination
            setMatchToDelete(null);
        } catch (error) {
            // Lỗi đã được api.client.ts xử lý hiển thị toast
        } finally {
            setIsDeleting(false);
        }
    };

    const handleViewMatch = (match: Match) => {
        router.push(`/dashboard/matches/${match.match_id}`);
    };

    return (
        <div className="space-y-6 pb-20">
            <PageHeader
                title="Lịch sử trận đấu"
                description={`Quản lý và theo dõi ${pagination.totalResults} ván board game đã chơi.`}
            />

            <MatchFilters
                onFilterChange={handleFilterChange}
                onCreateClick={() => router.push("/dashboard/matches/create")}
            />

            <div className="mt-8">
                <AnimatePresence mode="popLayout">
                    {isLoading ? (
                        <TableSkeleton columns={5} rows={10} hasAvatar={true} />
                    ) : matches.length > 0 ? (
                        <>
                            <div className="bg-surface rounded-2xl border border-accent border-opacity-10 overflow-hidden shadow-sm">
                                <div className="overflow-x-auto no-scrollbar">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="bg-background/50">
                                                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary">
                                                    Board Game
                                                </th>
                                                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary">
                                                    Ngày chơi
                                                </th>
                                                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary">
                                                    Người chơi
                                                </th>
                                                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary">
                                                    Người thắng
                                                </th>
                                                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary">
                                                    Mô tả
                                                </th>
                                                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary text-right">
                                                    Thao tác
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-accent divide-opacity-10">
                                            {matches.map((match) => {
                                                const winners = match.players.filter((p) => p.is_winner);
                                                return (
                                                    <motion.tr
                                                        key={match.match_id}
                                                        initial={{ opacity: 0 }}
                                                        animate={{ opacity: 1 }}
                                                        onClick={() => handleViewMatch(match)}
                                                        className="hover:bg-accent/5 transition-colors group cursor-pointer"
                                                    >
                                                        <td className="px-6 py-4">
                                                            <div className="flex items-center gap-3">
                                                                {match.thumbnail_url && (
                                                                    <div className="relative w-10 h-10 rounded-lg overflow-hidden border border-accent border-opacity-10 flex-shrink-0">
                                                                        <Image
                                                                            src={match.thumbnail_url!}
                                                                            alt={match.board_game_name || ""}
                                                                            fill
                                                                            className="object-cover"
                                                                        />
                                                                    </div>
                                                                )}
                                                                <span className="font-bold text-text-primary group-hover:text-primary transition-colors">
                                                                    {match.board_game_name}
                                                                </span>
                                                            </div>
                                                        </td>
                                                        <td className="px-6 py-4 text-text-secondary text-sm">
                                                            {new Date(match.play_date).toLocaleString("vi-VN", {
                                                                day: '2-digit',
                                                                month: '2-digit',
                                                                year: 'numeric',
                                                                hour: '2-digit',
                                                                minute: '2-digit'
                                                            })}
                                                        </td>
                                                        <td className="px-6 py-4">
                                                            <div className="flex -space-x-2">
                                                                {match.players.slice(0, 4).map((p, i) => (
                                                                    <div
                                                                        key={i}
                                                                        className="w-7 h-7 rounded-full border-2 border-surface bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary overflow-hidden"
                                                                        title={p.name}
                                                                    >
                                                                        {p.avatar_url ? (
                                                                            <Image
                                                                                src={p.avatar_url}
                                                                                alt={p.name}
                                                                                width={28}
                                                                                height={28}
                                                                                className="object-cover"
                                                                            />
                                                                        ) : (
                                                                            p.name.charAt(0)
                                                                        )}
                                                                    </div>
                                                                ))}
                                                                {match.players.length > 4 && (
                                                                    <div className="w-7 h-7 rounded-full border-2 border-surface bg-accent/10 flex items-center justify-center text-[10px] font-bold text-text-secondary">
                                                                        +{match.players.length - 4}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td className="px-6 py-4">
                                                            <div className="flex flex-wrap gap-1">
                                                                {winners.map((w, i) => (
                                                                    <span
                                                                        key={i}
                                                                        className="inline-flex items-center gap-1 px-2 py-0.5 bg-yellow-500/10 text-yellow-600 text-[10px] font-bold rounded-full"
                                                                    >
                                                                        <Trophy size={10} />
                                                                        {w.name}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        </td>
                                                        <td className="px-6 py-4 text-text-secondary text-sm max-w-[200px] truncate">
                                                            {match.description || "—"}
                                                        </td>
                                                        <td className="px-6 py-4 text-right">
                                                            <div className="flex items-center justify-end gap-2">
                                                                <button
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        router.push(
                                                                            `/dashboard/matches/edit/${match.match_id}`,
                                                                        );
                                                                    }}
                                                                    className="p-2 text-text-secondary hover:text-primary hover:bg-primary/10 rounded-lg transition-all"
                                                                >
                                                                    <Edit2 size={18} />
                                                                </button>
                                                                <button
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        handleDeleteClick(match.match_id);
                                                                    }}
                                                                    className="p-2 text-text-secondary hover:text-error hover:bg-error/10 rounded-lg transition-all"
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
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                            <EmptyState
                                title="Không tìm thấy trận đấu"
                                description="Thử thay đổi bộ lọc hoặc bắt đầu một trận đấu mới ngay bây giờ."
                                icon={Swords}
                            />
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            <ConfirmDialog
                isOpen={!!matchToDelete}
                onCancel={() => setMatchToDelete(null)}
                onConfirm={confirmDelete}
                title="Xóa trận đấu?"
                message="Hành động này sẽ xóa vĩnh viễn kết quả trận đấu và cập nhật lại các chỉ số thống kê của người chơi liên quan. Bạn có chắc chắn muốn tiếp tục?"
                confirmText="Xóa trận đấu"
                type="danger"
            />

        </div>
    );
}

