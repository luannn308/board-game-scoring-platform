"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
    Activity,
    CalendarDays,
    Crown,
    Eye,
    Filter,
    Frown,
    Gamepad2,
    Medal,
    Target,
    Trophy,
    Users,
} from "lucide-react";
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import Pagination from "@/components/ui/Pagination";
import TableSkeleton from "@/components/ui/TableSkeleton";
import HighlightCard from "@/components/ui/HighlightCard";
import { formatDate, formatNumber, getWinRateClass, getLastPlaceRateClass } from "@/utils/format";
import { getAvatarSrc } from "@/utils/user";
import { BoardGame, boardGameService } from "@/services/board-game.service";
import { LeaderboardEntry, LeaderboardSort, leaderboardService } from "@/services/leaderboard.service";

type LeaderboardTab = "overview" | "game" | "recent";
type TimeRange = "all" | "7d" | "30d" | "year" | "custom";

const tabs: { id: LeaderboardTab; label: string }[] = [
    { id: "overview", label: "Tổng quan" },
    { id: "game", label: "Theo game" },
    { id: "recent", label: "Phong độ gần đây" },
];

const timeRanges: { id: TimeRange; label: string }[] = [
    { id: "all", label: "All time" },
    { id: "7d", label: "7 ngày" },
    { id: "30d", label: "30 ngày" },
    { id: "year", label: "Năm nay" },
    { id: "custom", label: "Custom" },
];

const sortOptions: { value: LeaderboardSort; label: string }[] = [
    { value: "wins", label: "Thắng nhiều nhất" },
    { value: "win_rate", label: "Win rate cao nhất" },
    { value: "played", label: "Chơi nhiều nhất" },
    { value: "average_rank", label: "Rank trung bình tốt nhất" },
    { value: "last_place_rate", label: "Ít về chót nhất" },
    { value: "recent_form", label: "Phong độ tốt nhất" },
];

const getDateDaysAgo = (days: number) => {
    const date = new Date();
    date.setDate(date.getDate() - days);
    return date.toISOString().slice(0, 10);
};

export default function LeaderboardPage() {
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<LeaderboardTab>("overview");
    const [timeRange, setTimeRange] = useState<TimeRange>("all");
    const [selectedBoardGameId, setSelectedBoardGameId] = useState("");
    const [sort, setSort] = useState<LeaderboardSort>("wins");
    const [minMatches, setMinMatches] = useState(3);
    const [customStartDate, setCustomStartDate] = useState("");
    const [customEndDate, setCustomEndDate] = useState("");
    const [boardGames, setBoardGames] = useState<BoardGame[]>([]);
    const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
    const [highlights, setHighlights] = useState<{
        mostWins?: LeaderboardEntry;
        bestWinRate?: LeaderboardEntry;
        mostPlayed?: LeaderboardEntry;
        recentForm?: LeaderboardEntry;
    }>({});
    const [isLoading, setIsLoading] = useState(true);
    const [isHighlightsLoading, setIsHighlightsLoading] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [pagination, setPagination] = useState({ totalPages: 1, totalResults: 0, limit: 20 });

    useEffect(() => {
        const fetchBoardGames = async () => {
            try {
                const res = await boardGameService.getBoardGames({ sortBy: "name" });
                setBoardGames(res.data || []);
            } catch (error) {
                setBoardGames([]);
            }
        };

        fetchBoardGames();
    }, []);

    useEffect(() => {
        setCurrentPage(1);

        if (activeTab === "overview") setSort("wins");
        if (activeTab === "game") setSort("wins");
        if (activeTab === "recent") {
            setTimeRange("30d");
            setSort("recent_form");
        }
    }, [activeTab]);

    useEffect(() => {
        if (activeTab === "game" && !selectedBoardGameId && boardGames.length > 0) {
            setSelectedBoardGameId(boardGames[0]._id);
        }
    }, [activeTab, boardGames, selectedBoardGameId]);

    const dateRangeParams = useMemo(() => {
        if (timeRange === "7d") return { start_date: getDateDaysAgo(7) };
        if (timeRange === "30d") return { start_date: getDateDaysAgo(30) };
        if (timeRange === "year") return { start_date: `${new Date().getFullYear()}-01-01` };
        if (timeRange === "custom") {
            return {
                start_date: customStartDate || undefined,
                end_date: customEndDate || undefined,
            };
        }
        return {};
    }, [customEndDate, customStartDate, timeRange]);

    const selectedGame = useMemo(
        () => boardGames.find((game) => game._id === selectedBoardGameId),
        [boardGames, selectedBoardGameId],
    );

    useEffect(() => {
        const fetchLeaderboard = async () => {
            try {
                setIsLoading(true);
                const res = await leaderboardService.getLeaderboard({
                    page: currentPage,
                    limit: pagination.limit,
                    sort,
                    min_matches: minMatches,
                    board_game_id: selectedBoardGameId || undefined,
                    ...dateRangeParams,
                });
                setLeaderboard(res.data?.results || []);
                setPagination((prev) => ({
                    ...prev,
                    totalPages: res.data?.totalPages || 1,
                    totalResults: res.data?.totalResults || 0,
                }));
            } catch (error) {
                setLeaderboard([]);
                setPagination((prev) => ({ ...prev, totalPages: 1, totalResults: 0 }));
            } finally {
                setIsLoading(false);
            }
        };

        fetchLeaderboard();
    }, [currentPage, dateRangeParams, minMatches, pagination.limit, selectedBoardGameId, sort]);

    useEffect(() => {
        const fetchHighlights = async () => {
            try {
                setIsHighlightsLoading(true);
                const commonParams = {
                    board_game_id: selectedBoardGameId || undefined,
                    ...dateRangeParams,
                };
                const [mostWinsRes, bestWinRateRes, mostPlayedRes, recentFormRes] = await Promise.all([
                    leaderboardService.getLeaderboard({ ...commonParams, sort: "wins", min_matches: 1, page: 1, limit: 1 }),
                    leaderboardService.getLeaderboard({
                        ...commonParams,
                        sort: "win_rate",
                        min_matches: Math.max(3, minMatches),
                        page: 1,
                        limit: 1,
                    }),
                    leaderboardService.getLeaderboard({ ...commonParams, sort: "played", min_matches: 1, page: 1, limit: 1 }),
                    leaderboardService.getLeaderboard({
                        board_game_id: selectedBoardGameId || undefined,
                        start_date: getDateDaysAgo(30),
                        sort: "recent_form",
                        min_matches: 1,
                        page: 1,
                        limit: 1,
                    }),
                ]);

                setHighlights({
                    mostWins: mostWinsRes.data?.results?.[0],
                    bestWinRate: bestWinRateRes.data?.results?.[0],
                    mostPlayed: mostPlayedRes.data?.results?.[0],
                    recentForm: recentFormRes.data?.results?.[0],
                });
            } catch (error) {
                setHighlights({});
            } finally {
                setIsHighlightsLoading(false);
            }
        };

        fetchHighlights();
    }, [dateRangeParams, minMatches, selectedBoardGameId]);

    return (
        <div className="space-y-8 pb-20">
            <PageHeader
                title="Leaderboard"
                description={`${pagination.totalResults} người chơi đạt điều kiện xếp hạng${selectedGame ? ` trong ${selectedGame.name}` : ""}.`}
            />

            <div className="flex flex-wrap items-center gap-2">
                {tabs.map((tab) => (
                    <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors ${
                            activeTab === tab.id
                                ? "bg-primary text-white shadow-lg shadow-primary/20"
                                : "bg-surface border border-accent/10 text-text-secondary hover:text-primary hover:border-primary/30"
                        }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            <section className="bg-surface rounded-2xl border border-accent border-opacity-10 p-5 shadow-sm space-y-5">
                <div className="flex items-center gap-2 text-text-primary font-bold">
                    <Filter size={18} className="text-primary" />
                    Bộ lọc xếp hạng
                </div>

                <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4">
                    <div className="space-y-2">
                        <label className="text-xs font-bold uppercase text-text-secondary">Khoảng thời gian</label>
                        <div className="flex flex-wrap gap-2">
                            {timeRanges.map((range) => (
                                <button
                                    key={range.id}
                                    type="button"
                                    onClick={() => {
                                        setTimeRange(range.id);
                                        setCurrentPage(1);
                                    }}
                                    className={`px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
                                        timeRange === range.id
                                            ? "bg-primary/10 text-primary"
                                            : "bg-background text-text-secondary hover:text-primary"
                                    }`}
                                >
                                    {range.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-xs font-bold uppercase text-text-secondary">Board game</label>
                        <div className="flex gap-2">
                            <select
                                value={selectedBoardGameId}
                                onChange={(event) => {
                                    setSelectedBoardGameId(event.target.value);
                                    setCurrentPage(1);
                                }}
                                className="w-full px-4 py-3 bg-background border border-accent/20 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                            >
                                <option value="">Tất cả game</option>
                                {boardGames.map((game) => (
                                    <option key={game._id} value={game._id}>
                                        {game.name}
                                    </option>
                                ))}
                            </select>
                            {selectedBoardGameId && (
                                <button
                                    type="button"
                                    onClick={() => router.push(`/dashboard/games/${selectedBoardGameId}`)}
                                    className="w-12 h-12 inline-flex items-center justify-center rounded-xl bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                                    title="Xem chi tiết game"
                                >
                                    <Eye size={18} />
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-xs font-bold uppercase text-text-secondary">Sắp xếp</label>
                        <select
                            value={sort}
                            onChange={(event) => {
                                setSort(event.target.value as LeaderboardSort);
                                setCurrentPage(1);
                            }}
                            className="w-full px-4 py-3 bg-background border border-accent/20 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                        >
                            {sortOptions.map((option) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="space-y-2">
                        <label className="text-xs font-bold uppercase text-text-secondary">Minimum matches</label>
                        <input
                            type="number"
                            min={1}
                            value={minMatches}
                            onChange={(event) => {
                                setMinMatches(Math.max(1, Number(event.target.value) || 1));
                                setCurrentPage(1);
                            }}
                            className="w-full px-4 py-3 bg-background border border-accent/20 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                        />
                    </div>
                </div>

                {timeRange === "custom" && (
                    <div className="grid md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-xs font-bold uppercase text-text-secondary">Từ ngày</label>
                            <input
                                type="date"
                                value={customStartDate}
                                onChange={(event) => {
                                    setCustomStartDate(event.target.value);
                                    setCurrentPage(1);
                                }}
                                className="w-full px-4 py-3 bg-background border border-accent/20 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-xs font-bold uppercase text-text-secondary">Đến ngày</label>
                            <input
                                type="date"
                                value={customEndDate}
                                onChange={(event) => {
                                    setCustomEndDate(event.target.value);
                                    setCurrentPage(1);
                                }}
                                className="w-full px-4 py-3 bg-background border border-accent/20 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                            />
                        </div>
                    </div>
                )}
            </section>

            <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4">
                <HighlightCard
                    icon={Trophy}
                    label="Nhiều trận thắng nhất"
                    title={highlights.mostWins?.name}
                    subtitle={highlights.mostWins ? `${highlights.mostWins.win_count} thắng` : undefined}
                    avatarUrl={highlights.mostWins?.avatar_url}
                    hasAvatar={true}
                    fallbackIcon={Users}
                    isLoading={isHighlightsLoading}
                />
                <HighlightCard
                    icon={Target}
                    label="Win rate cao nhất"
                    title={highlights.bestWinRate?.name}
                    subtitle={highlights.bestWinRate ? `${highlights.bestWinRate.win_rate}%` : undefined}
                    avatarUrl={highlights.bestWinRate?.avatar_url}
                    hasAvatar={true}
                    fallbackIcon={Users}
                    isLoading={isHighlightsLoading}
                />
                <HighlightCard
                    icon={Users}
                    label="Chơi nhiều nhất"
                    title={highlights.mostPlayed?.name}
                    subtitle={highlights.mostPlayed ? `${highlights.mostPlayed.played_count} trận` : undefined}
                    avatarUrl={highlights.mostPlayed?.avatar_url}
                    hasAvatar={true}
                    fallbackIcon={Users}
                    isLoading={isHighlightsLoading}
                />
                <HighlightCard
                    icon={Activity}
                    label="Phong độ 30 ngày"
                    title={highlights.recentForm?.name}
                    subtitle={highlights.recentForm ? `${highlights.recentForm.win_rate}% win` : undefined}
                    avatarUrl={highlights.recentForm?.avatar_url}
                    hasAvatar={true}
                    fallbackIcon={Users}
                    isLoading={isHighlightsLoading}
                />
            </div>

            <section className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                    <h2 className="text-xl font-bold text-text-primary">Bảng xếp hạng</h2>
                    <span className="text-sm text-text-secondary">{pagination.totalResults} người chơi</span>
                </div>

                {isLoading ? (
                    <TableSkeleton columns={9} rows={10} hasAvatar />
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
                                            <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary text-center">Về chót</th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary text-center">Tỉ lệ chót</th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary text-center">Rank TB</th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase text-text-secondary">Last played</th>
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
                                                        <div className="flex items-center gap-3 min-w-[220px]">
                                                            <div className="relative w-10 h-10 rounded-lg overflow-hidden border border-accent/10 bg-primary/10 flex items-center justify-center shrink-0">
                                                                {avatarSrc ? (
                                                                    <Image src={avatarSrc} alt={player.name} fill className="object-cover" />
                                                                ) : (
                                                                    <Users size={18} className="text-primary/60" />
                                                                )}
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={() => router.push(`/dashboard/players/${player.user_id}`)}
                                                                className="font-bold text-text-primary hover:text-primary transition-colors truncate text-left"
                                                            >
                                                                {player.name}
                                                            </button>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 text-center font-bold">{player.played_count}</td>
                                                    <td className="px-6 py-4 text-center font-bold text-emerald-600">{player.win_count}</td>
                                                    <td className={`px-6 py-4 text-center font-bold ${getWinRateClass(player.win_rate)}`}>
                                                        {player.win_rate}%
                                                    </td>
                                                    <td className="px-6 py-4 text-center font-bold text-text-primary">{player.last_place_count}</td>
                                                    <td className={`px-6 py-4 text-center font-bold ${getLastPlaceRateClass(player.last_place_rate)}`}>
                                                        {player.last_place_rate}%
                                                    </td>
                                                    <td className="px-6 py-4 text-center">{formatNumber(player.average_rank)}</td>
                                                    <td className="px-6 py-4 text-sm text-text-secondary">{formatDate(player.last_played_at)}</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                        <Pagination currentPage={currentPage} totalPages={pagination.totalPages} onPageChange={setCurrentPage} isLoading={isLoading} />
                    </>
                ) : (
                    <EmptyState icon={Crown} title="Chưa có dữ liệu xếp hạng" description="Không có trận nào đủ dữ liệu xếp hạng khớp với bộ lọc hiện tại." />
                )}
            </section>
        </div>
    );
}


