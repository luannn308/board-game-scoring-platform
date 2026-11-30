"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import {
    Save,
    Trophy,
    Gamepad2,
    Users,
    Calendar,
    Clock,
    MessageSquare,
    Info,
    ImagePlus,
    Trash2,
    Mail,
} from "lucide-react";
import Image from "next/image";
import { BoardGame, boardGameService } from "@/services/board-game.service";
import { userService, User } from "@/services/user.service";
import { MatchImageAttachment, matchService } from "@/services/match.service";
import { uploadService } from "@/services/upload.service";
import { MultiSelect } from "@/components/ui/MultiSelect";
import { cn } from "@/lib/utils";
import { ScoreTable } from "./ScoreTable";
import { useBoardGames } from "@/hooks/useBoardGames";
import ImagePreviewModal from "@/components/ui/ImagePreviewModal";

interface PlayerScore {
    user_id: string;
    scores: Record<string, number>;
    faction_id?: string;
}

interface MatchFormProps {
    initialData?: any;
    isEdit?: boolean;
}

const MAX_MATCH_IMAGE_ATTACHMENTS = 3;

const getBoardGameId = (boardGame: any) => {
    if (!boardGame) return "";
    return typeof boardGame === "object" ? boardGame._id : boardGame;
};

const buildBoardGameFromMatch = (match: any): BoardGame | undefined => {
    const boardGameId = getBoardGameId(match?.board_game_id);
    const scoreColumns = match?.score_columns || match?.columns;

    if (!boardGameId || !match?.board_game_name || !match?.scoring_type || !Array.isArray(scoreColumns)) {
        return undefined;
    }

    return {
        _id: boardGameId,
        name: match.board_game_name,
        thumbnail_url: match.thumbnail_url,
        scoring_type: match.scoring_type,
        score_columns: scoreColumns,
        factions: match.factions || match.board_game_id?.factions || [],
        min_players: match.min_players || match.player_count || 0,
        max_players: match.max_players || match.player_count || 0,
        min_play_time: 0,
        max_play_time: 0,
    };
};

export default function MatchForm({ initialData, isEdit }: MatchFormProps) {
    const router = useRouter();
    const { data: gamesData, isLoading: isLoadingGames } = useBoardGames(undefined, { enabled: !isEdit });
    const games = useMemo<BoardGame[]>(() => gamesData?.data || [], [gamesData]);
    
    const [users, setUsers] = useState<User[]>([]);
    const [selectedGameDetail, setSelectedGameDetail] = useState<BoardGame | undefined>(undefined);
    const [isLoadingGameDetail, setIsLoadingGameDetail] = useState(false);
    const [isLoadingUsers, setIsLoadingUsers] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    const isLoading = (!isEdit && isLoadingGames) || isLoadingUsers || isLoadingGameDetail;

    const [formData, setFormData] = useState({
        board_game_id: getBoardGameId(initialData?.board_game_id),
        play_date: initialData?.play_date 
            ? new Date(new Date(initialData.play_date).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)
            : new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16),
        description: initialData?.description || "",
        player_ids: (initialData?.players?.map((p: any) => p.user_id) || []) as string[],
        player_scores: (initialData?.players?.map((p: any) => ({
            user_id: p.user_id,
            scores: p.scores || {},
            faction_id: p.faction_id || "",
        })) || []) as PlayerScore[],
        winner_ids: (initialData?.players?.filter((p: any) => p.is_winner).map((p: any) => p.user_id) || []) as string[],
        image_attachments: (initialData?.image_attachments || []) as MatchImageAttachment[],
        send_email: true,
    });
    const [isUploadingImages, setIsUploadingImages] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [previewImageIndex, setPreviewImageIndex] = useState<number | null>(null);
    const initialGameFromMatch = useMemo(() => buildBoardGameFromMatch(initialData), [initialData]);

    const selectedGameFromList = useMemo(() => 
        Array.isArray(games) ? games.find(g => g._id === formData.board_game_id) : undefined, 
    [games, formData.board_game_id]);

    const selectedGame = selectedGameDetail || selectedGameFromList || initialGameFromMatch;

    useEffect(() => {
        fetchData();
    }, []);

    useEffect(() => {
        if (isEdit || formData.board_game_id || typeof window === "undefined") return;

        const boardGameId = new URLSearchParams(window.location.search).get("board_game_id");
        if (boardGameId) {
            setFormData((prev) => ({ ...prev, board_game_id: boardGameId }));
        }
    }, [formData.board_game_id, isEdit]);

    useEffect(() => {
        if (!formData.board_game_id) {
            setSelectedGameDetail(undefined);
            return;
        }

        if (isEdit && initialGameFromMatch?._id === formData.board_game_id) {
            setSelectedGameDetail(initialGameFromMatch);
            return;
        }

        const fetchGameDetail = async () => {
            try {
                setIsLoadingGameDetail(true);
                const response = await boardGameService.getBoardGameById(formData.board_game_id);
                setSelectedGameDetail(response.data);
            } catch (err) {
                console.error("Failed to fetch board game detail", err);
                setSelectedGameDetail(undefined);
            } finally {
                setIsLoadingGameDetail(false);
            }
        };

        fetchGameDetail();
    }, [formData.board_game_id, initialGameFromMatch, isEdit]);

    useEffect(() => {
        if (initialData) {
            const bgId = getBoardGameId(initialData.board_game_id);

            setFormData({
                board_game_id: bgId || "",
                play_date: initialData.play_date 
                    ? new Date(new Date(initialData.play_date).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)
                    : new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16),
                description: initialData.description || "",
                player_ids: (initialData.players?.map((p: any) => 
                    typeof p.user_id === 'object' ? p.user_id._id : p.user_id
                ) || []) as string[],
                player_scores: (initialData.players?.map((p: any) => ({
                    user_id: typeof p.user_id === 'object' ? p.user_id._id : p.user_id,
                    scores: p.scores || {},
                    faction_id: p.faction_id || "",
                })) || []) as PlayerScore[],
                winner_ids: (initialData.players?.filter((p: any) => p.is_winner).map((p: any) => 
                    typeof p.user_id === 'object' ? p.user_id._id : p.user_id
                ) || []) as string[],
                image_attachments: (initialData.image_attachments || []) as MatchImageAttachment[],
                send_email: true,
            });
        }
    }, [initialData]);

    const fetchData = async () => {
        try {
            setIsLoadingUsers(true);
            const usersData = await userService.getAllUsers();
            setUsers(usersData.data || []);
        } catch (err) {
            console.error("Failed to fetch users", err);
        } finally {
            setIsLoadingUsers(false);
        }
    };

    const handlePlayerChange = (ids: string[]) => {
        setFormData(prev => {
            // Cập nhật player_scores để giữ lại điểm cũ của các user vẫn còn trong danh sách
            const newPlayerScores = ids.map(id => {
                const existing = prev.player_scores.find(ps => ps.user_id === id);
                return existing || { user_id: id, scores: {}, faction_id: "" };
            });

            return {
                ...prev,
                player_ids: ids,
                player_scores: newPlayerScores,
                winner_ids: prev.winner_ids.filter(id => ids.includes(id)),
            };
        });
    };

    const handleFactionChange = (userId: string, factionId: string) => {
        setFormData(prev => ({
            ...prev,
            player_scores: prev.player_scores.map(ps =>
                ps.user_id === userId
                    ? { ...ps, faction_id: factionId }
                    : ps
            )
        }));
    };

    const handleScoreChange = (userId: string, colId: string, value: string) => {
        const numValue = value === "" ? 0 : parseInt(value);
        setFormData(prev => ({
            ...prev,
            player_scores: prev.player_scores.map(ps => 
                ps.user_id === userId 
                    ? { ...ps, scores: { ...ps.scores, [colId]: numValue } }
                    : ps
            )
        }));
    };

    const toggleWinner = (userId: string) => {
        if (selectedGame?.scoring_type !== "WINNER_ONLY") return;
        
        setFormData(prev => ({
            ...prev,
            winner_ids: prev.winner_ids.includes(userId)
                ? prev.winner_ids.filter(id => id !== userId)
                : [...prev.winner_ids, userId]
        }));
    };

    const handleImageUpload = async (files: FileList | null) => {
        if (!files || files.length === 0) return;
        const remainingSlots = MAX_MATCH_IMAGE_ATTACHMENTS - formData.image_attachments.length;
        if (remainingSlots <= 0) {
            toast.error(`Mỗi trận đấu chỉ được lưu tối đa ${MAX_MATCH_IMAGE_ATTACHMENTS} ảnh`);
            return;
        }

        const selectedFiles = Array.from(files).slice(0, remainingSlots);
        if (files.length > remainingSlots) {
            toast.warning(`Chỉ upload thêm ${remainingSlots} ảnh để không vượt quá giới hạn ${MAX_MATCH_IMAGE_ATTACHMENTS} ảnh`);
        }

        try {
            setIsUploadingImages(true);
            setUploadProgress(0);

            const fileProgresses = new Array(selectedFiles.length).fill(0);
            const updateOverallProgress = (index: number, percent: number) => {
                fileProgresses[index] = percent;
                const total = fileProgresses.reduce((acc, curr) => acc + curr, 0);
                setUploadProgress(Math.round(total / selectedFiles.length));
            };

            const uploadedImages = await Promise.all(
                selectedFiles.map(async (file, index) => {
                    const result = await uploadService.uploadImage(file, (percent) => {
                        updateOverallProgress(index, percent);
                    });
                    return {
                        fileId: result.data.fileId,
                        url: result.data.url,
                        fileName: result.data.fileName || file.name,
                        uploadedAt: new Date().toISOString(),
                    } as MatchImageAttachment;
                }),
            );

            setFormData(prev => ({
                ...prev,
                image_attachments: [...prev.image_attachments, ...uploadedImages],
            }));
            toast.success(`Đã upload ${uploadedImages.length} ảnh`);
        } catch (err) {
            toast.error("Không thể upload ảnh trận đấu");
        } finally {
            setIsUploadingImages(false);
            setUploadProgress(0);
        }
    };

    const removeImageAttachment = (fileId: string) => {
        setFormData(prev => ({
            ...prev,
            image_attachments: prev.image_attachments.filter(image => image.fileId !== fileId),
        }));
    };

    // Tự động tính người thắng cho game tính điểm
    useEffect(() => {
        if (selectedGame && selectedGame.scoring_type !== "WINNER_ONLY") {
            const totals = formData.player_scores.map(ps => {
                const sum = Object.values(ps.scores).reduce((a, b) => a + (Number(b) || 0), 0);
                return { user_id: ps.user_id, total: sum };
            });

            if (totals.length > 0) {
                const hasScores = totals.some(t => t.total !== 0);
                const maxTotal = Math.max(...totals.map(t => t.total));
                const newWinners = hasScores 
                    ? totals.filter(t => t.total === maxTotal).map(t => t.user_id)
                    : [];
                
                if (JSON.stringify(newWinners.sort()) !== JSON.stringify([...formData.winner_ids].sort())) {
                    setFormData(prev => ({ ...prev, winner_ids: newWinners }));
                }
            }
        }
    }, [formData.player_scores, formData.winner_ids, selectedGame]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.board_game_id) {
            toast.error("Vui lòng chọn game");
            return;
        }
        if (formData.player_ids.length === 0) {
            toast.error("Vui lòng chọn người chơi");
            return;
        }

        // Validate nếu game có cấu hình phe
        if (selectedGame?.factions && selectedGame.factions.length > 0) {
            const hasMissingFaction = formData.player_scores.some((ps) => !ps.faction_id);
            if (hasMissingFaction) {
                toast.error("Vui lòng chọn phe / nhân vật cho tất cả người chơi");
                return;
            }

            const chosenFactions = formData.player_scores.map((ps) => ps.faction_id).filter(Boolean);
            if (new Set(chosenFactions).size !== chosenFactions.length) {
                toast.error("Mỗi người chơi phải chọn một phe khác nhau");
                return;
            }
        }

        try {
            setIsSaving(true);
            if (isEdit) {
                // Logic edit
                const matchId = initialData.match_id || initialData._id;
                await matchService.updateScores(matchId, {
                    description: formData.description,
                    player_scores: formData.player_scores,
                    winner_ids: selectedGame?.scoring_type === "WINNER_ONLY" ? formData.winner_ids : undefined,
                    image_attachments: formData.image_attachments,
                    send_email: formData.send_email
                });
            } else {
                // Logic create full
                // Chuyển đổi sang UTC trước khi gửi lên API
                const playDateUTC = new Date(formData.play_date).toISOString();

                await matchService.createFullMatch({
                    board_game_id: formData.board_game_id,
                    play_date: playDateUTC,
                    description: formData.description,
                    image_attachments: formData.image_attachments,
                    players: formData.player_scores,
                    winner_ids: selectedGame?.scoring_type === "WINNER_ONLY" ? formData.winner_ids : undefined,
                    send_email: formData.send_email
                });
            }
            toast.success(isEdit ? "Cập nhật trận đấu thành công" : "Tạo trận đấu thành công");
            router.push("/dashboard/matches");
        } catch (err: any) {
            // Lỗi API đã được interceptor xử lý hiển thị toast
        } finally {
            setIsSaving(false);
        }
    };

    if (isLoading) return <div className="flex justify-center py-20">Đang tải...</div>;

    return (
        <>
        <form onSubmit={handleSubmit} className="space-y-8 pb-20">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Cột Trái: Thông tin chung */}
                <div className="lg:col-span-1 space-y-6">
                    <section className="bg-surface p-6 rounded-3xl border border-accent border-opacity-10 shadow-sm space-y-4">
                        <div className="flex items-center gap-2 mb-2 text-primary">
                            <Gamepad2 size={20} />
                            <h2 className="font-bold">Chọn Game & Thời gian</h2>
                        </div>

                        <div className="space-y-4">
                            <div className="flex flex-col gap-1.5">
                                <label className="text-xs font-bold text-text-secondary ml-1">Board Game</label>
                                <select
                                    value={formData.board_game_id}
                                    onChange={(e) => setFormData({ ...formData, board_game_id: e.target.value })}
                                    className={cn(
                                        "w-full px-4 py-3 bg-background border border-accent border-opacity-20 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-sm appearance-none",
                                        isEdit ? "cursor-not-allowed opacity-60" : "cursor-pointer"
                                    )}
                                    required
                                    disabled={isEdit}
                                >
                                    <option value="">-- Chọn Game --</option>
                                    {isEdit && selectedGame && (
                                        <option value={selectedGame._id}>{selectedGame.name}</option>
                                    )}
                                    {games.map(game => (
                                        <option key={game._id} value={game._id}>{game.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label className="text-xs font-bold text-text-secondary ml-1">Thời gian chơi</label>
                                <div className="relative">
                                    <div className="relative group">
                                        <input
                                            type="datetime-local"
                                            value={formData.play_date}
                                            onChange={(e) => setFormData({ ...formData, play_date: e.target.value })}
                                            className={cn(
                                                "w-full px-4 py-3 bg-background border border-accent border-opacity-20 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-sm custom-datetime-input",
                                                isEdit ? "cursor-not-allowed opacity-60" : "cursor-pointer"
                                            )}
                                            required
                                            disabled={isEdit}
                                        />
                                        <style jsx>{`
                                            .custom-datetime-input::-webkit-calendar-picker-indicator {
                                                background: transparent;
                                                bottom: 0;
                                                color: transparent;
                                                cursor: pointer;
                                                height: auto;
                                                left: 0;
                                                position: absolute;
                                                right: 0;
                                                top: 0;
                                                width: auto;
                                                z-index: 10;
                                            }
                                        `}</style>
                                        <div className={cn(
                                            "absolute right-4 top-3.5 flex gap-2 text-text-secondary pointer-events-none transition-opacity",
                                            isEdit ? "opacity-50" : "opacity-100"
                                        )}>
                                            <Calendar size={16} />
                                            <Clock size={16} />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {selectedGame && (
                            <motion.div 
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="pt-4 mt-4 border-t border-accent border-opacity-10 flex gap-4 items-center"
                            >
                                {selectedGame.thumbnail_url && (
                                    <div className="relative w-16 h-16 rounded-xl overflow-hidden flex-shrink-0 border border-accent border-opacity-10">
                                        <Image src={selectedGame.thumbnail_url} alt={selectedGame.name} fill className="object-cover" />
                                    </div>
                                )}
                                <div>
                                    <h3 className="font-bold text-sm text-text-primary">{selectedGame.name}</h3>
                                    <p className="text-[10px] text-text-secondary mt-1 flex items-center gap-1">
                                        <Users size={10} />
                                        {selectedGame.min_players} - {selectedGame.max_players} người chơi
                                    </p>
                                    <div className="mt-1 flex gap-1">
                                        <span className="px-1.5 py-0.5 bg-primary/10 text-primary text-[9px] font-bold rounded">
                                            {selectedGame.scoring_type}
                                        </span>
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </section>

                    <section className="bg-surface p-6 rounded-3xl border border-accent border-opacity-10 shadow-sm space-y-4">
                        <div className="flex items-center gap-2 mb-2 text-primary">
                            <MessageSquare size={20} />
                            <h2 className="font-bold">Ghi chú</h2>
                        </div>
                        <textarea
                            rows={4}
                            value={formData.description}
                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                            placeholder="Mô tả về ván game (không bắt buộc)..."
                            className="w-full px-4 py-3 bg-background border border-accent border-opacity-20 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-sm resize-none"
                        />
                    </section>

                    <section className="bg-surface p-6 rounded-3xl border border-accent border-opacity-10 shadow-sm space-y-4">
                        <div className="flex items-center justify-between p-4 bg-background border border-accent border-opacity-20 rounded-2xl hover:border-primary/40 transition-all">
                            <div className="flex items-center gap-3">
                                <Mail size={18} className="text-primary" />
                                <div className="text-left">
                                    <label htmlFor="send_email" className="text-xs font-bold text-text-primary cursor-pointer select-none block">
                                        Gửi email kết quả
                                    </label>
                                    <span className="text-[10px] text-text-secondary block mt-0.5">
                                        Gửi mail thông báo kết quả đến hòm thư người chơi
                                    </span>
                                </div>
                            </div>
                            <input
                                type="checkbox"
                                id="send_email"
                                checked={formData.send_email}
                                onChange={(e) => setFormData({ ...formData, send_email: e.target.checked })}
                                className="w-5 h-5 rounded-lg border-accent/20 text-primary accent-primary focus:ring-primary/20 cursor-pointer"
                            />
                        </div>
                    </section>

                    <section className="bg-surface p-6 rounded-3xl border border-accent border-opacity-10 shadow-sm space-y-4">
                        <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2 text-primary">
                                <ImagePlus size={20} />
                                <h2 className="font-bold">Ảnh kỷ niệm</h2>
                            </div>
                            <label className={cn(
                                "px-4 py-2 bg-primary text-white text-xs font-bold rounded-xl cursor-pointer hover:bg-primary/90 transition-all",
                                (isUploadingImages || formData.image_attachments.length >= MAX_MATCH_IMAGE_ATTACHMENTS) && "pointer-events-none opacity-60"
                            )}>
                                {isUploadingImages ? (
                                    <span className="inline-flex items-center gap-1.5">
                                        <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        <span>{uploadProgress > 0 ? `${uploadProgress}%` : "Đang upload..."}</span>
                                    </span>
                                ) : "Thêm ảnh"}
                                <input
                                    type="file"
                                    accept="image/*"
                                    multiple
                                    className="hidden"
                                    onChange={(e) => {
                                        handleImageUpload(e.target.files);
                                        e.target.value = "";
                                    }}
                                    disabled={isUploadingImages || formData.image_attachments.length >= MAX_MATCH_IMAGE_ATTACHMENTS}
                                />
                            </label>
                        </div>

                        {formData.image_attachments.length > 0 ? (
                            <div className="space-y-3">
                                <p className="text-xs text-text-secondary">
                                    {formData.image_attachments.length}/{MAX_MATCH_IMAGE_ATTACHMENTS} ảnh
                                </p>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                    {formData.image_attachments.map((image, index) => (
                                    <div
                                        key={image.fileId}
                                        className="group relative aspect-square rounded-2xl overflow-hidden border border-accent border-opacity-10 bg-background"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => setPreviewImageIndex(index)}
                                            className="relative block w-full h-full"
                                            aria-label={`Xem ảnh ${image.fileName}`}
                                        >
                                            <Image
                                                src={image.url}
                                                alt={image.fileName}
                                                fill
                                                className="object-cover transition-transform duration-200 group-hover:scale-105"
                                            />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => removeImageAttachment(image.fileId)}
                                            className="absolute top-2 right-2 p-2 bg-surface/90 text-error rounded-xl opacity-0 group-hover:opacity-100 transition-all shadow-sm"
                                            aria-label="Xóa ảnh"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            <div className="rounded-2xl border border-dashed border-accent/30 bg-background/60 p-5 text-center text-sm text-text-secondary">
                                Chưa có ảnh nào cho trận đấu này.
                            </div>
                        )}
                    </section>
                </div>

                {/* Cột Phải: Người chơi & Điểm */}
                <div className="lg:col-span-2 space-y-6">
                    <section className="bg-surface p-8 rounded-3xl border border-accent border-opacity-10 shadow-sm space-y-6">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2 text-primary">
                                <Users size={20} />
                                <h2 className="font-bold text-lg">Người chơi & Điểm số</h2>
                            </div>
                            {selectedGame && (
                                <span className={cn(
                                    "text-xs font-bold px-2.5 py-1 rounded-full",
                                    formData.player_ids.length < selectedGame.min_players || formData.player_ids.length > selectedGame.max_players
                                        ? "bg-error/10 text-error"
                                        : "bg-success/10 text-success"
                                )}>
                                    {formData.player_ids.length} người chơi
                                </span>
                            )}
                        </div>

                        <div className="mb-6">
                            <label className="text-sm font-bold text-text-secondary ml-1 mb-2 block">Chọn danh sách người chơi</label>
                            <MultiSelect
                                options={users.map(u => ({ _id: u._id, name: u.name }))}
                                selectedIds={formData.player_ids}
                                onChange={handlePlayerChange}
                                placeholder="Tìm và chọn người tham gia..."
                                disabled={isEdit}
                            />
                            {isEdit && (
                                <p className="text-[10px] text-text-secondary mt-2 flex items-center gap-1 opacity-70">
                                    <Info size={10} />
                                    Không thể thay đổi người chơi khi đang chỉnh sửa kết quả.
                                </p>
                            )}
                        </div>

                        <ScoreTable
                            game={selectedGame}
                            playerScores={formData.player_scores}
                            winnerIds={formData.winner_ids}
                            users={users}
                            onScoreChange={handleScoreChange}
                            onFactionChange={handleFactionChange}
                            onToggleWinner={toggleWinner}
                            initialPlayersData={initialData?.players}
                        />
                    </section>

                    <div className="flex gap-4">
                        <button
                            type="button"
                            onClick={() => router.back()}
                            className="px-8 py-4 bg-surface text-text-primary border border-accent border-opacity-20 rounded-2xl font-bold hover:bg-accent/5 transition-all"
                        >
                            Hủy
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving}
                            className="flex-1 px-8 py-4 bg-primary text-white rounded-2xl font-bold shadow-xl shadow-primary/20 hover:bg-primary/90 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                            {isSaving ? (
                                <motion.div
                                    animate={{ rotate: 360 }}
                                    transition={{ repeat: Infinity, duration: 1 }}
                                    className="w-5 h-5 border-2 border-white border-t-transparent rounded-full"
                                />
                            ) : (
                                <>
                                    <Save size={20} />
                                    <span>Lưu trận đấu</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </form>
        {previewImageIndex !== null && (
            <ImagePreviewModal
                images={formData.image_attachments}
                initialIndex={previewImageIndex}
                onClose={() => setPreviewImageIndex(null)}
            />
        )}
        </>
    );
}
