"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import { Category } from "@/services/category.service";

interface GameFiltersProps {
    categories: Category[];
    selectedCategory: string;
    setSelectedCategory: (value: string) => void;
    playerCount: number | "";
    setPlayerCount: (value: number | "") => void;
    playTime: number | "";
    setPlayTime: (value: number | "") => void;
    sortBy: "name" | "recent";
    setSortBy: (value: "name" | "recent") => void;
    showFilters: boolean;
}

const GameFilters: React.FC<GameFiltersProps> = ({
    categories,
    selectedCategory,
    setSelectedCategory,
    playerCount,
    setPlayerCount,
    playTime,
    setPlayTime,
    sortBy,
    setSortBy,
    showFilters,
}) => {
    const hasActiveFilters = selectedCategory !== "all" || playerCount !== "" || playTime !== "" || sortBy !== "name";

    return (
        <AnimatePresence>
            {showFilters && (
                <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                >
                    <div className="bg-surface border border-accent border-opacity-10 rounded-2xl p-4 flex flex-wrap items-end gap-4 shadow-sm mb-6">
                        <div className="flex flex-col gap-1.5 min-w-[150px]">
                            <label className="text-[10px] font-bold text-text-secondary uppercase ml-1">Thể loại</label>
                            <select
                                value={selectedCategory}
                                onChange={(e) => setSelectedCategory(e.target.value)}
                                className="px-3 py-2 bg-background border border-accent border-opacity-10 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
                            >
                                <option value="all">Tất cả thể loại</option>
                                {categories.map((cat) => (
                                    <option key={cat._id} value={cat._id}>
                                        {cat.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="flex flex-col gap-1.5 w-24">
                            <label className="text-[10px] font-bold text-text-secondary uppercase ml-1">Số người</label>
                            <input
                                type="number"
                                min={1}
                                placeholder="Vd: 4"
                                value={playerCount}
                                onChange={(e) => setPlayerCount(e.target.value ? parseInt(e.target.value) : "")}
                                className="px-3 py-2 bg-background border border-accent border-opacity-10 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                            />
                        </div>

                        <div className="flex flex-col gap-1.5 w-28">
                            <label className="text-[10px] font-bold text-text-secondary uppercase ml-1">
                                Thời gian (phút)
                            </label>
                            <input
                                type="number"
                                min={1}
                                placeholder="Vd: 60"
                                value={playTime}
                                onChange={(e) => setPlayTime(e.target.value ? parseInt(e.target.value) : "")}
                                className="px-3 py-2 bg-background border border-accent border-opacity-10 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                            />
                        </div>

                        <div className="flex flex-col gap-1.5 min-w-[150px]">
                            <label className="text-[10px] font-bold text-text-secondary uppercase ml-1">Sắp xếp</label>
                            <select
                                value={sortBy}
                                onChange={(e) => setSortBy(e.target.value as "name" | "recent")}
                                className="px-3 py-2 bg-background border border-accent border-opacity-10 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
                            >
                                <option value="name">Tên game (A-Z)</option>
                                <option value="recent">Chơi gần đây</option>
                            </select>
                        </div>

                        {hasActiveFilters && (
                            <button
                                onClick={() => {
                                    setSelectedCategory("all");
                                    setPlayerCount("");
                                    setPlayTime("");
                                    setSortBy("name");
                                }}
                                className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-error hover:bg-error/10 rounded-lg transition-colors"
                            >
                                <X size={14} />
                                Xóa lọc
                            </button>
                        )}
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};

export default GameFilters;

