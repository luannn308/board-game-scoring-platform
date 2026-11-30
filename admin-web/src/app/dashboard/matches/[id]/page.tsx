"use client";

import React, { useEffect, useState, useMemo } from "react";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import {
    ArrowLeft,
    Calendar,
    Users,
    Trophy,
    Star,
    Hash,
    Gamepad2,
    Quote,
    Images,
    Edit2,
    Trash2,
    Copy,
    Check,
    Mail,
    Shield,
} from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import TableSkeleton from "@/components/ui/TableSkeleton";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import ImagePreviewModal from "@/components/ui/ImagePreviewModal";
import { formatDateTime as formatDate } from "@/utils/format";
import { getAvatarSrc } from "@/utils/user";
import { normalizeMatchDetail } from "@/utils/match";
import { Match, MatchPlayer, matchService } from "@/services/match.service";
import { cn } from "@/lib/utils";
import { toast } from "sonner";



export default function MatchDetailPage() {
    const params = useParams<{ id: string }>();
    const router = useRouter();
    const matchId = params.id;

    const [match, setMatch] = useState<Match | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isAdmin, setIsAdmin] = useState(false);
    const [isCopied, setIsCopied] = useState(false);
    
    // States for image preview
    const [previewImageIndex, setPreviewImageIndex] = useState<number | null>(null);

    // States for deletion
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    useEffect(() => {
        // Kiểm tra phân quyền admin từ localStorage
        const storedUser = localStorage.getItem("user");
        if (storedUser) {
            try {
                const user = JSON.parse(storedUser);
                setIsAdmin(user?.role === "ADMIN");
            } catch (e) {
                console.error("Lỗi khi parse user info", e);
            }
        }
    }, []);

    useEffect(() => {
        const fetchMatchDetails = async () => {
            if (!matchId) return;
            try {
                setIsLoading(true);
                const response = await matchService.getMatchById(matchId);
                if (response.success) {
                    setMatch(normalizeMatchDetail(response));
                } else {
                    toast.error("Không thể lấy thông tin trận đấu");
                }
            } catch (error) {
                console.error(error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchMatchDetails();
    }, [matchId]);

    const handleCopyResult = () => {
        if (!match) return;

        let text = "";
        const sortedPlayers = [...match.players].sort((a, b) => (a.rank || 0) - (b.rank || 0));
        const playDateFormatted = new Date(match.play_date).toLocaleDateString("vi-VN");

        if (match.scoring_type === "WINNER_ONLY") {
            const winners = match.players.filter(p => p.is_winner).map(p => p.name).join(", ");
            const allPlayers = match.players.map(p => p.name).join(", ");
            text = `${match.board_game_name} - ${playDateFormatted}\nWinner: ${winners}\nPlayers: ${allPlayers}`;
        } else {
            const lines = sortedPlayers.map(
                (p) => `${p.rank}. ${p.name} - ${p.total_score || 0} điểm`
            );
            const winner = match.players.filter(p => p.is_winner).map(p => p.name).join(", ");
            text = `${match.board_game_name} - ${playDateFormatted}\n${lines.join("\n")}\nWinner: ${winner}`;
        }

        navigator.clipboard.writeText(text)
            .then(() => {
                setIsCopied(true);
                toast.success("Đã sao chép kết quả trận đấu!");
                setTimeout(() => setIsCopied(false), 2000);
            })
            .catch(() => {
                toast.error("Không thể sao chép kết quả");
            });
    };

    const handleDeleteMatch = async () => {
        if (!matchId) return;
        try {
            setIsDeleting(true);
            await matchService.deleteMatch(matchId);
            toast.success("Đã xóa trận đấu thành công");
            router.push("/dashboard/matches");
        } catch (error) {
            console.error(error);
        } finally {
            setIsDeleting(false);
            setIsDeleteDialogOpen(false);
        }
    };

    const getRankColor = (rank: number) => {
        switch (rank) {
            case 1: return "text-yellow-500 bg-yellow-500/10 border-yellow-500/20";
            case 2: return "text-slate-400 bg-slate-400/10 border-slate-400/20";
            case 3: return "text-amber-700 bg-amber-700/10 border-amber-700/20";
            default: return "text-text-secondary bg-accent/5 border-accent/10";
        }
    };

    const getRankIcon = (rank: number) => {
        switch (rank) {
            case 1: return <Trophy size={18} />;
            case 2: return <Star size={18} />;
            case 3: return <Hash size={18} />;
            default: return null;
        }
    };

    if (isLoading) {
        return (
            <div className="space-y-8 pb-20">
                <PageHeader title="Chi tiết trận đấu" description="Đang tải thông tin ván chơi..." />
                <TableSkeleton columns={4} rows={6} hasAvatar />
            </div>
        );
    }

    if (!match) {
        return (
            <div className="space-y-8 pb-20">
                <button
                    onClick={() => router.push("/dashboard/matches")}
                    className="inline-flex items-center gap-2 text-sm font-bold text-primary hover:underline"
                >
                    <ArrowLeft size={16} />
                    Quay lại danh sách
                </button>
                <EmptyState 
                    icon={Gamepad2} 
                    title="Không tìm thấy trận đấu" 
                    description="Trận đấu này không tồn tại hoặc đã bị xóa khỏi hệ thống." 
                />
            </div>
        );
    }

    const sortedPlayers = [...match.players].sort((a, b) => (a.rank || 0) - (b.rank || 0));
    const previewThumbnails = match.image_attachments || [];

    return (
        <div className="space-y-8 pb-20">
            {/* Navigation and Action Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <button
                    onClick={() => router.push("/dashboard/matches")}
                    className="inline-flex items-center gap-2 text-sm font-bold text-text-secondary hover:text-primary transition-colors"
                >
                    <ArrowLeft size={16} />
                    Quay lại danh sách
                </button>

                <div className="flex items-center gap-2 flex-wrap">
                    {/* Copy Result Button */}
                    <button
                        onClick={handleCopyResult}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-surface hover:bg-accent/10 border border-accent border-opacity-10 text-text-primary text-sm font-bold rounded-xl transition-all"
                    >
                        {isCopied ? <Check size={16} className="text-success" /> : <Copy size={16} />}
                        {isCopied ? "Đã chép" : "Sao chép kết quả"}
                    </button>

                    {/* Admin Actions */}
                    {isAdmin && (
                        <>
                            <button
                                onClick={() => router.push(`/dashboard/matches/${match.match_id}/preview-email`)}
                                className="inline-flex items-center gap-2 px-4 py-2 bg-surface hover:bg-accent/10 border border-accent border-opacity-10 text-text-primary text-sm font-bold rounded-xl transition-all"
                            >
                                <Mail size={16} />
                                Xem trước Email
                            </button>
                            <button
                                onClick={() => router.push(`/dashboard/matches/edit/${match.match_id}`)}
                                className="inline-flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary/95 text-white text-sm font-bold rounded-xl transition-all shadow-md shadow-primary/15"
                            >
                                <Edit2 size={16} />
                                Chỉnh sửa
                            </button>
                            <button
                                onClick={() => setIsDeleteDialogOpen(true)}
                                className="inline-flex items-center gap-2 px-4 py-2 bg-error/10 hover:bg-error/20 text-error border border-error/20 text-sm font-bold rounded-xl transition-all"
                            >
                                <Trash2 size={16} />
                                Xóa trận đấu
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* Banner/Hero Area */}
            <div className="relative rounded-3xl overflow-hidden border border-accent border-opacity-10 shadow-lg bg-surface">
                {/* Background Blur */}
                {match.thumbnail_url && (
                    <div className="absolute inset-0 z-0">
                        <Image
                            src={match.thumbnail_url}
                            alt="Background blur"
                            fill
                            className="object-cover blur-2xl opacity-20 scale-110"
                        />
                        <div className="absolute inset-0 bg-gradient-to-r from-surface via-surface/90 to-surface/40" />
                    </div>
                )}

                <div className="relative z-10 p-6 sm:p-8 flex flex-col md:flex-row items-center md:items-start gap-6">
                    {/* Thumbnail */}
                    <div className="relative w-28 h-28 sm:w-36 sm:h-36 rounded-2xl overflow-hidden border border-accent border-opacity-10 bg-accent/5 shrink-0 shadow-md">
                        {match.thumbnail_url ? (
                            <Image
                                src={match.thumbnail_url}
                                alt={match.board_game_name || "Game"}
                                fill
                                className="object-cover"
                            />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center text-primary/40">
                                <Gamepad2 size={48} />
                            </div>
                        )}
                    </div>

                    {/* Meta Info */}
                    <div className="flex-1 text-center md:text-left">
                        <span className="inline-flex px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold uppercase tracking-wider mb-3">
                            {match.scoring_type?.replace(/_/g, " ") || "SCORE BASED"}
                        </span>
                        <h1 className="text-3xl sm:text-4xl font-black text-text-primary mb-3">
                            {match.board_game_name || "Board Game không xác định"}
                        </h1>
                        <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-6 gap-y-2 text-sm font-bold text-text-secondary uppercase tracking-wider">
                            <div className="flex items-center gap-2">
                                <Calendar size={16} className="text-primary" />
                                {formatDate(match.play_date)}
                            </div>
                            <div className="flex items-center gap-2">
                                <Users size={16} className="text-primary" />
                                {match.player_count} Người chơi
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Description / Quotes */}
            {match.description && (
                <div className="p-5 bg-primary/5 border-l-4 border-primary rounded-r-2xl italic text-text-secondary flex gap-4 shadow-sm">
                    <Quote size={24} className="shrink-0 text-primary opacity-30 mt-1" />
                    <p className="leading-relaxed text-base">&quot;{match.description}&quot;</p>
                </div>
            )}

            {/* Memories Images Section */}
            {previewThumbnails.length > 0 && (
                <section className="space-y-4">
                    <h3 className="text-sm font-black uppercase tracking-[0.2em] text-text-secondary flex items-center gap-2">
                        <Images size={16} className="text-primary" />
                        Ảnh Kỷ Niệm ({previewThumbnails.length})
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                        {previewThumbnails.map((image, index) => (
                            <button
                                type="button"
                                key={image.fileId}
                                onClick={() => setPreviewImageIndex(index)}
                                className="relative aspect-square rounded-2xl overflow-hidden border border-accent border-opacity-10 bg-surface group hover:shadow-md transition-all duration-300"
                            >
                                <Image
                                    src={image.url}
                                    alt={image.fileName}
                                    fill
                                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                                />
                                <div className="absolute inset-0 bg-black/10 group-hover:bg-transparent transition-colors" />
                            </button>
                        ))}
                    </div>
                </section>
            )}

            {/* Leaderboard Table */}
            <section className="space-y-4">
                <h3 className="text-sm font-black uppercase tracking-[0.2em] text-text-secondary flex items-center gap-2">
                    <span className="w-8 h-[1px] bg-accent/20" />
                    Bảng Xếp Hạng Kết Quả
                </h3>

                <div className="grid gap-4">
                    {sortedPlayers.map((player, index) => (
                        <div
                            key={player.user_id}
                            className={cn(
                                "flex items-center gap-4 p-4 rounded-2xl border transition-all duration-200",
                                player.is_winner 
                                    ? "bg-yellow-500/5 border-yellow-500/20 shadow-sm shadow-yellow-500/5 ring-1 ring-yellow-500/10" 
                                    : "bg-surface border-accent border-opacity-5 hover:border-accent/20"
                            )}
                        >
                            {/* Rank Badge */}
                            <div className={cn(
                                "w-10 h-10 shrink-0 flex items-center justify-center rounded-xl font-black text-lg border",
                                getRankColor(player.rank || 0)
                            )}>
                                {getRankIcon(player.rank || 0) || player.rank}
                            </div>

                            {/* Player Avatar */}
                            <div className="relative w-12 h-12 shrink-0 rounded-xl overflow-hidden border-2 border-surface bg-accent/10">
                                {player.avatar_url ? (
                                    <Image 
                                        src={player.avatar_url} 
                                        alt={player.name} 
                                        fill 
                                        className="object-cover" 
                                    />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center font-bold text-primary">
                                        {player.name.charAt(0)}
                                    </div>
                                )}
                            </div>

                            {/* Player Info */}
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span 
                                        onClick={() => router.push(`/dashboard/players/${player.user_id}`)}
                                        className="font-black text-text-primary text-lg truncate hover:text-primary transition-colors cursor-pointer"
                                    >
                                        {player.name}
                                    </span>
                                    {player.faction_id && (() => {
                                        const faction = match.factions?.find(f => f.id === player.faction_id);
                                        return (
                                            <span
                                                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-bold bg-primary/10 text-primary"
                                                style={faction?.color ? {
                                                    backgroundColor: `${faction.color}15`,
                                                    color: faction.color,
                                                    borderColor: `${faction.color}30`,
                                                } : undefined}
                                            >
                                                {faction?.color && (
                                                    <span
                                                        className="w-2 h-2 rounded-full shrink-0"
                                                        style={{ backgroundColor: faction.color }}
                                                    />
                                                )}
                                                <Shield size={11} />
                                                {faction?.name || player.faction_id}
                                            </span>
                                        );
                                    })()}
                                </div>
                                {player.is_winner && (
                                    <div className="text-[10px] font-black uppercase tracking-widest text-yellow-600 flex items-center gap-1 mt-0.5">
                                        Người chiến thắng!
                                    </div>
                                )}
                            </div>

                            {/* Score Display (not shown for WINNER_ONLY type) */}
                            {match.scoring_type !== "WINNER_ONLY" && (
                                <div className="text-right shrink-0">
                                    <div className="text-xs font-bold text-text-secondary uppercase tracking-wider mb-0.5">Điểm số</div>
                                    <div className={cn(
                                        "text-2xl font-black",
                                        player.is_winner ? "text-yellow-600" : "text-text-primary"
                                    )}>
                                        {player.total_score}
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </section>

            {/* Confirm Delete Dialog */}
            <ConfirmDialog
                isOpen={isDeleteDialogOpen}
                onCancel={() => setIsDeleteDialogOpen(false)}
                onConfirm={handleDeleteMatch}
                title="Xóa trận đấu?"
                message="Hành động này sẽ xóa vĩnh viễn kết quả trận đấu và cập nhật lại các chỉ số thống kê của những người chơi liên quan. Bạn có chắc chắn muốn tiếp tục?"
                confirmText={isDeleting ? "Đang xóa..." : "Xóa trận đấu"}
                type="danger"
            />

            {/* Image Preview Modal */}
            {previewImageIndex !== null && match.image_attachments && (
                <ImagePreviewModal
                    images={match.image_attachments}
                    initialIndex={previewImageIndex}
                    onClose={() => setPreviewImageIndex(null)}
                />
            )}
        </div>
    );
}
