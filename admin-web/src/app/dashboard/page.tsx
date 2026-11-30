"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import StatCard from "@/components/dashboard/StatCard";
import RecentMatches from "@/components/dashboard/RecentMatches";
import {
    Gamepad2,
    History,
    Users,
    Trophy,
    Plus,
    Flame,
    Crown,
    TrendingUp,
    Calendar,
    BarChart3,
    Sparkles,
    UserCheck
} from "lucide-react";
import { motion } from "framer-motion";
import { dashboardService, DashboardData } from "@/services/dashboard.service";
import TableSkeleton from "@/components/ui/TableSkeleton";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip as RechartsTooltip, CartesianGrid } from "recharts";
import { useTheme } from "next-themes";

export default function DashboardPage() {
    const router = useRouter();
    const { resolvedTheme } = useTheme();
    const [mounted, setMounted] = useState(false);
    const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [userName, setUserName] = useState("Bạn");
    const [isClient, setIsClient] = useState(false);

    const isDark = !mounted || resolvedTheme === "dark";
    const tickColor = isDark ? "#94A3B8" : "#64748B";

    useEffect(() => {
        setMounted(true);
        // Lấy tên người dùng hiện tại từ localStorage
        const storedUser = localStorage.getItem("user");
        if (storedUser) {
            try {
                const user = JSON.parse(storedUser);
                setUserName(user?.name || "Bạn");
            } catch (e) {
                console.error(e);
            }
        }
        setIsClient(true);
    }, []);

    useEffect(() => {
        const fetchDashboardData = async () => {
            try {
                setIsLoading(true);
                const data = await dashboardService.getDashboardData();
                if (data) {
                    setDashboardData(data);
                }
            } catch (error) {
                console.error("Lỗi khi tải dữ liệu dashboard", error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchDashboardData();
    }, []);

    const containerVariants = {
        hidden: { opacity: 0 },
        show: {
            opacity: 1,
            transition: {
                staggerChildren: 0.08,
            },
        },
    };

    const itemVariants = {
        hidden: { opacity: 0, y: 15 },
        show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100 } },
    };

    // Hàm lấy lời chào theo thời gian trong ngày
    const getWelcomeMessage = () => {
        const hour = new Date().getHours();
        if (hour < 12) return `Chào buổi sáng, ${userName}! ☀️`;
        if (hour < 18) return `Chào buổi chiều, ${userName}! 🌤️`;
        return `Chào buổi tối, ${userName}! 🌙`;
    };

    // Tính toán dữ liệu cho biểu đồ Recharts (đặt trước câu lệnh return có điều kiện)
    const chartData = useMemo(() => {
        const matchesByMonth = dashboardData?.charts?.matchesByMonth;
        if (!matchesByMonth || matchesByMonth.length === 0) return [];
        return matchesByMonth.map((item) => ({
            name: item.month.replace("Tháng ", "T"),
            "Số trận": item.count
        }));
    }, [dashboardData]);

    if (isLoading || !dashboardData) {
        return (
            <div className="space-y-10 pb-20 animate-pulse">
                <div className="h-20 bg-surface/30 rounded-3xl" />
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="h-32 bg-surface/30 rounded-2xl" />
                    ))}
                </div>
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
                    <div className="xl:col-span-2 h-[400px] bg-surface/30 rounded-3xl" />
                    <div className="h-[400px] bg-surface/30 rounded-3xl" />
                </div>
            </div>
        );
    }

    const { summary, topGameThisMonth, topWinnerThisMonth, charts } = dashboardData;

    // Tìm giá trị lớn nhất trong biểu đồ tháng để chuẩn hóa chiều cao cột
    const maxMonthCount = Math.max(...charts.matchesByMonth.map((m) => m.count), 1);
    
    // Tìm giá trị lớn nhất của Top Games để vẽ progress bar
    const maxGameCount = Math.max(...charts.topGames.map((g) => g.count), 1);

    // Tìm giá trị lớn nhất của Top Players để vẽ progress bar
    const maxPlayerWins = Math.max(...charts.topPlayers.map((p) => p.wins), 1);



    return (
        <div className="space-y-10 pb-20">
            {/* Welcome Section */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
                <div>
                    <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-text-primary">
                        {getWelcomeMessage()}
                    </h1>
                    <p className="text-text-secondary mt-2 font-bold text-sm sm:text-base uppercase tracking-wider flex items-center gap-1.5">
                        <Sparkles size={16} className="text-primary" />
                        Dưới đây là hoạt động board game mới nhất của nhóm bạn.
                    </p>
                </div>
                <motion.button
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => router.push("/dashboard/matches/create")}
                    className="px-6 py-4 bg-primary text-white rounded-2xl flex items-center justify-center gap-2.5 font-black text-sm uppercase tracking-wider shadow-lg shadow-primary/20 hover:shadow-primary/45 transition-all self-start sm:self-auto shrink-0"
                >
                    <Plus size={18} strokeWidth={3} />
                    Ghi điểm mới
                </motion.button>
            </div>

            {/* Stats Grid */}
            <motion.div
                variants={containerVariants}
                initial="hidden"
                animate="show"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
            >
                <StatCard
                    title="Tổng Board Games"
                    value={summary.totalGames}
                    icon={Gamepad2}
                    color="primary"
                    delay={0.05}
                />
                <StatCard
                    title="Tổng Trận đấu"
                    value={summary.totalMatches}
                    icon={History}
                    color="secondary"
                    delay={0.1}
                    trend={
                        summary.weeklyTrend.changePercent !== 0
                            ? {
                                  value: Math.abs(summary.weeklyTrend.changePercent),
                                  isUp: summary.weeklyTrend.changePercent >= 0,
                              }
                            : undefined
                    }
                />
                <StatCard
                    title="Trận 30 ngày qua"
                    value={summary.matchesLast30Days}
                    icon={Calendar}
                    color="success"
                    delay={0.15}
                    customTrend={
                        <span className="text-[11px] font-black text-success uppercase tracking-wider">
                            {summary.matchesLast7Days} trận tuần này
                        </span>
                    }
                />
                <StatCard
                    title="Active Players (Tháng)"
                    value={summary.activePlayersLast30Days}
                    icon={UserCheck}
                    color="error"
                    delay={0.2}
                    customTrend={
                        <span className="text-[11px] font-black text-text-secondary uppercase tracking-wider">
                            Trên tổng số {summary.totalPlayers} thành viên
                        </span>
                    }
                />
            </motion.div>

            {/* Main Content Grid */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
                {/* Left Column: Recent Matches & Activity Chart */}
                <div className="xl:col-span-2 space-y-8">
                    {/* Recent Matches */}
                    <RecentMatches />

                    {/* Monthly Matches Chart (Premium Custom SVG/CSS Chart) */}
                    <div className="glass-card rounded-3xl p-8 relative overflow-hidden border border-white/5 hover:border-primary/10 transition-all duration-300">
                        <div className="flex items-center gap-3 mb-8 border-b border-white/5 pb-4">
                            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-neon/20">
                                <BarChart3 size={20} />
                            </div>
                            <div>
                                <h3 className="text-xl font-black text-text-primary">Hoạt Động Ván Chơi</h3>
                                <p className="text-text-secondary text-xs font-bold uppercase tracking-wider mt-0.5">Số trận đấu được hoàn thành theo từng tháng</p>
                            </div>
                        </div>

                        {/* Chart Render */}
                        <div className="h-64 w-full pt-4">
                            {isClient ? (
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart
                                        data={chartData}
                                        margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                                    >
                                        <defs>
                                            <linearGradient id="colorMatches" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#FF5E00" stopOpacity="0.4" />
                                                <stop offset="95%" stopColor="#FF5E00" stopOpacity="0.0" />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148, 163, 184, 0.08)" opacity={0.5} />
                                        <XAxis
                                            dataKey="name"
                                            axisLine={false}
                                            tickLine={false}
                                            tick={{ fill: tickColor, fontSize: 11, fontWeight: 'bold' }}
                                        />
                                        <YAxis
                                            axisLine={false}
                                            tickLine={false}
                                            tick={{ fill: tickColor, fontSize: 11, fontWeight: 'bold' }}
                                            allowDecimals={false}
                                        />
                                        <RechartsTooltip
                                            content={({ active, payload }) => {
                                                if (active && payload && payload.length) {
                                                    return (
                                                        <div className="glass-card bg-surface/90 border border-primary/30 p-3 rounded-xl shadow-neon">
                                                            <p className="text-[10px] font-black text-text-secondary uppercase tracking-wider">{payload[0].payload.name}</p>
                                                            <p className="text-sm font-black text-primary mt-1">
                                                                {payload[0].value} ván đấu
                                                            </p>
                                                        </div>
                                                    );
                                                }
                                                return null;
                                            }}
                                        />
                                        <Area
                                            type="monotone"
                                            dataKey="Số trận"
                                            stroke="#FF5E00"
                                            strokeWidth={3}
                                            fillOpacity={1}
                                            fill="url(#colorMatches)"
                                        />
                                    </AreaChart>
                                </ResponsiveContainer>
                            ) : (
                                <div className="w-full h-full bg-white/5 rounded-3xl animate-pulse" />
                            )}
                        </div>
                    </div>
                </div>

                {/* Right Column: Mini Stats, Game/Winner Highlight & Bar Progress Charts */}
                <div className="space-y-8">
                    {/* Highlight Section (Game hot & Cao thủ) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-6">
                        {/* Top Game of the Month */}
                        <div className="glass-card rounded-3xl p-6 relative overflow-hidden border border-white/5 hover:border-primary/10 transition-all duration-300">
                            <div className="absolute right-4 top-4 text-primary/5">
                                <Flame size={80} />
                            </div>
                            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-primary flex items-center gap-1 mb-3">
                                <Flame size={12} className="fill-primary animate-pulse" />
                                Hot Nhất Tháng Qua
                            </span>
                            {topGameThisMonth ? (
                                <div className="flex items-center gap-4 relative z-10">
                                    <div className="relative w-16 h-16 rounded-2xl overflow-hidden border border-white/5 bg-white/5">
                                        {topGameThisMonth.thumbnail_url ? (
                                            <Image
                                                src={topGameThisMonth.thumbnail_url}
                                                alt={topGameThisMonth.name}
                                                fill
                                                className="object-cover"
                                            />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center text-primary/30">
                                                <Gamepad2 size={24} />
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <h4 className="font-black text-lg text-text-primary truncate">{topGameThisMonth.name}</h4>
                                        <p className="text-text-secondary text-sm font-medium mt-0.5">{topGameThisMonth.count} ván đấu đã chơi</p>
                                    </div>
                                </div>
                            ) : (
                                <p className="text-text-secondary text-sm font-medium">Chưa có trận nào trong 30 ngày qua.</p>
                            )}
                        </div>

                        {/* Top Winner of the Month */}
                        <div className="glass-card rounded-3xl p-6 relative overflow-hidden border border-white/5 hover:border-yellow-500/10 transition-all duration-300">
                            <div className="absolute right-4 top-4 text-yellow-500/5">
                                <Crown size={80} />
                            </div>
                            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-yellow-400 flex items-center gap-1 mb-3">
                                <Crown size={12} className="fill-yellow-400 animate-pulse" />
                                Cao Thủ Tháng Qua
                            </span>
                            {topWinnerThisMonth ? (
                                <div className="flex items-center gap-4 relative z-10">
                                    <div className="relative w-16 h-16 rounded-2xl overflow-hidden border border-white/5 bg-white/5">
                                        {topWinnerThisMonth.avatar_url ? (
                                            <Image
                                                src={topWinnerThisMonth.avatar_url.includes("http") ? topWinnerThisMonth.avatar_url : `https://lh3.googleusercontent.com/d/${topWinnerThisMonth.avatar_url}`}
                                                alt={topWinnerThisMonth.name}
                                                fill
                                                className="object-cover"
                                            />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center font-black text-primary text-xl bg-primary/10">
                                                {topWinnerThisMonth.name.charAt(0)}
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <h4 className="font-black text-lg text-text-primary truncate">{topWinnerThisMonth.name}</h4>
                                        <p className="text-text-secondary text-sm font-medium mt-0.5">{topWinnerThisMonth.wins} trận thắng</p>
                                    </div>
                                </div>
                            ) : (
                                <p className="text-text-secondary text-sm font-medium">Chưa có chiến thắng nào trong 30 ngày qua.</p>
                            )}
                        </div>
                    </div>

                    {/* Top Games Played Progress Bars */}
                    <div className="glass-card rounded-3xl p-6 space-y-5 border border-white/5">
                        <div>
                            <h4 className="font-black text-base text-text-primary uppercase tracking-wider">Top Game Chơi Nhiều Nhất</h4>
                            <p className="text-text-secondary text-[10px] font-bold uppercase tracking-wider mt-0.5">Xếp hạng theo tổng số trận đã chơi</p>
                        </div>
                        <div className="space-y-4">
                            {charts.topGames.length > 0 ? (
                                charts.topGames.map((game, idx) => {
                                    const percent = (game.count / maxGameCount) * 100;
                                    return (
                                        <div key={game.name} className="space-y-1.5">
                                            <div className="flex justify-between text-xs font-bold">
                                                <span className="text-text-primary truncate max-w-[80%]">
                                                    {idx + 1}. {game.name}
                                                </span>
                                                <span className="text-primary font-black shrink-0">{game.count} trận</span>
                                            </div>
                                            <div className="h-2 w-full bg-surface/50 rounded-full overflow-hidden border border-white/5">
                                                <motion.div
                                                    initial={{ width: 0 }}
                                                    animate={{ width: `${percent}%` }}
                                                    transition={{ delay: 0.1 * idx, duration: 0.8 }}
                                                    className="h-full bg-gradient-to-r from-primary via-orange-500 to-yellow-500 rounded-full shadow-[0_0_8px_rgba(255,94,0,0.5)]"
                                                />
                                            </div>
                                        </div>
                                    );
                                })
                            ) : (
                                <p className="text-text-secondary text-sm">Chưa có dữ liệu thống kê.</p>
                            )}
                        </div>
                    </div>

                    {/* Top Winners Progress Bars */}
                    <div className="glass-card rounded-3xl p-6 space-y-5 border border-white/5">
                        <div>
                            <h4 className="font-black text-base text-text-primary uppercase tracking-wider">Bảng Vàng Chiến Thắng</h4>
                            <p className="text-text-secondary text-[10px] font-bold uppercase tracking-wider mt-0.5">Người chơi có nhiều trận thắng nhất</p>
                        </div>
                        <div className="space-y-4">
                            {charts.topPlayers.length > 0 ? (
                                charts.topPlayers.map((player, idx) => {
                                    const percent = (player.wins / maxPlayerWins) * 100;
                                    return (
                                        <div key={player.name} className="space-y-1.5">
                                            <div className="flex justify-between text-xs font-bold">
                                                <span className="text-text-primary truncate max-w-[80%]">
                                                    {idx + 1}. {player.name}
                                                </span>
                                                <span className="text-yellow-400 font-black shrink-0">{player.wins} trận thắng</span>
                                            </div>
                                            <div className="h-2 w-full bg-surface/50 rounded-full overflow-hidden border border-white/5">
                                                <motion.div
                                                    initial={{ width: 0 }}
                                                    animate={{ width: `${percent}%` }}
                                                    transition={{ delay: 0.1 * idx, duration: 0.8 }}
                                                    className="h-full bg-gradient-to-r from-yellow-400 to-amber-500 rounded-full shadow-[0_0_8px_rgba(234,179,8,0.5)]"
                                                />
                                            </div>
                                        </div>
                                    );
                                })
                            ) : (
                                <p className="text-text-secondary text-sm">Chưa có dữ liệu thống kê.</p>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
