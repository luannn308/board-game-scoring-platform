"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Calendar, Users, Trophy, Star, Hash, Gamepad2, Quote, Images, Shield } from "lucide-react";
import { Match } from "@/services/match.service";
import Image from "next/image";
import { cn } from "@/lib/utils";
import ImagePreviewModal from "@/components/ui/ImagePreviewModal";

interface MatchDetailsModalProps {
    match: Match | null;
    isOpen: boolean;
    onClose: () => void;
}

const MatchDetailsModal: React.FC<MatchDetailsModalProps> = ({ match, isOpen, onClose }) => {
    const [previewImageIndex, setPreviewImageIndex] = React.useState<number | null>(null);

    if (!match) return null;

    const sortedPlayers = [...match.players].sort((a, b) => (a.rank || 0) - (b.rank || 0));
    const previewThumbnails = match.image_attachments?.slice(0, 3) || [];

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

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="absolute inset-0 bg-background/80"
                    />

                    {/* Modal Content */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        className="relative w-full max-w-2xl bg-surface border border-accent border-opacity-10 rounded-[32px] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
                    >
                        {/* Header Image / Hero Area */}
                        <div className="relative h-48 sm:h-64 shrink-0 overflow-hidden">
                            {match.thumbnail_url ? (
                                <>
                                    <Image
                                        src={match.thumbnail_url}
                                        alt={match.board_game_name || "Game"}
                                        fill
                                        className="object-cover"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/40 to-transparent" />
                                </>
                            ) : (
                                <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center text-primary">
                                    <Gamepad2 size={80} className="opacity-20" />
                                </div>
                            )}

                            {/* Close Button */}
                            <button
                                onClick={onClose}
                                className="absolute top-6 right-6 p-2 bg-surface/50 backdrop-blur-md rounded-full text-text-primary hover:bg-surface transition-all border border-white/10 z-20"
                            >
                                <X size={20} />
                            </button>

                            {/* Title Overlay */}
                            <div className="absolute bottom-0 left-0 right-0 p-8">
                                <motion.div
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.2 }}
                                >
                                    <h2 className="text-3xl sm:text-4xl font-black text-text-primary mb-2">
                                        {match.board_game_name}
                                    </h2>
                                    <div className="flex flex-wrap items-center gap-4 text-sm font-bold text-text-secondary uppercase tracking-widest">
                                        <div className="flex items-center gap-1.5">
                                            <Calendar size={16} className="text-primary" />
                                            {new Date(match.play_date).toLocaleString("vi-VN", {
                                                day: "2-digit",
                                                month: "2-digit",
                                                year: "numeric",
                                                hour: "2-digit",
                                                minute: "2-digit"
                                            })}
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <Users size={16} className="text-primary" />
                                            {match.player_count} Người chơi
                                        </div>
                                    </div>
                                </motion.div>
                            </div>
                        </div>

                        {/* Scrollable Body */}
                        <div className="flex-1 overflow-y-auto p-8 pt-2">
                            {match.description && (
                                <div className="mb-8 p-4 bg-primary/5 border-l-4 border-primary rounded-r-2xl italic text-text-secondary flex gap-3">
                                    <Quote size={20} className="shrink-0 text-primary opacity-50 mt-1" />
                                    <p className="leading-relaxed">&quot;{match.description}&quot;</p>
                                </div>
                            )}

                            {match.image_attachments && match.image_attachments.length > 0 && (
                                <div className="mb-8">
                                    <h3 className="text-xs font-black uppercase tracking-[0.2em] text-text-secondary mb-4 flex items-center gap-2">
                                        <Images size={14} className="text-primary" />
                                        Ảnh Kỷ Niệm
                                    </h3>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                        {previewThumbnails.map((image, index) => (
                                            <button
                                                type="button"
                                                key={image.fileId}
                                                onClick={() => setPreviewImageIndex(index)}
                                                className="relative aspect-square rounded-2xl overflow-hidden border border-accent/10 bg-background group"
                                            >
                                                <Image
                                                    src={image.url}
                                                    alt={image.fileName}
                                                    fill
                                                    className="object-cover transition-transform duration-200 group-hover:scale-105"
                                                />
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <h3 className="text-xs font-black uppercase tracking-[0.2em] text-text-secondary mb-6 flex items-center gap-2">
                                <span className="w-8 h-[1px] bg-accent/20" />
                                Bảng Xếp Hạng Kết Quả
                            </h3>

                            <div className="space-y-3">
                                {sortedPlayers.map((player, index) => (
                                    <motion.div
                                        key={player.user_id}
                                        initial={{ opacity: 0, x: -10 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ delay: 0.3 + index * 0.05 }}
                                        className={cn(
                                            "flex items-center gap-4 p-4 rounded-2xl border transition-all",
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
                                                <Image src={player.avatar_url} alt={player.name} fill className="object-cover" />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center font-bold text-primary">
                                                    {player.name.charAt(0)}
                                                </div>
                                            )}
                                        </div>

                                        {/* Player Info */}
                                        <div className="flex-1 min-w-0">
                                            <div className="font-black text-text-primary text-lg truncate flex items-center gap-2">
                                                <span>{player.name}</span>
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
                                                <div className="text-[10px] font-black uppercase tracking-widest text-yellow-600 flex items-center gap-1">
                                                    Winner Winner Chicken Dinner!
                                                </div>
                                            )}
                                        </div>

                                        {/* Score */}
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
                                    </motion.div>
                                ))}
                            </div>
                        </div>

                        {/* Footer Actions (Optional) */}
                        <div className="p-8 pt-0 flex justify-end gap-3 mt-auto">
                            <button
                                onClick={onClose}
                                className="px-6 py-3 bg-accent/10 text-text-primary font-bold rounded-2xl hover:bg-accent/20 transition-all"
                            >
                                Đóng
                            </button>
                        </div>
                    </motion.div>

                    {previewImageIndex !== null && match.image_attachments && (
                        <ImagePreviewModal
                            images={match.image_attachments}
                            initialIndex={previewImageIndex}
                            onClose={() => setPreviewImageIndex(null)}
                        />
                    )}
                </div>
            )}
        </AnimatePresence>
    );
};

export default MatchDetailsModal;
