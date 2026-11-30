"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Filter, X, Calendar as CalendarIcon, Gamepad2, User, Plus } from "lucide-react";
import { boardGameService, BoardGame } from "@/services/board-game.service";
import { userService, User as PlayerUser } from "@/services/user.service";
import SearchInput from "@/components/ui/SearchInput";

interface MatchFiltersProps {
    onFilterChange: (filters: any) => void;
    onCreateClick?: () => void;
}

const MatchFilters: React.FC<MatchFiltersProps> = ({ onFilterChange, onCreateClick }) => {
    const [games, setGames] = useState<BoardGame[]>([]);
    const [players, setPlayers] = useState<PlayerUser[]>([]);
    const [isExpanded, setIsExpanded] = useState(false);

    const [filters, setFilters] = useState({
        search: "",
        board_game_id: "",
        user_id: "",
        start_date: "",
        end_date: "",
    });

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [gamesRes, playersRes] = await Promise.all([
                    boardGameService.getBoardGames(),
                    userService.getUsers(),
                ]);
                setGames(gamesRes.data || []);
                setPlayers(playersRes.data || []);
            } catch (error) {
                console.error("Error fetching filter data:", error);
            }
        };
        fetchData();
    }, []);

    const handleChange = (key: string, value: string) => {
        const newFilters = { ...filters, [key]: value };
        setFilters(newFilters);
        onFilterChange(newFilters);
    };

    const clearFilters = () => {
        const initialFilters = {
            search: "",
            board_game_id: "",
            user_id: "",
            start_date: "",
            end_date: "",
        };
        setFilters(initialFilters);
        onFilterChange(initialFilters);
    };

    const hasActiveFilters = Object.values(filters).some((v) => v !== "");

    return (
        <div className="space-y-4">
            <div className="flex flex-col md:flex-row gap-3">
                <div className="flex-1">
                    <SearchInput
                        placeholder="Tìm theo mô tả trận đấu..."
                        value={filters.search}
                        onChange={(val) => handleChange("search", val)}
                    />
                </div>

                <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setIsExpanded(!isExpanded)}
                    className={`w-[58px] h-[58px] shrink-0 flex items-center justify-center rounded-2xl border transition-all relative ${
                        isExpanded || hasActiveFilters
                            ? "bg-primary/10 border-primary text-primary"
                            : "bg-surface border-accent border-opacity-10 text-text-secondary hover:border-primary/50"
                    }`}
                    title="Bộ lọc nâng cao"
                >
                    <Filter size={20} />
                    {hasActiveFilters && (
                        <span className="absolute -top-1 -right-1 flex items-center justify-center w-4 h-4 rounded-full bg-primary text-white text-[8px] font-bold shadow-sm">
                            !
                        </span>
                    )}
                </motion.button>
                {onCreateClick && (
                    <motion.button
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={onCreateClick}
                        className="shrink-0 flex items-center justify-center gap-2 px-6 h-[58px] bg-primary text-white rounded-2xl font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all"
                    >
                        <Plus size={20} />
                        <span className="hidden md:inline whitespace-nowrap">Tạo trận mới</span>
                    </motion.button>
                )}
            </div>

            <AnimatePresence>
                {isExpanded && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                    >
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 p-5 bg-surface rounded-2xl border border-accent border-opacity-10 shadow-inner mt-4">
                            {/* Board Game Filter */}
                            <div className="space-y-2">
                                <label className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-1.5 ml-1">
                                    <Gamepad2 size={12} />
                                    Board Game
                                </label>
                                <select
                                    value={filters.board_game_id}
                                    onChange={(e) => handleChange("board_game_id", e.target.value)}
                                    className="w-full bg-background border border-border rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all appearance-none"
                                >
                                    <option value="">Tất cả game</option>
                                    {games.map((game) => (
                                        <option key={game._id} value={game._id}>
                                            {game.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Player Filter */}
                            <div className="space-y-2">
                                <label className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-1.5 ml-1">
                                    <User size={12} />
                                    Người chơi
                                </label>
                                <select
                                    value={filters.user_id}
                                    onChange={(e) => handleChange("user_id", e.target.value)}
                                    className="w-full bg-background border border-border rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all appearance-none"
                                >
                                    <option value="">Tất cả người chơi</option>
                                    {players.map((player) => (
                                        <option key={player._id} value={player._id}>
                                            {player.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Start Date */}
                            <div className="space-y-2">
                                <label className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-1.5 ml-1">
                                    <CalendarIcon size={12} />
                                    Từ ngày
                                </label>
                                <input
                                    type="date"
                                    value={filters.start_date}
                                    onChange={(e) => handleChange("start_date", e.target.value)}
                                    className="w-full bg-background border border-border rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                                />
                            </div>

                            {/* End Date */}
                            <div className="space-y-2">
                                <label className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-1.5 ml-1">
                                    <CalendarIcon size={12} />
                                    Đến ngày
                                </label>
                                <input
                                    type="date"
                                    value={filters.end_date}
                                    onChange={(e) => handleChange("end_date", e.target.value)}
                                    className="w-full bg-background border border-border rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                                />
                            </div>

                            {hasActiveFilters && (
                                <div className="lg:col-span-4 flex justify-end mt-2">
                                    <button
                                        onClick={clearFilters}
                                        className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-destructive transition-colors"
                                    >
                                        <X size={14} />
                                        Xóa tất cả bộ lọc
                                    </button>
                                </div>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default MatchFilters;

