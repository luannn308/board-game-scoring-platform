"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import {
    ArrowLeft,
    BarChart3,
    CalendarDays,
    Clock,
    Crown,
    Edit2,
    Eye,
    Gamepad2,
    History,
    ListChecks,
    Medal,
    Plus,
    Trophy,
    Users,
    Shield,
} from "lucide-react";
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import Pagination from "@/components/ui/Pagination";
import TableSkeleton from "@/components/ui/TableSkeleton";
import MatchDetailsModal from "@/components/matches/MatchDetailsModal";
import StatCard from "@/components/ui/StatCard";
import { formatDate, formatNumber, getWinRateClass } from "@/utils/format";
import { getAvatarSrc } from "@/utils/user";
import { normalizeMatchDetail } from "@/utils/match";
import {
    BoardGameLeaderboardEntry,
    BoardGameMatchSummary,
    BoardGameOverview,
    boardGameService,
} from "@/services/board-game.service";
import { Match, MatchPlayer, matchService } from "@/services/match.service";

const getScoringLabel = (type?: string) => {
    if (type === "WINNER_ONLY") return "Chỉ chọn người thắng";
    if (type === "TOTAL_SCORE_ONLY") return "Tổng điểm";
    return "Theo cột điểm";
};

export default function BoardGameDetailPage() {
    const params = useParams<{ id: string }>();
    const router = useRouter();
    const gameId = params.id;

    const [game, setGame] = useState<BoardGameOverview | null>(null);
    const [leaderboard, setLeaderboard] = useState<BoardGameLeaderboardEntry[]>([]);
    const [matches, setMatches] = useState<BoardGameMatchSummary[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isLeaderboardLoading, setIsLeaderboardLoading] = useState(false);
    const [isMatchesLoading, setIsMatchesLoading] = useState(false);
    const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);
    const [isMatchModalOpen, setIsMatchModalOpen] = useState(false);
    const [loadingMatchId, setLoadingMatchId] = useState<string | null>(null);
    const [currentLeaderboardPage, setCurrentLeaderboardPage] = useState(1);
    const [leaderboardPagination, setLeaderboardPagination] = useState({ totalPages: 1, totalResults: 0, limit: 10 });
    const [currentPage, setCurrentPage] = useState(1);
    const [pagination, setPagination] = useState({ totalPages: 1, totalResults: 0, limit: 8 });

    useEffect(() => {
        const fetchOverview = async () => {
            try {
                setIsLoading(true);
                const res = await boardGameService.getBoardGameOverview(gameId);
                setGame(res.data);
            } finally {
                setIsLoading(false);
            }
        };

        if (gameId) fetchOverview();
    }, [gameId]);

    useEffect(() => {
        const fetchLeaderboard = async () => {
            try {
                setIsLeaderboardLoading(true);
                const res = await boardGameService.getBoardGameLeaderboard(gameId, {
                    page: currentLeaderboardPage,
                    limit: leaderboardPagination.limit,
                });
                setLeaderboard(res.data?.results || []);
                setLeaderboardPagination((prev) => ({
                    ...prev,
                    totalPages: res.data?.totalPages || 1,
                    totalResults: res.data?.totalResults || 0,
                }));
            } finally {
                setIsLeaderboardLoading(false);
            }
        };

        if (gameId) fetchLeaderboard();
    }, [gameId, currentLeaderboardPage, leaderboardPagination.limit]);

    useEffect(() => {
        const fetchMatches = async () => {
            try {
                setIsMatchesLoading(true);
                const res = await boardGameService.getBoardGameMatches(gameId, {
                    page: currentPage,
                    limit: pagination.limit,
                });
                setMatches(res.data?.results || []);
                setPagination((prev) => ({
                    ...prev,
                    totalPages: res.data?.totalPages || 1,
                    totalResults: res.data?.totalResults || 0,
                }));
            } finally {
                setIsMatchesLoading(false);
            }
        };

        if (gameId) fetchMatches();
    }, [gameId, currentPage, pagination.limit]);

    const categories = useMemo(() => (game?.category_ids || []) as any[], [game?.category_ids]);
    const isWinnerOnly = game?.scoring_type === "WINNER_ONLY";

    const handleViewMatch = async (matchId: string) => {
        try {
            setLoadingMatchId(matchId);
            const response = await matchService.getMatchById(matchId);
            if (response.success) {
                setSelectedMatch(normalizeMatchDetail(response));
                setIsMatchModalOpen(true);
            }
        } finally {
            setLoadingMatchId(null);
        }
    };

    if (isLoading) {
        return (
            <div className="space-y-8 pb-20">
                <PageHeader title="Chi tiết board game" description="Đang tải thông tin game và thống kê..." />
                <TableSkeleton columns={4} rows={6} hasAvatar />
            </div>
        );
    }

    if (!game) {
        return (
            <div className="space-y-8 pb-20">
                <button
                    onClick={() => router.push("/dashboard/games")}
                    className="inline-flex items-center gap-2 text-sm font-bold text-primary hover:underline"
                >
                    <ArrowLeft size={16} />
                    Quay lại danh sách
                </button>
                <EmptyState icon={Gamepad2} title="Không tìm thấy board game" description="Game này không tồn tại hoặc đã bị xóa." />
            </div>
        );
    }

    return (
        <div className="space-y-8 pb-20">
            <button
                onClick={() => router.push("/dashboard/games")}
                className="inline-flex items-center gap-2 text-sm font-bold text-primary hover:underline"
            >
                <ArrowLeft size={16} />
                Quay lại danh sách
            </button>

            <div className="bg-surface rounded-2xl border border-accent border-opacity-10 p-6 shadow-sm">
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
                    <div className="flex items-center gap-5 min-w-0">
                        <div className="relative w-24 h-24 rounded-2xl bg-primary/10 border border-primary/20 overflow-hidden flex items-center justify-center shrink-0">
                            {game.thumbnail_url ? (
                                <Image src={game.thumbnail_url} alt={game.name} fill className="object-cover" />
                            ) : (
                                <Gamepad2 className="w-11 h-11 text-primary" />
                            )}
                        </div>
                        <div className="min-w-0">
                            <h1 className="text-3xl font-bold text-text-primary truncate">{game.name}</h1>
                            <p className="text-text-secondary mt-1 line-clamp-2">{game.description || "Chưa có mô tả"}</p>
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                                <span className="inline-flex px-3 py-1 rounded-lg bg-primary/10 text-primary text-xs font-bold uppercase">
                                    {getScoringLabel(game.scoring_type)}
                                </span>
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-accent/10 text-text-secondary text-xs font-bold">
                                    <Users size={13} />
                                    {game.min_players}-{game.max_players} người
                                </span>
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-accent/10 text-text-secondary text-xs font-bold">
                                    <Clock size={13} />
                                    {game.min_play_time}-{game.max_play_time} phút
                                </span>
                            </div>
                            <div className="mt-3 flex flex-wrap gap-2">
                                {categories.length > 0 ? (
                                    categories.map((category: any) => (
                                        <span
                                            key={category._id || category.name}
                                            className="inline-flex px-2.5 py-1 rounded-md bg-success/10 text-success text-xs font-bold"
                                        >
                                            {category.name}
                                        </span>
                                    ))
                                ) : (
                                    <span className="text-xs text-text-secondary">Chưa gắn thể loại</span>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row xl:flex-col gap-3 shrink-0">
                        <button
                            type="button"
                            onClick={() => router.push(`/dashboard/matches/create?board_game_id=${game._id}`)}
                            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-primary text-white font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-colors"
                        >
                            <Plus size={18} />
                            Tạo trận mới
                        </button>
                        <button
                            type="button"
                            onClick={() => router.push(`/dashboard/games/edit/${game._id}`)}
                            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-background border border-accent/20 text-text-primary font-bold hover:border-primary/50 hover:text-primary transition-colors"
                        >
                            <Edit2 size={18} />
                            Chỉnh sửa game
                        </button>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                <StatCard icon={Gamepad2} label="Tổng lượt chơi" value={game.derived_stats?.total_matches_count || game.stats?.total_played || 0} />
                <StatCard icon={History} label="Lần chơi gần nhất" value={formatDate(game.derived_stats?.latest_match?.play_date || game.stats?.last_played_at)} compact />
                <StatCard icon={Users} label="Người từng chơi" value={game.derived_stats?.unique_players_count || 0} />
                <StatCard icon={Trophy} label="Điểm cao nhất" value={isWinnerOnly ? "—" : formatNumber(game.derived_stats?.highest_score)} />
                <StatCard icon={BarChart3} label="Điểm trung bình" value={isWinnerOnly ? "—" : formatNumber(game.derived_stats?.average_score)} />
            </div>

            <section className="bg-surface rounded-2xl border border-accent border-opacity-10 p-6 shadow-sm space-y-5">
                <div className="flex items-center gap-2">
                    <ListChecks size={20} className="text-primary" />
                    <h2 className="text-xl font-bold text-text-primary">Cấu hình tính điểm</h2>
                </div>
                {isWinnerOnly ? (
                    <div className="rounded-xl bg-primary/10 border border-primary/20 px-4 py-3 text-sm font-medium text-primary">
                        Game này chỉ ghi nhận người thắng, không dùng điểm trung bình làm metric chính.
                    </div>
                ) : game.score_columns?.length > 0 ? (
                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {game.score_columns.map((column) => (
                            <div key={column.id} className="rounded-xl border border-accent/10 bg-background px-4 py-3">
                                <div className="text-xs font-bold uppercase text-text-secondary">{column.id}</div>
                                <div className="mt-1 font-bold text-text-primary truncate">{column.name}</div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <EmptyState icon={ListChecks} title="Chưa có cột điểm" description="Game này chưa cấu hình score columns." />
                )}
            </section>

            {game.factions && game.factions.length > 0 && (
                <section className="bg-surface rounded-2xl border border-accent border-opacity-10 p-6 shadow-sm space-y-5">
                    <div className="flex items-center gap-2">
                        <Shield size={20} className="text-primary" />
                        <h2 className="text-xl font-bold text-text-primary">Phe / Tộc / Nhân vật ({game.factions.length})</h2>
                    </div>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {game.factions.map((faction) => (
                            <div key={faction.id} className="flex items-center gap-3 rounded-xl border border-accent/10 bg-background p-3">
                                {faction.icon_url ? (
                                    <div className="relative w-10 h-10 rounded-lg overflow-hidden shrink-0 border border-primary/20">
                                        <Image src={faction.icon_url} alt={faction.name} fill className="object-cover" />
                                    </div>
                                ) : (
                                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 text-primary font-bold">
                                        <Shield size={18} />
                                    </div>
                                )}
                                <div className="min-w-0 flex-1">
                                    <div className="font-bold text-text-primary text-sm truncate flex items-center gap-1.5">
                                        {faction.color && (
                                            <span
                                                className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/10 shadow-xs"
                                                style={{ backgroundColor: faction.color }}
                                                title={`Màu: ${faction.color}`}
                                            />
                                        )}
                                        <span className="truncate">{faction.name}</span>
                                    </div>
                                    <div className="text-[11px] font-mono text-text-secondary truncate">
                                        ID: {faction.id}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            <section className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                    <h2 className="text-xl font-bold text-text-primary">Leaderboard của game</h2>
                    <span className="text-sm text-text-secondary">{leaderboardPagination.totalResults} người chơi</span>
                </div>
                {isLeaderboardLoading ? (
                    <TableSkeleton columns={8} rows={leaderboardPagination.limit} hasAvatar />
                ) : leaderboard.length > 0 ? (
                    <>
                        <div className="bg-surface rounded-2xl border border-accent border-opacity-10 overflow-hidden shadow-sm">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="bg-background/50">
                                            <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary text-center">Rank</th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary">Player</th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary text-center">Played</th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary text-center">Wins</th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary text-center">Win rate</th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary text-center">Điểm TB</th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary text-center">Best</th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary text-center">Rank TB</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-accent divide-opacity-10">
                                        {leaderboard.map((player) => {
                                            const avatarSrc = getAvatarSrc(player.avatar_url);

                                            return (
                                                <tr key={player.user_id} className="hover:bg-accent/5 transition-colors">
                                                    <td className="px-6 py-4 text-center">
                                                        <span className="inline-flex items-center justify-center gap-1 font-bold text-primary">
                                                            <Medal size={15} />
                                                            {player.rank}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <div className="flex items-center gap-3 min-w-[190px]">
                                                            <div className="relative w-10 h-10 rounded-lg overflow-hidden border border-accent/10 bg-primary/10 flex items-center justify-center shrink-0">
                                                                {avatarSrc ? (
                                                                    <Image src={avatarSrc} alt={player.name} fill className="object-cover" />
                                                                ) : (
                                                                    <Users size={18} className="text-primary/60" />
                                                                )}
                                                            </div>
                                                            <div className="font-bold text-text-primary truncate">{player.name}</div>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 text-center font-bold">{player.played_count}</td>
                                                    <td className="px-6 py-4 text-center font-bold text-emerald-600">{player.win_count}</td>
                                                    <td className={`px-6 py-4 text-center font-bold ${getWinRateClass(player.win_rate)}`}>
                                                        {player.win_rate}%
                                                    </td>
                                                    <td className="px-6 py-4 text-center">{isWinnerOnly ? "—" : formatNumber(player.average_score)}</td>
                                                    <td className="px-6 py-4 text-center">{isWinnerOnly ? "—" : formatNumber(player.best_score)}</td>
                                                    <td className="px-6 py-4 text-center">{formatNumber(player.average_rank)}</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                        <Pagination
                            currentPage={currentLeaderboardPage}
                            totalPages={leaderboardPagination.totalPages}
                            onPageChange={setCurrentLeaderboardPage}
                            isLoading={isLeaderboardLoading}
                        />
                    </>
                ) : (
                    <EmptyState icon={Crown} title="Chưa có leaderboard" description="Game này chưa có trận nào đủ dữ liệu xếp hạng." />
                )}
            </section>

            <section className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                    <h2 className="text-xl font-bold text-text-primary">Lịch sử trận gần đây</h2>
                    <span className="text-sm text-text-secondary">{pagination.totalResults} trận</span>
                </div>

                {isMatchesLoading ? (
                    <TableSkeleton columns={5} rows={5} hasAvatar />
                ) : matches.length > 0 ? (
                    <>
                        <div className="bg-surface rounded-2xl border border-accent border-opacity-10 overflow-hidden shadow-sm">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="bg-background/50">
                                            <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary">Ngày chơi</th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary">Người chơi</th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary">Winner</th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary text-center">Top score</th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary text-right">Chi tiết</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-accent divide-opacity-10">
                                        {matches.map((match) => (
                                            <tr key={match.match_id} className="hover:bg-accent/5 transition-colors">
                                                <td className="px-6 py-4 text-sm text-text-secondary">
                                                    <div className="inline-flex items-center gap-2">
                                                        <CalendarDays size={14} className="text-primary/60" />
                                                        {formatDate(match.play_date)}
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="font-bold text-text-primary">{match.player_count} người chơi</div>
                                                    <div className="text-xs text-text-secondary truncate max-w-[280px]">
                                                        {match.players.map((player) => player.name).join(", ")}
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    {match.winners.length > 0 ? (
                                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-success/10 text-success text-xs font-bold">
                                                            <Trophy size={13} />
                                                            {match.winners.map((winner) => winner.name).join(", ")}
                                                        </span>
                                                    ) : (
                                                        <span className="text-xs font-bold text-text-secondary">Chưa xác định</span>
                                                    )}
                                                </td>
                                                <td className="px-6 py-4 text-center font-bold">
                                                    {isWinnerOnly ? "—" : formatNumber(match.top_score)}
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleViewMatch(match.match_id)}
                                                        disabled={loadingMatchId === match.match_id}
                                                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold text-primary hover:bg-primary/10 transition-colors disabled:opacity-60 disabled:cursor-wait"
                                                    >
                                                        {loadingMatchId === match.match_id ? "Đang tải..." : "Xem"}
                                                        <Eye size={13} />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                        <Pagination currentPage={currentPage} totalPages={pagination.totalPages} onPageChange={setCurrentPage} isLoading={isMatchesLoading} />
                    </>
                ) : (
                    <EmptyState icon={History} title="Chưa có lịch sử trận" description="Game này chưa có trận nào đủ dữ liệu xếp hạng." />
                )}
            </section>

            <MatchDetailsModal
                isOpen={isMatchModalOpen}
                match={selectedMatch}
                onClose={() => {
                    setIsMatchModalOpen(false);
                    setSelectedMatch(null);
                }}
            />
        </div>
    );
}


