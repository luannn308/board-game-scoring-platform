"use client";

import React from "react";
import { motion } from "framer-motion";
import { User as UserIcon, Trophy, Gamepad2, Target, Edit2, Trash2, ChevronRight } from "lucide-react";
import Image from "next/image";
import { User } from "@/services/user.service";

interface PlayerCardProps {
    player: User;
    viewType: "grid" | "list";
    onClick: (player: User) => void;
    onEdit: (player: User) => void;
    onDelete: (player: User) => void;
    variants?: any;
}

const PlayerCard: React.FC<PlayerCardProps> = ({ player, viewType, onClick, onEdit, onDelete, variants }) => {
    const winRate = player.stats?.total_games_played
        ? Math.round((player.stats.total_wins / player.stats.total_games_played) * 100)
        : 0;

    const avatarSrc = player.avatar_url
        ? player.avatar_url.includes("http")
            ? player.avatar_url
            : `https://lh3.googleusercontent.com/d/${player.avatar_url}`
        : null;

    return (
        <motion.div
            variants={variants}
            onClick={() => onClick(player)}
            className={`bg-surface border border-accent border-opacity-10 overflow-hidden hover:shadow-xl hover:shadow-primary/5 transition-all group relative cursor-pointer ${
                viewType === "grid" ? "rounded-3xl" : "rounded-2xl"
            }`}
        >
            {/* Actions overlay for grid */}
            {viewType === "grid" && (
                <div className="absolute top-4 right-4 flex gap-2 z-10">
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            onEdit(player);
                        }}
                        className="p-2 bg-white/10 backdrop-blur-md rounded-lg text-text-primary hover:bg-primary hover:text-white transition-all shadow-sm"
                    >
                        <Edit2 size={16} />
                    </button>
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            onDelete(player);
                        }}
                        className="p-2 bg-white/10 backdrop-blur-md rounded-lg text-text-primary hover:bg-error hover:text-white transition-all shadow-sm"
                    >
                        <Trash2 size={16} />
                    </button>
                </div>
            )}

            {viewType === "grid" ? (
                <div className="p-6">
                    <div className="flex items-center gap-4 mb-6">
                        <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center overflow-hidden flex-shrink-0">
                            {avatarSrc ? (
                                <div className="relative w-full h-full">
                                    <Image src={avatarSrc} alt={player.name} fill className="object-cover" />
                                </div>
                            ) : (
                                <UserIcon className="text-primary w-8 h-8" />
                            )}
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-text-primary font-bold text-lg truncate group-hover:text-primary transition-colors">
                                {player.name}
                            </h3>
                            <p className="text-text-secondary text-xs truncate">
                                {player.email || "Chưa cập nhật email"}
                            </p>
                            <div className="mt-1 inline-flex px-2 py-0.5 bg-accent/10 rounded text-[10px] font-bold text-text-secondary uppercase tracking-wider">
                                {player.role}
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                        <div className="p-3 bg-accent/5 rounded-2xl text-center">
                            <p className="text-[10px] font-bold text-text-secondary uppercase mb-1">Số trận</p>
                            <div className="flex items-center justify-center gap-1 text-primary font-bold">
                                <Gamepad2 size={14} />
                                <span>{player.stats?.total_games_played || 0}</span>
                            </div>
                        </div>
                        <div className="p-3 bg-accent/5 rounded-2xl text-center">
                            <p className="text-[10px] font-bold text-text-secondary uppercase mb-1">Thắng</p>
                            <div className="flex items-center justify-center gap-1 text-success font-bold">
                                <Trophy size={14} className="text-amber-500" />
                                <span>{player.stats?.total_wins || 0}</span>
                            </div>
                        </div>
                        <div className="p-3 bg-accent/5 rounded-2xl text-center">
                            <p className="text-[10px] font-bold text-text-secondary uppercase mb-1">Tỉ lệ</p>
                            <div className="flex items-center justify-center gap-1 text-text-primary font-bold">
                                <Target size={14} className="text-primary" />
                                <span>{winRate}%</span>
                            </div>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="flex items-center gap-4 p-3 sm:p-4">
                    <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center overflow-hidden flex-shrink-0">
                        {avatarSrc ? (
                            <div className="relative w-full h-full">
                                <Image src={avatarSrc} alt={player.name} fill className="object-cover" />
                            </div>
                        ) : (
                            <UserIcon className="text-primary w-6 h-6" />
                        )}
                    </div>

                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                            <h3 className="text-text-primary font-bold text-base sm:text-lg truncate group-hover:text-primary transition-colors">
                                {player.name}
                            </h3>
                            <span className="px-1.5 py-0.5 bg-accent/10 rounded text-[9px] font-bold text-text-secondary uppercase tracking-wider">
                                {player.role}
                            </span>
                        </div>
                        <p className="text-text-secondary text-xs truncate">{player.email || "Chưa cập nhật email"}</p>
                    </div>

                    {/* Stats for desktop */}
                    <div className="hidden lg:flex items-center gap-4 px-6 border-l border-accent border-opacity-10">
                        <div className="text-center min-w-[60px]">
                            <p className="text-[10px] font-bold text-text-secondary uppercase mb-0.5">Số trận</p>
                            <p className="text-sm font-bold text-primary">{player.stats?.total_games_played || 0}</p>
                        </div>
                        <div className="text-center min-w-[60px]">
                            <p className="text-[10px] font-bold text-text-secondary uppercase mb-0.5">Thắng</p>
                            <p className="text-sm font-bold text-success">{player.stats?.total_wins || 0}</p>
                        </div>
                        <div className="text-center min-w-[60px]">
                            <p className="text-[10px] font-bold text-text-secondary uppercase mb-0.5">Tỉ lệ</p>
                            <p className="text-sm font-bold text-text-primary">{winRate}%</p>
                        </div>
                    </div>

                    {/* Compact stats for mobile */}
                    <div className="flex lg:hidden items-center gap-3 text-xs font-bold text-text-secondary">
                        <div className="flex items-center gap-1">
                            <Gamepad2 size={14} className="text-primary" />
                            <span>{player.stats?.total_games_played || 0}</span>
                        </div>
                        <div className="flex items-center gap-1">
                            <Trophy size={14} className="text-amber-500" />
                            <span>{player.stats?.total_wins || 0}</span>
                        </div>
                    </div>

                    {/* Actions for list */}
                    <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                onEdit(player);
                            }}
                            className="p-2 text-text-secondary hover:text-primary hover:bg-primary/10 rounded-lg transition-all"
                        >
                            <Edit2 size={18} />
                        </button>
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                onDelete(player);
                            }}
                            className="p-2 text-text-secondary hover:text-error hover:bg-error/10 rounded-lg transition-all"
                        >
                            <Trash2 size={18} />
                        </button>
                        <div className="p-1 text-text-secondary group-hover:text-primary transition-colors">
                            <ChevronRight size={20} />
                        </div>
                    </div>
                </div>
            )}
        </motion.div>
    );
};

export default PlayerCard;

