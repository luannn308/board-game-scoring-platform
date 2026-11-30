/* eslint-disable react-hooks/exhaustive-deps */
"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Plus, Gamepad2, Filter, Edit2, Trash2, Users, Clock, Sparkles, Building2, CheckCircle2 } from "lucide-react";
import { boardGameService, BoardGame } from "@/services/board-game.service";
import { categoryService, Category } from "@/services/category.service";
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import SearchInput from "@/components/ui/SearchInput";
import Pagination from "@/components/ui/Pagination";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import TableSkeleton from "@/components/ui/TableSkeleton";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import Image from "next/image";
import GameFilters from "@/components/games/GameFilters";
import ApproveGameModal from "@/components/games/ApproveGameModal";
import { toast } from "sonner";

export default function GamesPage() {
    const [games, setGames] = useState<BoardGame[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedCategory, setSelectedCategory] = useState<string>("all");
    const [playerCount, setPlayerCount] = useState<number | "">("");
    const [playTime, setPlayTime] = useState<number | "">("");
    const [showFilters, setShowFilters] = useState(false);
    const [sortBy, setSortBy] = useState<"name" | "recent">("name");
    const router = useRouter();

    // Tab state: "approved" (Thư viện tổng) | "pending" (Chờ duyệt)
    const [activeTab, setActiveTab] = useState<"approved" | "pending">("approved");
    const [pendingCount, setPendingCount] = useState(0);

    // States for approval workflow
    const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
    const [reviewingGame, setReviewingGame] = useState<BoardGame | null>(null);

    // Pagination states
    const [currentPage, setCurrentPage] = useState(1);
    const [pagination, setPagination] = useState({
        totalPages: 1,
        totalResults: 0,
        limit: 10,
    });

    // States for deletion
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);
    const [deletingGame, setDeletingGame] = useState<BoardGame | null>(null);

    useEffect(() => {
        fetchCategories();
        fetchPendingCount();
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchGames();
        }, 300); // Debounce search

        return () => clearTimeout(timer);
    }, [searchQuery, selectedCategory, playerCount, playTime, sortBy, currentPage, activeTab]);

    const fetchCategories = async () => {
        try {
            const data = await categoryService.getAll();
            setCategories(data);
        } catch (err) {
            console.error("Failed to fetch categories", err);
        }
    };

    const fetchPendingCount = async () => {
        try {
            const res = await boardGameService.getAdminBoardGames({
                approvalStatus: "PENDING",
                limit: 1,
            });
            setPendingCount(res.data?.totalResults || 0);
        } catch (err) {
            console.error("Failed to fetch pending count", err);
        }
    };

    const fetchGames = async () => {
        try {
            setIsLoading(true);
            const res = await boardGameService.getAdminBoardGames({
                page: currentPage,
                limit: pagination.limit,
                search: searchQuery,
                categoryIds: selectedCategory === "all" ? undefined : selectedCategory,
                playerCount: playerCount || undefined,
                playTime: playTime || undefined,
                sortBy: sortBy,
                approvalStatus: activeTab === "pending" ? "PENDING" : "APPROVED",
            });
            const { results, totalPages, totalResults } = res.data;
            setGames(results || []);
            setPagination((prev) => ({ ...prev, totalPages, totalResults }));
        } catch (err) {
            console.error("Failed to fetch games", err);
        } finally {
            setIsLoading(false);
        }
    };

    const handleOpenReview = (game: BoardGame, e: React.MouseEvent) => {
        e.stopPropagation();
        setReviewingGame(game);
        setIsApproveModalOpen(true);
    };

    const handleApproveConfirm = async (gameId: string, updateData: Partial<BoardGame>) => {
        try {
            await boardGameService.approveBoardGame(gameId, updateData);
            toast.success("Phê duyệt Board Game vào Thư viện tổng thành công! 🎉");
            fetchGames();
            fetchPendingCount();
        } catch (err: any) {
            toast.error(err?.response?.data?.message || "Lỗi khi phê duyệt game");
        }
    };

    const handleRejectConfirm = async (gameId: string, reason: string) => {
        try {
            await boardGameService.rejectBoardGame(gameId, reason);
            toast.success("Đã từ chối Board Game kèm lý do thành công.");
            fetchGames();
            fetchPendingCount();
        } catch (err: any) {
            toast.error(err?.response?.data?.message || "Lỗi khi từ chối game");
        }
    };

    const handleDeleteClick = (game: BoardGame) => {
        setDeletingGame(game);
        setIsConfirmOpen(true);
    };

    const handleConfirmDelete = async () => {
        if (!deletingGame) return;
        try {
            await boardGameService.deleteBoardGame(deletingGame._id);
            fetchGames();
        } catch (err) {
            console.error("Failed to delete game", err);
        } finally {
            setIsConfirmOpen(false);
            setDeletingGame(null);
        }
    };

    const containerVariants = {
        hidden: { opacity: 0 },
        show: {
            opacity: 1,
            transition: {
                staggerChildren: 0.1,
            },
        },
    };

    const itemVariants = {
        hidden: { opacity: 0, y: 20 },
        show: { opacity: 1, y: 0 },
    };

    return (
        <div className="space-y-8 pb-20">
            <PageHeader
                title="Quản trị Board Games"
                description={`Quản lý ${pagination.totalResults} tựa game trong hệ thống.`}
            />

            {/* Tab Switcher: Thư viện tổng vs Chờ phê duyệt */}
            <div className="flex items-center gap-3 border-b border-border pb-3">
                <button
                    onClick={() => {
                        setActiveTab("approved");
                        setCurrentPage(1);
                    }}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${
                        activeTab === "approved"
                            ? "bg-primary text-white shadow-md shadow-primary/20"
                            : "text-text-secondary hover:text-text-primary hover:bg-black/5 dark:hover:bg-white/5"
                    }`}
                >
                    <Gamepad2 size={18} />
                    <span>Thư viện tổng</span>
                </button>
                <button
                    onClick={() => {
                        setActiveTab("pending");
                        setCurrentPage(1);
                    }}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all relative ${
                        activeTab === "pending"
                            ? "bg-amber-500 text-white shadow-md shadow-amber-500/20"
                            : "text-text-secondary hover:text-text-primary hover:bg-black/5 dark:hover:bg-white/5"
                    }`}
                >
                    <Clock size={18} />
                    <span>Chờ phê duyệt</span>
                    {pendingCount > 0 && (
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
                            activeTab === "pending" ? "bg-white text-amber-600" : "bg-amber-500 text-white"
                        }`}>
                            {pendingCount}
                        </span>
                    )}
                </button>
            </div>

            <div className="flex flex-col md:flex-row items-center gap-4">
                <div className="flex-1 w-full flex items-center gap-2">
                    <SearchInput
                        value={searchQuery}
                        onChange={(val) => {
                            setSearchQuery(val);
                            setCurrentPage(1); // Reset page on search
                        }}
                        placeholder={activeTab === "pending" ? "Tìm kiếm game chờ duyệt..." : "Tìm kiếm tên game..."}
                    />
                    <button
                        onClick={() => setShowFilters(!showFilters)}
                        className={`p-3 rounded-xl border transition-all ${
                            showFilters || selectedCategory !== "all" || playerCount || playTime
                                ? "bg-primary/10 border-primary text-primary"
                                : "bg-surface border-accent border-opacity-10 text-text-secondary hover:border-primary/50"
                        }`}
                        title="Bộ lọc nâng cao"
                    >
                        <Filter size={20} />
                    </button>
                </div>
                <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => router.push("/dashboard/games/create")}
                    className="shrink-0 flex items-center justify-center gap-2 px-6 h-[58px] bg-primary text-white rounded-2xl font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all"
                >
                    <Plus size={20} />
                    <span className="hidden md:inline whitespace-nowrap">Thêm Game mới</span>
                </motion.button>
            </div>

            <GameFilters
                categories={categories}
                selectedCategory={selectedCategory}
                setSelectedCategory={(val) => {
                    setSelectedCategory(val);
                    setCurrentPage(1);
                }}
                playerCount={playerCount}
                setPlayerCount={(val) => {
                    setPlayerCount(val);
                    setCurrentPage(1);
                }}
                playTime={playTime}
                setPlayTime={(val) => {
                    setPlayTime(val);
                    setCurrentPage(1);
                }}
                sortBy={sortBy}
                setSortBy={(val: "name" | "recent") => {
                    setSortBy(val);
                    setCurrentPage(1);
                }}
                showFilters={showFilters}
            />

            <AnimatePresence mode="popLayout">
                {isLoading ? (
                    <TableSkeleton columns={5} rows={10} hasAvatar={true} />
                ) : games.length > 0 ? (
                    <>
                        <div className="bg-surface rounded-2xl border border-accent border-opacity-10 overflow-hidden shadow-sm">
                            <div className="overflow-x-auto no-scrollbar">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="bg-background/50">
                                            <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary">
                                                Board Game
                                            </th>
                                            {activeTab === "pending" ? (
                                                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary">
                                                    CLB Đề xuất
                                                </th>
                                            ) : (
                                                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary">
                                                    Thể loại
                                                </th>
                                            )}
                                            <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary text-center">
                                                Số người
                                            </th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary text-center">
                                                Thời gian
                                            </th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary text-center">
                                                {activeTab === "pending" ? "Kiểu tính điểm" : "Tổng lượt chơi"}
                                            </th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary text-right">
                                                Thao tác
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-accent divide-opacity-10">
                                        {games.map((game) => {
                                            const categories = (game as any).category_ids || [];
                                            const groupName = game.created_by_group?.name || "CLB tự tạo";

                                            return (
                                                <motion.tr
                                                    key={game._id}
                                                    variants={itemVariants}
                                                    initial="hidden"
                                                    animate="show"
                                                    exit={{ opacity: 0, x: -20 }}
                                                    onClick={() => {
                                                        if (activeTab === "pending") {
                                                            setReviewingGame(game);
                                                            setIsApproveModalOpen(true);
                                                        } else {
                                                            router.push(`/dashboard/games/${game._id}`);
                                                        }
                                                    }}
                                                    className="hover:bg-accent/5 transition-colors group cursor-pointer"
                                                >
                                                    <td className="px-6 py-4">
                                                        <div className="flex items-center gap-3">
                                                            <div className="relative w-12 h-12 rounded-lg overflow-hidden border border-accent border-opacity-10 flex-shrink-0">
                                                                <Image
                                                                    src={
                                                                        game.thumbnail_url ||
                                                                        "https://images.unsplash.com/photo-1606167668584-78701c57f13d?w=200&q=80"
                                                                    }
                                                                    alt={game.name}
                                                                    fill
                                                                    className="object-cover"
                                                                />
                                                            </div>
                                                            <div className="min-w-0">
                                                                <p className="font-bold text-text-primary group-hover:text-primary transition-colors truncate">
                                                                    {game.name}
                                                                </p>
                                                                <p className="text-text-secondary text-[10px] uppercase tracking-wider">
                                                                    {game.scoring_type}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </td>

                                                    {activeTab === "pending" ? (
                                                        <td className="px-6 py-4">
                                                            <div className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
                                                                <Building2 size={14} className="text-amber-500" />
                                                                <span>{groupName}</span>
                                                            </div>
                                                        </td>
                                                    ) : (
                                                        <td className="px-6 py-4">
                                                            <div className="flex flex-wrap gap-1">
                                                                {categories.length > 0 ? (
                                                                    categories.map((cat: any, idx: number) => (
                                                                        <span
                                                                            key={cat._id || idx}
                                                                            className="inline-flex px-2 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-bold uppercase tracking-wider whitespace-nowrap"
                                                                        >
                                                                            {cat.name}
                                                                        </span>
                                                                    ))
                                                                ) : (
                                                                    <span className="text-text-secondary text-xs">—</span>
                                                                )}
                                                            </div>
                                                        </td>
                                                    )}

                                                    <td className="px-6 py-4 text-center">
                                                        <div className="flex items-center justify-center gap-1 text-sm font-bold text-text-primary">
                                                            <Users size={14} className="text-primary/60" />
                                                            <span>
                                                                {game.min_players}-{game.max_players}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 text-center">
                                                        <div className="flex items-center justify-center gap-1 text-sm font-bold text-text-primary">
                                                            <Clock size={14} className="text-primary/60" />
                                                            <span>
                                                                {game.min_play_time} - {game.max_play_time} phút
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 text-center">
                                                        {activeTab === "pending" ? (
                                                            <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-500 text-xs font-bold uppercase">
                                                                {game.scoring_type}
                                                            </span>
                                                        ) : (
                                                            <span className="text-sm font-bold text-text-primary">
                                                                {game.stats?.total_played || 0}
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-6 py-4 text-right">
                                                        {activeTab === "pending" ? (
                                                            <button
                                                                onClick={(e) => handleOpenReview(game, e)}
                                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 hover:bg-primary text-primary hover:text-white rounded-xl text-xs font-bold transition-all shadow-sm"
                                                            >
                                                                <Sparkles size={14} />
                                                                <span>Duyệt game</span>
                                                            </button>
                                                        ) : (
                                                            <div className="flex items-center justify-end gap-2">
                                                                <button
                                                                    onClick={(event) => {
                                                                        event.stopPropagation();
                                                                        router.push(`/dashboard/games/edit/${game._id}`);
                                                                    }}
                                                                    className="p-2 text-text-secondary hover:text-primary hover:bg-primary/10 rounded-lg transition-all"
                                                                    title="Chỉnh sửa"
                                                                >
                                                                    <Edit2 size={18} />
                                                                </button>
                                                                <button
                                                                    onClick={(event) => {
                                                                        event.stopPropagation();
                                                                        handleDeleteClick(game);
                                                                    }}
                                                                    className="p-2 text-text-secondary hover:text-error hover:bg-error/10 rounded-lg transition-all"
                                                                    title="Xóa"
                                                                >
                                                                    <Trash2 size={18} />
                                                                </button>
                                                            </div>
                                                        )}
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
                            icon={activeTab === "pending" ? CheckCircle2 : Gamepad2}
                            title={activeTab === "pending" ? "Không có game nào chờ duyệt" : "Không tìm thấy game nào"}
                            description={
                                activeTab === "pending"
                                    ? "Tất cả các đề xuất từ các câu lạc bộ đã được xử lý hoàn tất!"
                                    : "Hãy thử thay đổi từ khóa tìm kiếm hoặc thêm game mới."
                            }
                        />
                    </motion.div>
                )}
            </AnimatePresence>

            <ConfirmDialog
                isOpen={isConfirmOpen}
                title="Xóa Board Game?"
                message={`Bạn có chắc chắn muốn xóa "${deletingGame?.name}"? Hành động này sẽ xóa vĩnh viễn game và có thể ảnh hưởng đến lịch sử trận đấu.`}
                onConfirm={handleConfirmDelete}
                onCancel={() => setIsConfirmOpen(false)}
                confirmText="Xóa vĩnh viễn"
                type="danger"
            />

            <ApproveGameModal
                isOpen={isApproveModalOpen}
                onClose={() => {
                    setIsApproveModalOpen(false);
                    setReviewingGame(null);
                }}
                game={reviewingGame}
                categories={categories}
                onApprove={handleApproveConfirm}
                onReject={handleRejectConfirm}
            />
        </div>
    );
}
