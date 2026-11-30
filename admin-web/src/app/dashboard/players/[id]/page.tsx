"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import {
    ArrowLeft,
    Award,
    CalendarDays,
    Crown,
    Eye,
    Frown,
    Gamepad2,
    History,
    Medal,
    Target,
    Trophy,
    User as UserIcon,
} from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import Pagination from "@/components/ui/Pagination";
import TableSkeleton from "@/components/ui/TableSkeleton";
import MatchDetailsModal from "@/components/matches/MatchDetailsModal";
import StatCard from "@/components/ui/StatCard";
import HighlightCard from "@/components/ui/HighlightCard";
import { formatDate, formatNumber, getWinRateClass, getLastPlaceRateClass } from "@/utils/format";
import { getAvatarSrc } from "@/utils/user";
import { normalizeMatchDetail } from "@/utils/match";
import { Match, MatchPlayer, matchService } from "@/services/match.service";
import { User, UserGameStats, UserMatchSummary, userService } from "@/services/user.service";



export default function PlayerDetailPage() {
    const params = useParams<{ id: string }>();
    const router = useRouter();
    const playerId = params.id;

    const [profile, setProfile] = useState<User | null>(null);
    const [gameStats, setGameStats] = useState<UserGameStats[]>([]);
    const [matches, setMatches] = useState<UserMatchSummary[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isGameStatsLoading, setIsGameStatsLoading] = useState(false);
    const [isMatchesLoading, setIsMatchesLoading] = useState(false);
    const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);
    const [isMatchModalOpen, setIsMatchModalOpen] = useState(false);
    const [loadingMatchId, setLoadingMatchId] = useState<string | null>(null);
    const [currentGameStatsPage, setCurrentGameStatsPage] = useState(1);
    const [gameStatsPagination, setGameStatsPagination] = useState({ totalPages: 1, totalResults: 0, limit: 10 });
    const [currentPage, setCurrentPage] = useState(1);
    const [pagination, setPagination] = useState({ totalPages: 1, totalResults: 0, limit: 8 });

    useEffect(() => {
        const fetchOverview = async () => {
            try {
                setIsLoading(true);
                const profileRes = await userService.getUserProfile(playerId);
                setProfile(profileRes.data);
            } finally {
                setIsLoading(false);
            }
        };

        if (playerId) fetchOverview();
    }, [playerId]);

    useEffect(() => {
        const fetchGameStats = async () => {
            try {
                setIsGameStatsLoading(true);
                const res = await userService.getUserGameStats(playerId, {
                    page: currentGameStatsPage,
                    limit: gameStatsPagination.limit,
                });
                setGameStats(res.data?.results || []);
                setGameStatsPagination((prev) => ({
                    ...prev,
                    totalPages: res.data?.totalPages || 1,
                    totalResults: res.data?.totalResults || 0,
                }));
            } finally {
                setIsGameStatsLoading(false);
            }
        };

        if (playerId) fetchGameStats();
    }, [playerId, currentGameStatsPage, gameStatsPagination.limit]);

    useEffect(() => {
        const fetchMatches = async () => {
            try {
                setIsMatchesLoading(true);
                const res = await userService.getUserMatches(playerId, {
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

        if (playerId) fetchMatches();
    }, [playerId, currentPage, pagination.limit]);

    const avatarSrc = getAvatarSrc(profile?.avatar_url);
    const topGames = useMemo(
        () => ({
            mostPlayed: profile?.stats?.most_played_game,
            mostWon: profile?.stats?.most_won_game,
            mostLast: profile?.stats?.most_lost_game,
        }),
        [profile?.stats],
    );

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
                <PageHeader title="Chi tiết người chơi" description="Đang tải hồ sơ và thống kê..." />
                <TableSkeleton columns={4} rows={6} hasAvatar />
            </div>
        );
    }

    if (!profile) {
        return (
            <div className="space-y-8 pb-20">
                <button
                    onClick={() => router.push("/dashboard/players")}
                    className="inline-flex items-center gap-2 text-sm font-bold text-primary hover:underline"
                >
                    <ArrowLeft size={16} />
                    Quay lại danh sách
                </button>
                <EmptyState icon={UserIcon} title="Không tìm thấy người chơi" description="Người chơi này không tồn tại hoặc đã bị xóa." />
            </div>
        );
    }

    return (
        <div className="space-y-8 pb-20">
            <button
                onClick={() => router.push("/dashboard/players")}
                className="inline-flex items-center gap-2 text-sm font-bold text-primary hover:underline"
            >
                <ArrowLeft size={16} />
                Quay lại danh sách
            </button>

            <div className="bg-surface rounded-2xl border border-accent border-opacity-10 p-6 shadow-sm">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div className="flex items-center gap-5 min-w-0">
                        <div className="relative w-20 h-20 rounded-2xl bg-primary/10 border border-primary/20 overflow-hidden flex items-center justify-center shrink-0">
                            {avatarSrc ? (
                                <Image src={avatarSrc} alt={profile.name} fill className="object-cover" />
                            ) : (
                                <UserIcon className="w-10 h-10 text-primary" />
                            )}
                        </div>
                        <div className="min-w-0">
                            <h1 className="text-3xl font-bold text-text-primary truncate">{profile.name}</h1>
                            <p className="text-text-secondary mt-1 truncate">{profile.email || "Chưa cập nhật email"}</p>
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                                <span className="inline-flex px-3 py-1 rounded-lg bg-primary/10 text-primary text-xs font-bold uppercase">
                                    {profile.role}
                                </span>
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-accent/10 text-text-secondary text-xs font-bold">
                                    <CalendarDays size={13} />
                                    Tạo ngày {formatDate((profile as any).createdAt)}
                                </span>
                            </div>
                        </div>
                    </div>

                </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
                <StatCard icon={Gamepad2} label="Tổng trận" value={profile.stats?.total_games_played || 0} />
                <StatCard icon={Trophy} label="Thắng" value={profile.stats?.total_wins || 0} valueClassName="text-emerald-600" />
                <StatCard
                    icon={Target}
                    label="Win rate"
                    value={`${profile.stats?.win_rate || 0}%`}
                    valueClassName={getWinRateClass(profile.stats?.win_rate)}
                />
                <StatCard icon={Frown} label="Về chót" value={profile.stats?.total_last_places || 0} tone="error" />
                <StatCard
                    icon={Award}
                    label="Tỉ lệ về chót"
                    value={`${profile.stats?.last_place_rate || 0}%`}
                    valueClassName={getLastPlaceRateClass(profile.stats?.last_place_rate)}
                />
                <StatCard icon={History} label="Trận gần nhất" value={formatDate(profile.stats?.last_played_at)} compact />
            </div>

            <div className="grid lg:grid-cols-3 gap-4">
                <HighlightCard
                    icon={Gamepad2}
                    label="Chơi nhiều nhất"
                    title={topGames.mostPlayed?.name}
                    subtitle={topGames.mostPlayed ? `${topGames.mostPlayed.count} trận` : undefined}
                />
                <HighlightCard
                    icon={Crown}
                    label="Thắng nhiều nhất"
                    title={topGames.mostWon?.name}
                    subtitle={
                        topGames.mostWon
                            ? topGames.mostWon.wins !== undefined
                                ? `Thắng ${topGames.mostWon.wins}/${topGames.mostWon.count} trận (${topGames.mostWon.win_rate ?? 0}%)`
                                : `${topGames.mostWon.count} trận`
                            : undefined
                    }
                />
                <HighlightCard
                    icon={Frown}
                    label="Về chót nhiều nhất"
                    title={topGames.mostLast?.name}
                    subtitle={
                        topGames.mostLast
                            ? topGames.mostLast.last_places !== undefined
                                ? `Về chót ${topGames.mostLast.last_places}/${topGames.mostLast.count} trận (${topGames.mostLast.last_place_rate ?? 0}%)`
                                : `${topGames.mostLast.count} trận`
                            : undefined
                    }
                />
            </div>

            <section className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                    <h2 className="text-xl font-bold text-text-primary">Hiệu suất theo game</h2>
                    <span className="text-sm text-text-secondary">{gameStatsPagination.totalResults} game</span>
                </div>
                {isGameStatsLoading ? (
                    <TableSkeleton columns={7} rows={gameStatsPagination.limit} hasAvatar />
                ) : gameStats.length > 0 ? (
                    <>
                        <div className="bg-surface rounded-2xl border border-accent border-opacity-10 overflow-hidden shadow-sm">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-background/50">
                                        <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary">Board game</th>
                                        <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary text-center">Trận</th>
                                        <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary text-center">Thắng</th>
                                        <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary text-center">Win rate</th>
                                        <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary text-center">Điểm TB</th>
                                        <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary text-center">Rank TB</th>
                                        <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary">Lần chơi gần nhất</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-accent divide-opacity-10">
                                    {gameStats.map((game) => (
                                        <tr key={game.board_game_id} className="hover:bg-accent/5 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3 min-w-[220px]">
                                                    <div className="relative w-11 h-11 rounded-lg overflow-hidden border border-accent/10 bg-primary/10 flex items-center justify-center shrink-0">
                                                        {game.thumbnail_url ? (
                                                            <Image
                                                                src={game.thumbnail_url}
                                                                alt={game.board_game_name}
                                                                fill
                                                                className="object-cover"
                                                            />
                                                        ) : (
                                                            <Gamepad2 size={20} className="text-primary/60" />
                                                        )}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="font-bold text-text-primary truncate">{game.board_game_name}</div>
                                                        <div className="text-xs text-text-secondary">{game.scoring_type || "—"}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-center font-bold">{game.played_count}</td>
                                            <td className="px-6 py-4 text-center font-bold text-emerald-600">{game.win_count}</td>
                                            <td className={`px-6 py-4 text-center font-bold ${getWinRateClass(game.win_rate)}`}>
                                                {game.win_rate}%
                                            </td>
                                            <td className="px-6 py-4 text-center">{formatNumber(game.average_score)}</td>
                                            <td className="px-6 py-4 text-center">{formatNumber(game.average_rank)}</td>
                                            <td className="px-6 py-4 text-sm text-text-secondary">{formatDate(game.last_played_at)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                                </table>
                            </div>
                        </div>
                        <Pagination
                            currentPage={currentGameStatsPage}
                            totalPages={gameStatsPagination.totalPages}
                            onPageChange={setCurrentGameStatsPage}
                            isLoading={isGameStatsLoading}
                        />
                    </>
                ) : (
                    <EmptyState icon={Gamepad2} title="Chưa có thống kê game" description="Người chơi này chưa có trận nào đủ dữ liệu xếp hạng." />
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
                                            <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary">Board game</th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary text-center">Rank</th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary text-center">Điểm</th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary">Kết quả</th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary text-right">Chi tiết</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-accent divide-opacity-10">
                                        {matches.map((match) => (
                                            <tr key={match.match_id} className="hover:bg-accent/5 transition-colors">
                                                <td className="px-6 py-4 text-sm text-text-secondary">{formatDate(match.play_date)}</td>
                                                <td className="px-6 py-4">
                                                    <div className="font-bold text-text-primary">{match.board_game_name}</div>
                                                    <div className="text-xs text-text-secondary">{match.player_count} người chơi</div>
                                                </td>
                                                <td className="px-6 py-4 text-center">
                                                    <span className="inline-flex items-center justify-center gap-1 font-bold">
                                                        <Medal size={15} className="text-primary" />
                                                        {match.user_result.rank || "—"}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-center font-bold">{formatNumber(match.user_result.total_score)}</td>
                                                <td className="px-6 py-4">
                                                    {match.user_result.is_winner ? (
                                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-success/10 text-success text-xs font-bold">
                                                            <Trophy size={13} />
                                                            Winner
                                                        </span>
                                                    ) : (
                                                        <span className="text-xs font-bold text-text-secondary">Đã tham gia</span>
                                                    )}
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
                    <EmptyState icon={History} title="Chưa có lịch sử trận" description="Người chơi này chưa có trận nào đủ dữ liệu xếp hạng." />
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


