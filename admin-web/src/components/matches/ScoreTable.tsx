"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Trophy, Users, ArrowDown, ArrowRight, Shield } from "lucide-react";
import Image from "next/image";
import { BoardGame } from "@/services/board-game.service";
import { User } from "@/services/user.service";
import { cn } from "@/lib/utils";

interface PlayerScore {
    user_id: string;
    scores: Record<string, number>;
    faction_id?: string;
}

interface ScoreTableProps {
    game: BoardGame | undefined;
    playerScores: PlayerScore[];
    winnerIds: string[];
    users: User[];
    onScoreChange: (userId: string, colId: string, value: string) => void;
    onFactionChange?: (userId: string, factionId: string) => void;
    onToggleWinner: (userId: string) => void;
    initialPlayersData?: any[]; // To handle case where user is not in users list yet (editing)
}

export const ScoreTable: React.FC<ScoreTableProps> = ({
    game,
    playerScores,
    winnerIds,
    users,
    onScoreChange,
    onFactionChange,
    onToggleWinner,
    initialPlayersData,
}) => {
    const [isVerticalTab, setIsVerticalTab] = useState(false);
    const scoreColumns = game?.score_columns || [];

    if (!game || playerScores.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-12 px-4 border-2 border-dashed border-accent border-opacity-10 rounded-3xl bg-accent/5">
                <Users size={40} className="text-text-secondary opacity-20 mb-4" />
                <p className="text-sm text-text-secondary text-center max-w-[280px]">
                    Hãy chọn game và danh sách người chơi để bắt đầu nhập điểm.
                </p>
            </div>
        );
    }

    const handleKeyDown = (
        e: React.KeyboardEvent<HTMLInputElement>,
        rowIndex: number,
        colIndex: number,
        totalRows: number,
        totalCols: number,
    ) => {
        if (e.key === "Tab" && isVerticalTab) {
            e.preventDefault();

            let nextRow = rowIndex + (e.shiftKey ? -1 : 1);
            let nextCol = colIndex;

            if (nextRow >= totalRows) {
                nextRow = 0;
                nextCol = colIndex + 1;
            } else if (nextRow < 0) {
                nextRow = totalRows - 1;
                nextCol = colIndex - 1;
            }

            if (nextCol >= totalCols) {
                nextCol = 0;
                nextRow = 0;
            } else if (nextCol < 0) {
                nextCol = totalCols - 1;
                nextRow = totalRows - 1;
            }

            const nextInput = document.querySelector(
                `input[data-row="${nextRow}"][data-col="${nextCol}"]`,
            ) as HTMLInputElement;
            if (nextInput) {
                nextInput.focus();
                nextInput.select();
            }
        }
    };

    return (
        <div className="space-y-3">
            <div className="flex items-center justify-end">
                <label className="flex items-center gap-2 cursor-pointer group">
                    <div className="relative flex items-center">
                        <input
                            type="checkbox"
                            className="sr-only"
                            checked={isVerticalTab}
                            onChange={(e) => setIsVerticalTab(e.target.checked)}
                        />
                    </div>
                    <span className="text-[11px] font-medium text-text-secondary group-hover:text-primary transition-colors flex items-center gap-1.5">
                        {isVerticalTab ? <ArrowDown size={12} /> : <ArrowRight size={12} />}
                        Tab theo chiều dọc
                    </span>
                </label>
            </div>

            <motion.div
                key={game._id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="overflow-hidden rounded-2xl border border-accent/10 bg-background/30 shadow-sm"
            >
                <div className="overflow-x-auto scrollbar-thin scrollbar-thumb-accent/20">
                    <table className="w-full border-collapse text-left">
                        <thead>
                            <tr className="bg-accent/5">
                                <th className="sticky left-0 z-20 bg-surface/95 backdrop-blur-sm p-3 min-w-[120px] text-xs font-bold text-text-secondary border-b border-r border-accent/10 shadow-[2px_0_10px_rgba(0,0,0,0.03)]">
                                    Tiêu chí
                                </th>
                                {playerScores.map((ps) => {
                                    const user =
                                        users.find((u) => u._id === ps.user_id) ||
                                        initialPlayersData?.find((p) => (p.user_id?._id || p.user_id) === ps.user_id)
                                            ?.user_id;
                                    return (
                                        <th
                                            key={ps.user_id}
                                            className="p-3 min-w-[110px] text-center border-b border-accent/10"
                                        >
                                            <div className="flex flex-col items-center gap-1.5">
                                                <div className="relative w-7 h-7 rounded-full overflow-hidden bg-primary/10 border border-accent/20 shadow-sm">
                                                    {user?.avatar_url ? (
                                                        <Image
                                                            src={user.avatar_url}
                                                            alt={user.name || ""}
                                                            fill
                                                            className="object-cover"
                                                        />
                                                    ) : (
                                                        <div className="flex items-center justify-center w-full h-full text-[10px] font-bold text-primary">
                                                            {user?.name?.charAt(0)}
                                                        </div>
                                                    )}
                                                </div>
                                                <span className="text-[11px] font-bold text-text-primary truncate max-w-[80px]">
                                                    {user?.name}
                                                </span>
                                            </div>
                                        </th>
                                    );
                                })}
                            </tr>
                        </thead>
                        <tbody>
                            {/* Faction Selection Row (nếu game có cấu hình phe) */}
                            {game.factions && game.factions.length > 0 && (
                                <tr className="bg-primary/5 border-b border-accent/10">
                                    <td className="sticky left-0 z-10 bg-surface/95 backdrop-blur-sm p-3 text-xs font-bold text-primary border-r border-accent/10 shadow-[2px_0_10px_rgba(0,0,0,0.03)] flex items-center gap-1.5">
                                        <Shield size={14} className="shrink-0" />
                                        <span>Phe / Nhân vật</span>
                                    </td>
                                    {playerScores.map((ps) => {
                                        const currentFactionId = ps.faction_id || "";
                                        const takenFactions = new Set(
                                            playerScores
                                                .filter((other) => other.user_id !== ps.user_id && other.faction_id)
                                                .map((other) => other.faction_id)
                                        );

                                        return (
                                            <td key={ps.user_id} className="p-2 border-b border-accent/10 text-center">
                                                <select
                                                    value={currentFactionId}
                                                    onChange={(e) => onFactionChange && onFactionChange(ps.user_id, e.target.value)}
                                                    className="w-full max-w-[130px] px-2 py-1.5 text-xs font-semibold bg-background border border-accent/20 rounded-lg focus:outline-none focus:ring-1 focus:ring-primary text-text-primary cursor-pointer"
                                                >
                                                    <option value="">-- Chọn phe --</option>
                                                    {game.factions?.map((f) => {
                                                        const isTaken = takenFactions.has(f.id);
                                                        return (
                                                            <option
                                                                key={f.id}
                                                                value={f.id}
                                                                disabled={isTaken}
                                                                className={isTaken ? "opacity-40" : ""}
                                                            >
                                                                {f.name} {isTaken ? "(Đã chọn)" : ""}
                                                            </option>
                                                        );
                                                    })}
                                                </select>
                                            </td>
                                        );
                                    })}
                                </tr>
                            )}

                            {/* Score Rows */}
                            {game.scoring_type === "COLUMN_BASED" ? (
                                scoreColumns.map((col) => (
                                    <tr key={col.id} className="group hover:bg-accent/5 transition-colors">
                                        <td className="sticky left-0 z-10 bg-surface/95 backdrop-blur-sm p-3 text-xs font-medium text-text-secondary border-r border-accent/10 shadow-[2px_0_10px_rgba(0,0,0,0.03)]">
                                            {col.name}
                                        </td>
                                        {playerScores.map((ps, psIdx) => (
                                            <td key={ps.user_id} className="p-2 border-b border-accent/5">
                                                <input
                                                    type="number"
                                                    className="w-full bg-transparent border-none text-center text-sm font-bold text-text-primary focus:ring-0 placeholder:text-text-secondary/30 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                    placeholder="0"
                                                    value={ps.scores[col.id] ?? ""}
                                                    onChange={(e) => onScoreChange(ps.user_id, col.id, e.target.value)}
                                                    onKeyDown={(e) =>
                                                        handleKeyDown(
                                                            e,
                                                            scoreColumns.indexOf(col),
                                                            psIdx,
                                                            scoreColumns.length,
                                                            playerScores.length,
                                                        )
                                                    }
                                                    data-row={scoreColumns.indexOf(col)}
                                                    data-col={psIdx}
                                                />
                                            </td>
                                        ))}
                                    </tr>
                                ))
                            ) : game.scoring_type === "TOTAL_SCORE_ONLY" ? (
                                <tr className="group hover:bg-accent/5 transition-colors">
                                    <td className="sticky left-0 z-10 bg-surface/95 backdrop-blur-sm p-3 text-xs font-medium text-text-secondary border-r border-accent/10 shadow-[2px_0_10px_rgba(0,0,0,0.03)]">
                                        {scoreColumns[0]?.name || "Điểm"}
                                    </td>
                                    {playerScores.map((ps, psIdx) => (
                                        <td key={ps.user_id} className="p-2 border-b border-accent/5">
                                            <input
                                                type="number"
                                                className="w-full bg-transparent border-none text-center text-sm font-bold text-text-primary focus:ring-0 placeholder:text-text-secondary/30 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                placeholder="0"
                                                value={ps.scores[scoreColumns[0]?.id || "total"] ?? ""}
                                                onChange={(e) =>
                                                    onScoreChange(
                                                        ps.user_id,
                                                        scoreColumns[0]?.id || "total",
                                                        e.target.value,
                                                    )
                                                }
                                                onKeyDown={(e) => handleKeyDown(e, 0, psIdx, 1, playerScores.length)}
                                                data-row={0}
                                                data-col={psIdx}
                                            />
                                        </td>
                                    ))}
                                </tr>
                            ) : null}

                            {/* Total Row (only for COLUMN_BASED) */}
                            {game.scoring_type === "COLUMN_BASED" && (
                                <tr className="bg-accent/5 font-bold">
                                    <td className="sticky left-0 z-10 bg-surface/95 backdrop-blur-sm p-3 text-xs text-text-primary border-r border-accent/10 shadow-[2px_0_10px_rgba(0,0,0,0.03)]">
                                        Tổng cộng
                                    </td>
                                    {playerScores.map((ps) => (
                                        <td key={ps.user_id} className="p-2 text-center">
                                            <span className="text-sm font-bold text-primary block w-full">
                                                {Object.values(ps.scores).reduce((a, b) => a + (Number(b) || 0), 0)}
                                            </span>
                                        </td>
                                    ))}
                                </tr>
                            )}

                            {/* Winner / Trophy Row */}
                            <tr className="bg-primary/5">
                                <td className="sticky left-0 z-10 bg-surface/95 backdrop-blur-sm p-3 text-xs font-bold text-primary border-r border-accent/10 shadow-[2px_0_10px_rgba(0,0,0,0.03)] flex items-center gap-1.5">
                                    <Trophy size={14} />
                                    Thắng
                                </td>
                                {playerScores.map((ps) => (
                                    <td key={ps.user_id} className="p-2 text-center">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                game.scoring_type === "WINNER_ONLY" && onToggleWinner(ps.user_id)
                                            }
                                            disabled={game.scoring_type !== "WINNER_ONLY"}
                                            className={cn(
                                                "p-1.5 rounded-lg transition-all border",
                                                winnerIds.includes(ps.user_id)
                                                    ? "bg-yellow-500 border-yellow-500 text-white shadow-sm"
                                                    : "border-accent/20 text-text-secondary/40",
                                                game.scoring_type === "WINNER_ONLY" &&
                                                    !winnerIds.includes(ps.user_id) &&
                                                    "hover:border-yellow-500/50",
                                            )}
                                        >
                                            <Trophy size={14} />
                                        </button>
                                    </td>
                                ))}
                            </tr>
                        </tbody>
                    </table>
                </div>
            </motion.div>
        </div>
    );
};
