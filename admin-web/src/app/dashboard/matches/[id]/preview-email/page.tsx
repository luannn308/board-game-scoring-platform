"use client";

import React, { useEffect, useState, useRef } from "react";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import {
    ArrowLeft,
    Mail,
    Smartphone,
    Monitor,
    Send,
    Loader2,
    ChevronDown,
    Trophy,
    Star,
    Hash,
    Upload,
    Trash2
} from "lucide-react";
import { matchService, Match, MatchPlayer } from "@/services/match.service";
import { uploadService } from "@/services/upload.service";
import { settingService } from "@/services/setting.service";
import { normalizeMatchDetail } from "@/utils/match";
import { getAvatarSrc } from "@/utils/user";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

export default function EmailPreviewPage() {
    const params = useParams<{ id: string }>();
    const router = useRouter();
    const matchId = params.id;

    const getGoogleDriveImageUrl = (url?: string) => {
        if (!url) return "";
        let fileId = "";
        if (url.includes("drive.google.com")) {
            const fileDMatch = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
            if (fileDMatch) fileId = fileDMatch[1];
            else {
                const idParamMatch = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
                if (idParamMatch) fileId = idParamMatch[1];
            }
        } else if (url.includes("lh3.googleusercontent.com")) {
            const lh3Match = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
            if (lh3Match) {
                fileId = lh3Match[1];
            } else {
                const pathParts = url.split('/d/');
                if (pathParts.length > 1) {
                    fileId = pathParts[1].split(/[=?&]/)[0];
                }
            }
        } else if (!url.includes("http")) {
            fileId = url;
        }
        if (fileId) {
            return `https://lh3.googleusercontent.com/d/${fileId}`;
        }
        return url;
    };

    const [match, setMatch] = useState<Match | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [htmlContent, setHtmlContent] = useState<string>("");
    const [isHtmlLoading, setIsHtmlLoading] = useState(false);
    
    // Recipient selection states
    const [selectedPlayer, setSelectedPlayer] = useState<MatchPlayer | null>(null);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Device emulation state
    const [device, setDevice] = useState<"mobile" | "desktop">("desktop");

    // Test email form states
    const [testEmail, setTestEmail] = useState("");
    const [isSending, setIsSending] = useState(false);

    // Medal Icons states
    const [medalIcons, setMedalIcons] = useState<{ first: string; second: string; third: string; quote: string }>({
        first: "",
        second: "",
        third: "",
        quote: ""
    });
    const [isIconsLoading, setIsIconsLoading] = useState(false);
    const [uploadingMedal, setUploadingMedal] = useState<"first" | "second" | "third" | "quote" | null>(null);
    const [refreshTrigger, setRefreshTrigger] = useState(0);

    // Fetch medal icons
    useEffect(() => {
        const fetchMedalIcons = async () => {
            try {
                setIsIconsLoading(true);
                const response = await settingService.getMedalIcons();
                if (response.success && response.data) {
                    setMedalIcons({
                        first: response.data.first || "",
                        second: response.data.second || "",
                        third: response.data.third || "",
                        quote: response.data.quote || ""
                    });
                }
            } catch (error) {
                console.error("Lỗi khi tải medal icons:", error);
            } finally {
                setIsIconsLoading(false);
            }
        };
        fetchMedalIcons();
    }, []);

    const handleUploadIcon = async (rank: "first" | "second" | "third" | "quote", file: File) => {
        if (!file.type.startsWith("image/")) {
            toast.error("Chỉ hỗ trợ file hình ảnh!");
            return;
        }
        try {
            setUploadingMedal(rank);
            const response = await uploadService.uploadImage(file, 'icons');
            if (response.success && response.data && response.data.url) {
                const newUrl = response.data.url;
                const newIcons = { ...medalIcons, [rank]: newUrl };
                
                // Lưu vào database luôn (Auto-save)
                const saveResponse = await settingService.updateMedalIcons(newIcons);
                if (saveResponse.success) {
                    setMedalIcons(newIcons);
                    const rankLabel = rank === "quote" ? "icon Ngày chơi" : `icon hạng ${rank === "first" ? "1" : rank === "second" ? "2" : "3"}`;
                    toast.success(`Đã cập nhật ${rankLabel} thành công!`);
                    
                    // Kích hoạt load lại email preview
                    setRefreshTrigger(prev => prev + 1);
                } else {
                    toast.error("Lưu cấu hình icon thất bại!");
                }
            } else {
                toast.error("Upload ảnh lên Google Drive thất bại!");
            }
        } catch (error) {
            console.error("Lỗi khi upload icon:", error);
            toast.error("Đã xảy ra lỗi khi upload hình ảnh.");
        } finally {
            setUploadingMedal(null);
        }
    };

    const handleResetIcon = async (rank: "first" | "second" | "third" | "quote") => {
        try {
            const newIcons = { ...medalIcons, [rank]: "" };
            const saveResponse = await settingService.updateMedalIcons(newIcons);
            if (saveResponse.success) {
                setMedalIcons(newIcons);
                const rankLabel = rank === "quote" ? "icon Ngày chơi" : `icon hạng ${rank === "first" ? "1" : rank === "second" ? "2" : "3"}`;
                toast.success(`Đã khôi phục ${rankLabel} về mặc định.`);
                setRefreshTrigger(prev => prev + 1);
            }
        } catch (error) {
            console.error("Lỗi khi reset icon:", error);
            toast.error("Khôi phục mặc định thất bại.");
        }
    };

    // Fetch match detail on load
    useEffect(() => {
        const fetchMatchDetails = async () => {
            if (!matchId) return;
            try {
                setIsLoading(true);
                const response = await matchService.getMatchById(matchId);
                if (response.success) {
                    const normalized = normalizeMatchDetail(response);
                    setMatch(normalized);
                    
                    // Auto-select the first player as recipient
                    if (normalized.players && normalized.players.length > 0) {
                        setSelectedPlayer(normalized.players[0]);
                    }
                } else {
                    toast.error("Không thể lấy thông tin trận đấu");
                }
            } catch (error) {
                console.error("Lỗi khi tải chi tiết trận đấu:", error);
                toast.error("Đã xảy ra lỗi khi tải thông tin trận đấu");
            } finally {
                setIsLoading(false);
            }
        };

        fetchMatchDetails();
    }, [matchId]);

    // Fetch email HTML preview when selected recipient changes
    useEffect(() => {
        const fetchPreviewHtml = async () => {
            if (!matchId) return;
            try {
                setIsHtmlLoading(true);
                // Call API (recipientId is optional, but we pass selectedPlayer's ID if available)
                const html = await matchService.getEmailPreview(matchId, selectedPlayer?.user_id);
                setHtmlContent(html);
            } catch (error) {
                console.error("Lỗi khi tải xem trước email:", error);
                toast.error("Không thể tải nội dung xem trước email");
            } finally {
                setIsHtmlLoading(false);
            }
        };

        if (match) {
            fetchPreviewHtml();
        }
    }, [matchId, selectedPlayer, match, refreshTrigger]);

    // Handle clicking outside to close dropdown
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsDropdownOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, []);

    // Handle sending test email
    const handleSendTestEmail = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!matchId) return;
        if (!testEmail.trim()) {
            toast.error("Vui lòng nhập địa chỉ email nhận");
            return;
        }
        if (!selectedPlayer) {
            toast.error("Vui lòng chọn người chơi nhận email");
            return;
        }

        // Simple email validation regex
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(testEmail)) {
            toast.error("Định dạng email không hợp lệ");
            return;
        }

        try {
            setIsSending(true);
            await matchService.sendTestEmail(matchId, {
                recipientId: selectedPlayer.user_id,
                testEmail: testEmail.trim()
            });
            toast.success(`Đã gửi thử email thành công tới ${testEmail}`);
        } catch (error) {
            console.error("Lỗi khi gửi email thử:", error);
            toast.error("Gửi thử email thất bại. Vui lòng thử lại!");
        } finally {
            setIsSending(false);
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
            case 1: return <Trophy size={14} />;
            case 2: return <Star size={14} />;
            case 3: return <Hash size={14} />;
            default: return null;
        }
    };

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
                <Loader2 className="w-8 h-8 text-primary animate-spin" />
                <p className="text-text-secondary text-sm font-medium">Đang tải thông tin ván chơi...</p>
            </div>
        );
    }

    if (!match) {
        return (
            <div className="space-y-6">
                <button
                    onClick={() => router.push(`/dashboard/matches`)}
                    className="inline-flex items-center gap-2 text-sm font-bold text-text-secondary hover:text-primary transition-colors"
                >
                    <ArrowLeft size={16} />
                    Quay lại danh sách
                </button>
                <div className="p-8 text-center bg-surface border border-accent border-opacity-10 rounded-3xl">
                    <p className="text-error font-bold">Không tìm thấy trận đấu này.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6 pb-12">
            {/* Navigation Header */}
            <div className="flex items-center justify-between">
                <button
                    onClick={() => router.push(`/dashboard/matches/${matchId}`)}
                    className="inline-flex items-center gap-2 text-sm font-bold text-text-secondary hover:text-primary transition-colors"
                >
                    <ArrowLeft size={16} />
                    Quay lại chi tiết ván đấu
                </button>
            </div>

            {/* Page Title */}
            <div>
                <span className="inline-flex px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold uppercase tracking-wider mb-2">
                    Email Preview
                </span>
                <h1 className="text-2xl sm:text-3xl font-black text-text-primary">
                    Xem trước Email ván đấu - {match.board_game_name || "Game"}
                </h1>
            </div>

            {/* Configuration and Preview Area */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                
                {/* Configuration Sidebar */}
                <div className="lg:col-span-4 space-y-6">
                    {/* Control Panel Card */}
                    <div className="p-6 bg-surface border border-accent border-opacity-10 rounded-3xl shadow-sm space-y-6">
                        
                        {/* 1. Recipient Selection Dropdown */}
                        <div className="space-y-2" ref={dropdownRef}>
                            <label className="text-xs font-black uppercase tracking-wider text-text-secondary">
                                Người nhận xem trước
                            </label>
                            
                            <div className="relative">
                                <button
                                    type="button"
                                    onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                                    className="w-full flex items-center justify-between gap-3 px-4 py-3 bg-background border border-accent border-opacity-10 rounded-xl hover:border-primary/50 transition-all text-left"
                                >
                                    {selectedPlayer ? (
                                        <div className="flex items-center gap-3">
                                            <div className="relative w-8 h-8 rounded-lg overflow-hidden border border-accent border-opacity-5 shrink-0 bg-accent/10">
                                                {selectedPlayer.avatar_url ? (
                                                    <Image
                                                        src={selectedPlayer.avatar_url}
                                                        alt={selectedPlayer.name}
                                                        fill
                                                        className="object-cover"
                                                    />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center font-bold text-xs text-primary">
                                                        {selectedPlayer.name.charAt(0)}
                                                    </div>
                                                )}
                                            </div>
                                            <div className="min-w-0">
                                                <div className="font-bold text-sm text-text-primary truncate">{selectedPlayer.name}</div>
                                                <div className="flex items-center gap-1 mt-0.5">
                                                    <span className={cn(
                                                        "inline-flex items-center justify-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold border",
                                                        getRankColor(selectedPlayer.rank || 0)
                                                    )}>
                                                        {getRankIcon(selectedPlayer.rank || 0)}
                                                        Hạng {selectedPlayer.rank}
                                                    </span>
                                                    {selectedPlayer.is_winner && (
                                                        <span className="text-[9px] font-black uppercase tracking-wider text-yellow-600 bg-yellow-500/10 px-1 py-0.5 rounded">
                                                            Winner
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        <span className="text-sm text-text-secondary">Chọn người chơi...</span>
                                    )}
                                    <ChevronDown size={18} className={cn("text-text-secondary transition-transform shrink-0", isDropdownOpen && "rotate-180")} />
                                </button>

                                <AnimatePresence>
                                    {isDropdownOpen && (
                                        <motion.div
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: 10 }}
                                            className="absolute left-0 right-0 mt-2 bg-surface border border-accent border-opacity-20 rounded-2xl shadow-xl z-55 max-h-60 overflow-y-auto overflow-hidden divide-y divide-accent/5 backdrop-blur-md"
                                        >
                                            {match.players && match.players.length > 0 ? (
                                                match.players.map((player) => (
                                                    <button
                                                        key={player.user_id}
                                                        type="button"
                                                        onClick={() => {
                                                            setSelectedPlayer(player);
                                                            setIsDropdownOpen(false);
                                                        }}
                                                        className={cn(
                                                            "w-full flex items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-accent/5",
                                                            selectedPlayer?.user_id === player.user_id && "bg-primary/5"
                                                        )}
                                                    >
                                                        <div className="relative w-8 h-8 rounded-lg overflow-hidden border border-accent border-opacity-5 shrink-0 bg-accent/10">
                                                            {player.avatar_url ? (
                                                                <Image
                                                                    src={player.avatar_url}
                                                                    alt={player.name}
                                                                    fill
                                                                    className="object-cover"
                                                                />
                                                            ) : (
                                                                <div className="w-full h-full flex items-center justify-center font-bold text-xs text-primary">
                                                                    {player.name.charAt(0)}
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div className="flex-1 min-w-0">
                                                            <div className="font-bold text-sm text-text-primary truncate">{player.name}</div>
                                                            <div className="flex items-center gap-1.5 mt-0.5">
                                                                <span className={cn(
                                                                    "inline-flex items-center justify-center gap-0.5 px-1 py-0.2 rounded text-[9px] font-bold border",
                                                                    getRankColor(player.rank || 0)
                                                                )}>
                                                                    {getRankIcon(player.rank || 0)}
                                                                    Hạng {player.rank}
                                                                </span>
                                                                {player.is_winner && (
                                                                    <span className="text-[8px] font-black uppercase tracking-wider text-yellow-600 bg-yellow-500/10 px-1 py-0.2 rounded">
                                                                        Winner
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </button>
                                                ))
                                            ) : (
                                                <div className="p-4 text-center text-xs text-text-secondary">Không tìm thấy người chơi nào trong trận đấu</div>
                                            )}
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                        </div>

                        {/* 2. Device Emulator Toggle */}
                        <div className="space-y-2">
                            <label className="text-xs font-black uppercase tracking-wider text-text-secondary">
                                Bộ giả lập thiết bị
                            </label>
                            <div className="flex rounded-xl bg-background p-1 border border-accent border-opacity-5">
                                <button
                                    type="button"
                                    onClick={() => setDevice("desktop")}
                                    className={cn(
                                        "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold transition-all",
                                        device === "desktop"
                                            ? "bg-surface text-primary shadow-sm"
                                            : "text-text-secondary hover:text-text-primary"
                                    )}
                                >
                                    <Monitor size={16} />
                                    Desktop (100%)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setDevice("mobile")}
                                    className={cn(
                                        "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold transition-all",
                                        device === "mobile"
                                            ? "bg-surface text-primary shadow-sm"
                                            : "text-text-secondary hover:text-text-primary"
                                    )}
                                >
                                    <Smartphone size={16} />
                                    Mobile (375px)
                                </button>
                            </div>
                        </div>

                        {/* 3. Send Test Email Form */}
                        <form onSubmit={handleSendTestEmail} className="space-y-3 pt-4 border-t border-accent border-opacity-5">
                            <label className="text-xs font-black uppercase tracking-wider text-text-secondary flex items-center gap-1.5">
                                <Mail size={14} className="text-primary" />
                                Gửi thử Email
                            </label>
                            <div className="space-y-2">
                                <input
                                    type="email"
                                    required
                                    placeholder="example@gmail.com"
                                    value={testEmail}
                                    onChange={(e) => setTestEmail(e.target.value)}
                                    className="w-full bg-background border border-accent border-opacity-10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-text-primary placeholder:text-text-secondary/50"
                                />
                                <motion.button
                                    whileHover={{ scale: 1.01 }}
                                    whileTap={{ scale: 0.99 }}
                                    type="submit"
                                    disabled={isSending || isHtmlLoading}
                                    className="w-full flex items-center justify-center gap-2 py-3 bg-primary hover:bg-primary/95 text-white font-bold rounded-xl shadow-md shadow-primary/10 disabled:opacity-50 transition-all text-sm"
                                >
                                    {isSending ? (
                                        <>
                                            <Loader2 size={16} className="animate-spin" />
                                            Đang gửi...
                                        </>
                                    ) : (
                                        <>
                                            <Send size={16} />
                                            Gửi thử email
                                        </>
                                    )}
                                </motion.button>
                            </div>
                        </form>

                    </div>

                    {/* Medal Icons Management Card */}
                    <div className="p-6 bg-surface border border-accent border-opacity-10 rounded-3xl shadow-sm space-y-5">
                        <label className="text-xs font-black uppercase tracking-wider text-text-secondary flex items-center gap-1.5">
                            <Trophy size={14} className="text-yellow-500" />
                            Cấu hình Huy chương & Icon (Google Drive)
                        </label>
                        
                        <div className="grid grid-cols-3 gap-3">
                            {(["first", "second", "third"] as const).map((rank) => {
                                const title = rank === "first" ? "Hạng 1" : rank === "second" ? "Hạng 2" : "Hạng 3";
                                const defaultEmoji = rank === "first" ? "🥇" : rank === "second" ? "🥈" : "🥉";
                                const iconUrl = medalIcons[rank];
                                const isUploading = uploadingMedal === rank;
                                
                                return (
                                    <div key={rank} className="flex flex-col items-center space-y-2 p-3 bg-background border border-accent border-opacity-5 rounded-2xl relative">
                                        <div className="relative w-14 h-14 rounded-full overflow-hidden border border-accent border-opacity-10 bg-accent/5 flex items-center justify-center group">
                                            {isUploading ? (
                                                <Loader2 className="w-6 h-6 text-primary animate-spin" />
                                            ) : iconUrl ? (
                                                <>
                                                    <Image
                                                        src={getGoogleDriveImageUrl(iconUrl)}
                                                        alt={title}
                                                        fill
                                                        className="object-contain p-1"
                                                        unoptimized
                                                    />
                                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
                                                        <label className="cursor-pointer p-1 text-white hover:text-primary transition-colors">
                                                            <Upload size={12} />
                                                            <input
                                                                type="file"
                                                                className="hidden"
                                                                accept="image/*"
                                                                onChange={(e) => {
                                                                    const file = e.target.files?.[0];
                                                                    if (file) handleUploadIcon(rank, file);
                                                                }}
                                                            />
                                                        </label>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleResetIcon(rank)}
                                                            className="p-1 text-white hover:text-red-500 transition-colors"
                                                        >
                                                            <Trash2 size={12} />
                                                        </button>
                                                    </div>
                                                </>
                                            ) : (
                                                <label className="cursor-pointer w-full h-full flex flex-col items-center justify-center text-text-secondary hover:text-primary transition-colors">
                                                    <span className="text-xl mb-0.5">{defaultEmoji}</span>
                                                    <span className="text-[9px] font-bold uppercase tracking-wider flex items-center gap-0.5">
                                                        <Upload size={8} /> Up
                                                    </span>
                                                    <input
                                                        type="file"
                                                        className="hidden"
                                                        accept="image/*"
                                                        onChange={(e) => {
                                                            const file = e.target.files?.[0];
                                                            if (file) handleUploadIcon(rank, file);
                                                        }}
                                                    />
                                                </label>
                                            )}
                                        </div>
                                        <span className="text-[11px] font-black text-text-primary">{title}</span>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Play Date Icon Configuration */}
                        <div className="pt-4 border-t border-accent border-opacity-5 space-y-3">
                            <label className="text-xs font-black uppercase tracking-wider text-text-secondary flex items-center gap-1.5">
                                Icon Ngày chơi (Lịch/Đồng hồ)
                            </label>
                            <div className="flex items-center gap-4 p-3 bg-background border border-accent border-opacity-5 rounded-2xl">
                                <div className="relative w-12 h-12 rounded-xl overflow-hidden border border-accent border-opacity-10 bg-accent/5 flex items-center justify-center group shrink-0">
                                    {uploadingMedal === "quote" ? (
                                        <Loader2 className="w-5 h-5 text-primary animate-spin" />
                                    ) : medalIcons.quote ? (
                                        <>
                                            <Image
                                                src={getGoogleDriveImageUrl(medalIcons.quote)}
                                                alt="Play Date Icon"
                                                fill
                                                className="object-contain p-1"
                                                unoptimized
                                            />
                                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
                                                <label className="cursor-pointer p-1 text-white hover:text-primary transition-colors">
                                                    <Upload size={10} />
                                                    <input
                                                        type="file"
                                                        className="hidden"
                                                        accept="image/*"
                                                        onChange={(e) => {
                                                            const file = e.target.files?.[0];
                                                            if (file) handleUploadIcon("quote", file);
                                                        }}
                                                    />
                                                </label>
                                                <button
                                                    type="button"
                                                    onClick={() => handleResetIcon("quote")}
                                                    className="p-1 text-white hover:text-red-500 transition-colors"
                                                >
                                                    <Trash2 size={10} />
                                                </button>
                                            </div>
                                        </>
                                    ) : (
                                        <label className="cursor-pointer w-full h-full flex flex-col items-center justify-center text-text-secondary hover:text-primary transition-colors">
                                            <span className="text-lg">🕒</span>
                                            <input
                                                type="file"
                                                className="hidden"
                                                accept="image/*"
                                                onChange={(e) => {
                                                    const file = e.target.files?.[0];
                                                    if (file) handleUploadIcon("quote", file);
                                                }}
                                            />
                                        </label>
                                    )}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-xs font-bold text-text-primary">Emoji mặc định: 🕒</p>
                                    <p className="text-[10px] text-text-secondary">Tải ảnh lên để thay thế cho emoji 🕒 trước thời gian chơi</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Email Preview Frame */}
                <div className="lg:col-span-8 flex flex-col items-center">
                    
                    {/* Device Simulator Container */}
                    <div className="w-full flex justify-center items-start">
                        <div
                            className={cn(
                                "transition-all duration-300 relative",
                                device === "mobile"
                                    ? "w-[375px] border-[12px] border-slate-800 dark:border-slate-900 rounded-[40px] shadow-2xl overflow-hidden bg-white"
                                    : "w-full border border-accent border-opacity-10 rounded-2xl shadow-md overflow-hidden bg-white"
                            )}
                        >
                            {/* Mobile Notch emulation */}
                            {device === "mobile" && (
                                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-5 bg-slate-800 dark:bg-slate-900 rounded-b-2xl z-50 flex items-center justify-center">
                                    <div className="w-12 h-1 bg-slate-700 rounded-full" />
                                </div>
                            )}

                            {/* Loading State Overlay */}
                            {isHtmlLoading && (
                                <div className="absolute inset-0 bg-white/80 dark:bg-slate-950/80 backdrop-blur-xs z-40 flex flex-col items-center justify-center space-y-3">
                                    <Loader2 className="w-10 h-10 text-primary animate-spin" />
                                    <span className="text-xs font-bold text-text-secondary uppercase tracking-widest animate-pulse">
                                        Đang tạo xem trước email...
                                    </span>
                                </div>
                            )}

                            {/* Iframe for HTML Email rendering */}
                            <div className={cn("w-full h-[600px] bg-white", device === "mobile" && "pt-6")}>
                                {htmlContent ? (
                                    <iframe
                                        srcDoc={htmlContent}
                                        className="w-full h-full border-none"
                                        title="Email Preview"
                                    />
                                ) : (
                                    !isHtmlLoading && (
                                        <div className="w-full h-full flex flex-col items-center justify-center text-text-secondary p-8 text-center">
                                            <Mail size={48} className="text-primary/20 mb-3" />
                                            <p className="font-medium text-sm">Không thể tải nội dung email.</p>
                                        </div>
                                    )
                                )}
                            </div>
                        </div>
                    </div>
                </div>

            </div>
        </div>
    );
}
