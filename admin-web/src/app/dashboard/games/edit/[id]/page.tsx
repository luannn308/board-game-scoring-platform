"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
    ArrowLeft,
    Save,
    Plus,
    Trash2,
    Upload,
    Gamepad2,
    Info,
    Layout,
    AlertCircle,
    Columns,
    Hash,
    Trophy,
    Shield,
    Palette,
    X,
    Image as ImageIcon,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useCallback } from "react";
import { boardGameService, ScoreColumn, BoardGame, Faction } from "@/services/board-game.service";
import { categoryService, Category } from "@/services/category.service";
import { uploadService } from "@/services/upload.service";
import { MultiSelect } from "@/components/ui/MultiSelect";
import { toast } from "sonner";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { toSnakeKey } from "@/utils/format";

export default function EditGamePage({ params }: { params: { id: string } }) {
    const router = useRouter();
    const { id } = params;

    const [categories, setCategories] = useState<Category[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadingCols, setUploadingCols] = useState<{ [key: string]: boolean }>({});
    const [uploadingFactions, setUploadingFactions] = useState<{ [key: string]: boolean }>({});
    const [confirmDelete, setConfirmDelete] = useState<{ 
        isOpen: boolean; 
        target: "column" | "game" | null; 
        id: string | null 
    }>({
        isOpen: false,
        target: null,
        id: null,
    });
    const [error, setError] = useState("");

    const [formData, setFormData] = useState({
        name: "",
        description: "",
        min_players: 2,
        max_players: 4,
        min_play_time: 30,
        max_play_time: 60,
        scoring_type: "COLUMN_BASED",
        thumbnail_url: "",
        category_ids: [] as string[],
        score_columns: [] as ScoreColumn[],
        factions: [] as Faction[],
    });

    const [previewImage, setPreviewImage] = useState<string | null>(null);

    const fetchInitialData = useCallback(async () => {
        try {
            setIsLoading(true);
            const [cats, gameRes] = await Promise.all([
                categoryService.getAll(),
                boardGameService.getBoardGameById(id),
            ]);

            setCategories(cats);
            const game = gameRes.data as BoardGame;

            setFormData({
                name: game.name,
                description: game.description || "",
                min_players: game.min_players,
                max_players: game.max_players,
                min_play_time: game.min_play_time || 0,
                max_play_time: game.max_play_time || 0,
                scoring_type: game.scoring_type,
                thumbnail_url: game.thumbnail_url || "",
                category_ids: (game as any).category_ids?.map((c: any) => c._id || c) || [],
                score_columns: game.score_columns || [],
                factions: game.factions || [],
            });

            if (game.thumbnail_url) {
                setPreviewImage(game.thumbnail_url);
            }
        } catch (err) {
            setError("Không thể tải dữ liệu game");
        } finally {
            setIsLoading(false);
        }
    }, [id]);

    useEffect(() => {
        fetchInitialData();
    }, [fetchInitialData]);

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onloadend = () => {
            setPreviewImage(reader.result as string);
        };
        reader.readAsDataURL(file);

        try {
            setIsUploading(true);
            const res = await uploadService.uploadImage(file, 'boardgames');
            if (res.success) {
                setFormData((prev) => ({
                    ...prev,
                    thumbnail_url: res.data.url,
                }));
            }
        } catch (err) {
            toast.error("Tải ảnh lên thất bại");
        } finally {
            setIsUploading(false);
        }
    };

    const handleColumnIconUpload = async (colId: string, file: File) => {
        try {
            setUploadingCols((prev) => ({ ...prev, [colId]: true }));
            const res = await uploadService.uploadImage(file, 'icons');
            if (res.success) {
                updateScoreColumn(colId, { icon_url: res.data.url });
            }
        } catch (err) {
            toast.error("Tải ảnh icon thất bại");
        } finally {
            setUploadingCols((prev) => ({ ...prev, [colId]: false }));
        }
    };

    const addScoreColumn = () => {
        const newCol: ScoreColumn = {
            id: `col_${Date.now()}`,
            name: "",
        };
        setFormData((prev) => ({
            ...prev,
            score_columns: [...prev.score_columns, newCol],
        }));
    };

    const removeScoreColumn = (id: string) => {
        setConfirmDelete({ isOpen: true, target: "column", id });
    };

    const handleConfirmDelete = async () => {
        const { target, id: targetId } = confirmDelete;
        
        if (target === "column" && targetId) {
            setFormData((prev) => ({
                ...prev,
                score_columns: prev.score_columns.filter((col) => col.id !== targetId),
            }));
            setConfirmDelete({ isOpen: false, target: null, id: null });
        } else if (target === "game") {
            try {
                setConfirmDelete({ isOpen: false, target: null, id: null });
                setIsSaving(true);
                await boardGameService.deleteBoardGame(id);
                toast.success("Xóa Board Game thành công");
                router.push("/dashboard/games");
            } catch (err) {
                // Lỗi API đã được interceptor xử lý
                setIsSaving(false);
            }
        }
    };

    const updateScoreColumn = (id: string, updates: Partial<ScoreColumn>) => {
        setFormData((prev) => ({
            ...prev,
            score_columns: prev.score_columns.map((col) => (col.id === id ? { ...col, ...updates } : col)),
        }));
    };

    const DEFAULT_FACTION_COLORS = [
        "#E11D48", // Rose
        "#2563EB", // Blue
        "#16A34A", // Green
        "#D97706", // Amber
        "#7C3AED", // Violet
        "#EA580C", // Orange
        "#0D9488", // Teal
        "#4B5563", // Gray
    ];

    const addFaction = () => {
        const nextColor = DEFAULT_FACTION_COLORS[(formData.factions?.length || 0) % DEFAULT_FACTION_COLORS.length];
        const newFaction: Faction = {
            id: `faction_${Date.now()}`,
            name: "",
            color: nextColor,
        };
        setFormData((prev) => ({
            ...prev,
            factions: [...(prev.factions || []), newFaction],
        }));
    };

    const removeFaction = (id: string) => {
        setFormData((prev) => ({
            ...prev,
            factions: (prev.factions || []).filter((f) => f.id !== id),
        }));
    };

    const updateFaction = (index: number, updates: Partial<Faction>) => {
        setFormData((prev) => {
            const list = [...(prev.factions || [])];
            const current = list[index];
            if (!current) return prev;
            const nextName = updates.name !== undefined ? updates.name : current.name;
            const autoId = toSnakeKey(nextName);
            list[index] = {
                ...current,
                ...updates,
                id: autoId || current.id,
            };
            return { ...prev, factions: list };
        });
    };

    const handleFactionIconUpload = async (index: number, file: File) => {
        try {
            setUploadingFactions((prev) => ({ ...prev, [index]: true }));
            const res = await uploadService.uploadImage(file, "icons");
            if (res.success) {
                updateFaction(index, { icon_url: res.data.url });
            }
        } catch (err) {
            toast.error("Tải ảnh icon phe thất bại");
        } finally {
            setUploadingFactions((prev) => ({ ...prev, [index]: false }));
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (formData.scoring_type === "COLUMN_BASED" && formData.score_columns.length === 0) {
            toast.error("Vui lòng thêm ít nhất một cột tính điểm");
            return;
        }
        if (formData.scoring_type === "TOTAL_SCORE_ONLY" && !formData.score_columns[0]?.name) {
            toast.error("Vui lòng nhập tên cho cột điểm tổng");
            return;
        }

        // Lọc các phe có tên hợp lệ
        const cleanedFactions = (formData.factions || [])
            .map((f) => ({
                id: toSnakeKey(f.name) || f.id,
                name: f.name.trim(),
                icon_url: f.icon_url,
                color: f.color,
            }))
            .filter((f) => f.name.length > 0);

        try {
            setIsSaving(true);
            await boardGameService.updateBoardGame(id, {
                ...formData,
                factions: cleanedFactions,
            } as BoardGame);
            toast.success("Cập nhật Board Game thành công");
            router.push("/dashboard/games");
        } catch (err: any) {
            // Lỗi API đã được interceptor xử lý hiển thị toast
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = () => {
        setConfirmDelete({ isOpen: true, target: "game", id: null });
    };

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
                <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 1 }}
                    className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full"
                />
                <p className="text-text-secondary font-medium animate-pulse">Đang tải dữ liệu game...</p>
            </div>
        );
    }

    return (
        <div className="max-w-4xl mx-auto space-y-8 pb-20">
            {/* Header */}
            <div className="flex items-center justify-between">
                <Link
                    href="/dashboard/games"
                    className="flex items-center gap-2 text-text-secondary hover:text-primary transition-colors"
                >
                    <ArrowLeft size={20} />
                    <span className="font-medium">Quay lại</span>
                </Link>
                <div className="flex items-center gap-4">
                    <button
                        onClick={handleDelete}
                        className="p-3 text-error hover:bg-error/10 rounded-xl transition-colors"
                        title="Xóa game"
                    >
                        <Trash2 size={20} />
                    </button>
                    <h1 className="text-2xl font-bold text-text-primary">Chỉnh sửa Board Game</h1>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-8">
                {error && (
                    <div className="p-4 bg-error/10 border border-error/20 rounded-2xl text-error flex items-center gap-3">
                        <AlertCircle size={20} />
                        <p className="font-medium">{error}</p>
                    </div>
                )}

                {/* Basic Info */}
                <section className="bg-surface p-8 rounded-3xl border border-accent border-opacity-10 shadow-sm space-y-6">
                    <div className="flex items-center gap-2 mb-2">
                        <Info className="text-primary" size={20} />
                        <h2 className="text-lg font-bold text-text-primary">Thông tin cơ bản</h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                        <div className="flex flex-col gap-2">
                            <label className="text-sm font-bold text-text-secondary ml-1">Tên Board Game *</label>
                            <input
                                type="text"
                                required
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                className="w-full px-4 py-3 bg-background border border-accent border-opacity-20 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all shadow-sm"
                            />
                        </div>

                        <div className="flex flex-col gap-2">
                            <label className="text-sm font-bold text-text-secondary ml-1">Thể loại</label>
                            <MultiSelect
                                options={categories}
                                selectedIds={formData.category_ids}
                                onChange={(ids) => setFormData({ ...formData, category_ids: ids })}
                                placeholder="Chọn thể loại cho game..."
                            />
                        </div>

                        <div className="md:col-span-2 flex flex-col gap-2">
                            <label className="text-sm font-bold text-text-secondary ml-1">Mô tả ngắn</label>
                            <textarea
                                rows={3}
                                value={formData.description}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                className="w-full px-4 py-3 bg-background border border-accent border-opacity-20 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all resize-none shadow-sm"
                            />
                        </div>

                        <div className="flex flex-col gap-2">
                            <label className="text-sm font-bold text-text-secondary ml-1">Số người chơi</label>
                            <div className="flex items-center gap-3">
                                <input
                                    type="number"
                                    min={1}
                                    value={formData.min_players}
                                    onChange={(e) =>
                                        setFormData({ ...formData, min_players: parseInt(e.target.value) })
                                    }
                                    className="w-full px-4 py-3 bg-background border border-accent border-opacity-20 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-center shadow-sm"
                                />
                                <span className="text-text-secondary font-bold">đến</span>
                                <input
                                    type="number"
                                    min={1}
                                    value={formData.max_players}
                                    onChange={(e) =>
                                        setFormData({ ...formData, max_players: parseInt(e.target.value) })
                                    }
                                    className="w-full px-4 py-3 bg-background border border-accent border-opacity-20 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-center shadow-sm"
                                />
                            </div>
                        </div>

                        <div className="flex flex-col gap-2">
                            <label className="text-sm font-bold text-text-secondary ml-1">Thời gian chơi (phút)</label>
                            <div className="flex items-center gap-3">
                                <input
                                    type="number"
                                    min={0}
                                    value={formData.min_play_time}
                                    onChange={(e) =>
                                        setFormData({ ...formData, min_play_time: parseInt(e.target.value) })
                                    }
                                    className="w-full px-4 py-3 bg-background border border-accent border-opacity-20 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-center shadow-sm"
                                />
                                <span className="text-text-secondary font-bold">đến</span>
                                <input
                                    type="number"
                                    min={0}
                                    value={formData.max_play_time}
                                    onChange={(e) =>
                                        setFormData({ ...formData, max_play_time: parseInt(e.target.value) })
                                    }
                                    className="w-full px-4 py-3 bg-background border border-accent border-opacity-20 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-center shadow-sm"
                                />
                            </div>
                        </div>
                    </div>
                </section>

                {/* Media */}
                <section className="bg-surface p-8 rounded-3xl border border-accent border-opacity-10 shadow-sm space-y-6">
                    <div className="flex items-center gap-2 mb-2">
                        <Gamepad2 className="text-primary" size={20} />
                        <h2 className="text-lg font-bold text-text-primary">Hình ảnh & Media</h2>
                    </div>

                    <div className="flex flex-col md:flex-row gap-8 items-center">
                        <div className="w-full md:w-64 h-40 bg-background border-2 border-dashed border-accent border-opacity-20 rounded-2xl overflow-hidden flex items-center justify-center relative group">
                            {previewImage ? (
                                <>
                                    <Image src={previewImage} alt="Preview" fill className="object-cover" />
                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                        <label className="cursor-pointer p-3 bg-white/20 backdrop-blur-md rounded-xl text-white">
                                            <Upload size={20} />
                                            <input
                                                type="file"
                                                accept="image/*"
                                                className="hidden"
                                                onChange={handleImageUpload}
                                            />
                                        </label>
                                    </div>
                                </>
                            ) : (
                                <label className="w-full h-full flex flex-col items-center justify-center cursor-pointer hover:bg-accent/5 transition-colors">
                                    <Upload size={32} className="text-accent opacity-50 mb-2" />
                                    <span className="text-xs font-bold text-text-secondary">Thay đổi ảnh</span>
                                    <input
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={handleImageUpload}
                                    />
                                </label>
                            )}
                            {isUploading && (
                                <div className="absolute inset-0 bg-background/60 backdrop-blur-sm flex items-center justify-center">
                                    <motion.div
                                        animate={{ rotate: 360 }}
                                        transition={{ repeat: Infinity, duration: 1 }}
                                        className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full"
                                    />
                                </div>
                            )}
                        </div>
                    </div>
                </section>

                {/* Scoring System */}
                <section className="bg-surface p-8 rounded-3xl border border-accent border-opacity-10 shadow-sm space-y-6">
                    <div className="flex items-center gap-2 mb-2">
                        <Layout className="text-primary" size={20} />
                        <h2 className="text-lg font-bold text-text-primary">Hệ thống tính điểm</h2>
                    </div>
                    <p className="text-xs text-text-secondary">
                        Không thể thay đổi loại tính điểm sau khi board game đã được tạo.
                    </p>

                    <div className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {[
                                {
                                    id: "COLUMN_BASED",
                                    name: "Tính theo cột",
                                    desc: "Nhiều loại điểm cộng lại",
                                    icon: Columns,
                                },
                                {
                                    id: "TOTAL_SCORE_ONLY",
                                    name: "Nhập tổng điểm",
                                    desc: "Chỉ nhập một con số cuối",
                                    icon: Hash,
                                },
                                {
                                    id: "WINNER_ONLY",
                                    name: "Chỉ chọn người thắng",
                                    desc: "Không cần nhập điểm số",
                                    icon: Trophy,
                                },
                            ].map((type) => (
                                <label
                                    key={type.id}
                                    className={`p-5 rounded-2xl border-2 transition-all cursor-not-allowed flex flex-col items-center text-center gap-3 opacity-70 ${formData.scoring_type === type.id ? "border-primary bg-primary/5 shadow-md shadow-primary/5" : "border-accent border-opacity-10"}`}
                                >
                                    <input
                                        type="radio"
                                        name="scoring_type"
                                        className="hidden"
                                        checked={formData.scoring_type === type.id}
                                        disabled
                                        readOnly
                                    />
                                    <div
                                        className={`p-3 rounded-xl transition-all ${formData.scoring_type === type.id ? "bg-primary text-white" : "bg-accent/10 text-text-secondary"}`}
                                    >
                                        <type.icon size={24} />
                                    </div>
                                    <div>
                                        <p
                                            className={`font-bold text-sm ${formData.scoring_type === type.id ? "text-primary" : "text-text-primary"}`}
                                        >
                                            {type.name}
                                        </p>
                                        <p className="text-[10px] text-text-secondary mt-1">{type.desc}</p>
                                    </div>
                                </label>
                            ))}
                        </div>

                        <AnimatePresence>
                            {formData.scoring_type === "COLUMN_BASED" && (
                                <motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: "auto", opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    className="space-y-4 pt-4 border-t border-accent border-opacity-10"
                                >
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-sm font-bold text-text-primary">Cấu trúc bảng điểm</h3>
                                        <button
                                            type="button"
                                            onClick={addScoreColumn}
                                            className="text-xs font-bold text-primary flex items-center gap-1 hover:underline"
                                        >
                                            <Plus size={14} /> Thêm cột điểm
                                        </button>
                                    </div>
                                    <div className="space-y-3">
                                        {formData.score_columns.map((col, index) => (
                                            <div key={index} className="flex items-center gap-3">

                                                <div className="flex flex-col gap-1">
                                                    <div className="relative group">
                                                        <label
                                                            className={`w-10 h-10 rounded-xl border-2 border-dashed border-accent border-opacity-20 flex items-center justify-center cursor-pointer overflow-hidden transition-all hover:border-primary/50 ${col.icon_url ? "border-solid border-opacity-100 border-primary/20" : ""}`}
                                                        >
                                                            {col.icon_url ? (
                                                                <Image
                                                                    src={col.icon_url}
                                                                    alt="Icon"
                                                                    fill
                                                                    className="object-cover"
                                                                />
                                                            ) : (
                                                                <ImageIcon
                                                                    size={16}
                                                                    className="text-text-secondary opacity-40"
                                                                />
                                                            )}
                                                            <input
                                                                type="file"
                                                                accept="image/*"
                                                                className="hidden"
                                                                onChange={(e) =>
                                                                    e.target.files?.[0] &&
                                                                    handleColumnIconUpload(col.id, e.target.files[0])
                                                                }
                                                            />

                                                            {uploadingCols[col.id] && (
                                                                <div className="absolute inset-0 bg-background/60 backdrop-blur-sm flex items-center justify-center">
                                                                    <motion.div
                                                                        animate={{ rotate: 360 }}
                                                                        transition={{ repeat: Infinity, duration: 1 }}
                                                                        className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full"
                                                                    />
                                                                </div>
                                                            )}
                                                        </label>
                                                    </div>
                                                </div>

                                                <div className="flex-1 flex flex-col gap-1">
                                                    <input
                                                        type="text"
                                                        placeholder="Tên cột (VD: Điểm tài nguyên...)"
                                                        value={col.name}
                                                        onChange={(e) => {
                                                            updateScoreColumn(col.id, { 
                                                                name: e.target.value,
                                                            });
                                                        }}
                                                        className="w-full px-4 py-2 bg-background border border-accent border-opacity-20 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all h-10 text-sm shadow-sm"
                                                    />
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => removeScoreColumn(col.id)}
                                                    className="p-2 text-text-secondary hover:text-error transition-colors"
                                                >
                                                    <Trash2 size={18} />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </motion.div>
                            )}

                            {formData.scoring_type === "TOTAL_SCORE_ONLY" && (
                                <motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: "auto", opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    className="space-y-4 pt-4 border-t border-accent border-opacity-10"
                                >
                                    <div className="flex flex-col gap-2">
                                        <h3 className="text-sm font-bold text-text-primary">
                                            Tên đại diện cho điểm số
                                        </h3>
                                        <div className="flex items-center gap-3 bg-accent/5 p-4 rounded-2xl border border-accent/10">

                                            <div className="relative group">
                                                <label
                                                    className={`w-12 h-12 rounded-xl border-2 border-dashed border-accent border-opacity-20 flex items-center justify-center cursor-pointer overflow-hidden transition-all hover:border-primary/50 ${formData.score_columns[0]?.icon_url ? "border-solid border-opacity-100 border-primary/20" : ""}`}
                                                >
                                                    {formData.score_columns[0]?.icon_url ? (
                                                        <Image
                                                            src={formData.score_columns[0].icon_url}
                                                            alt="Icon"
                                                            fill
                                                            className="object-cover"
                                                        />
                                                    ) : (
                                                        <ImageIcon
                                                            size={20}
                                                            className="text-text-secondary opacity-40"
                                                        />
                                                    )}
                                                    <input
                                                        type="file"
                                                        accept="image/*"
                                                        className="hidden"
                                                        onChange={(e) => {
                                                            const file = e.target.files?.[0];
                                                            if (!file) return;

                                                            let colId = formData.score_columns[0]?.id;
                                                            if (!colId) {
                                                                colId = `col_${Date.now()}`;
                                                                setFormData((prev) => ({
                                                                    ...prev,
                                                                    score_columns: [
                                                                        { id: colId, name: "", icon_url: "" },
                                                                    ],
                                                                }));
                                                            }
                                                            handleColumnIconUpload(colId, file);
                                                        }}
                                                    />

                                                    {formData.score_columns[0] &&
                                                        uploadingCols[formData.score_columns[0].id] && (
                                                            <div className="absolute inset-0 bg-background/60 backdrop-blur-sm flex items-center justify-center">
                                                                <motion.div
                                                                    animate={{ rotate: 360 }}
                                                                    transition={{ repeat: Infinity, duration: 1 }}
                                                                    className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full"
                                                                />
                                                            </div>
                                                        )}
                                                </label>
                                            </div>

                                            <input
                                                type="text"
                                                placeholder="Tên đại diện (VD: Tổng điểm, VP...)"
                                                value={formData.score_columns[0]?.name || ""}
                                                onChange={(e) => {
                                                    const newName = e.target.value;

                                                    if (formData.score_columns.length === 0) {
                                                        const tempId = `col_${Date.now()}`;
                                                        setFormData({
                                                            ...formData,
                                                            score_columns: [
                                                                { 
                                                                    id: tempId, 
                                                                    name: newName,
                                                                    icon_url: "" 
                                                                },
                                                            ],
                                                        });
                                                    } else {
                                                        updateScoreColumn(formData.score_columns[0].id, {
                                                            name: newName,
                                                        });
                                                    }
                                                }}
                                                className="flex-1 px-4 py-3 bg-background border border-accent border-opacity-20 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all shadow-sm text-sm"
                                            />
                                        </div>
                                        <p className="text-[10px] text-text-secondary italic ml-1 mt-2">
                                            Đây là tên sẽ hiển thị trên tiêu đề của cột nhập điểm duy nhất.
                                        </p>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </section>

                {/* Factions Section (Danh sách phe / nhân vật) */}
                <section className="bg-surface p-8 rounded-3xl border border-accent border-opacity-10 shadow-sm space-y-6">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Shield className="text-primary" size={20} />
                            <div>
                                <h2 className="text-lg font-bold text-text-primary">Phe / Tộc / Nhân vật (Tùy chọn)</h2>
                                <p className="text-xs text-text-secondary mt-0.5">
                                    Dành cho game có chọn phe hoặc nhân vật (Root, Scythe, Unmatched...). Bỏ trống nếu game không có phe.
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={addFaction}
                            className="flex items-center gap-1.5 px-4 py-2 bg-primary/10 text-primary hover:bg-primary/20 rounded-xl font-bold text-xs transition-all"
                        >
                            <Plus size={16} />
                            <span>Thêm phe</span>
                        </button>
                    </div>

                    <div className="space-y-3">
                        {formData.factions && formData.factions.length > 0 ? (
                            formData.factions.map((faction, idx) => (
                                <motion.div
                                    key={faction.id || idx}
                                    initial={{ x: -20, opacity: 0 }}
                                    animate={{ x: 0, opacity: 1 }}
                                    className="flex items-center gap-3"
                                >
                                    {/* Số thứ tự */}
                                    <div className="w-8 h-8 rounded-lg bg-background flex items-center justify-center text-text-secondary font-bold text-xs shrink-0">
                                        {idx + 1}
                                    </div>

                                    {/* Icon uploader */}
                                    <div className="relative group shrink-0">
                                        <label
                                            title="Tải lên icon đại diện"
                                            className={`w-10 h-10 rounded-xl border-2 border-dashed border-accent border-opacity-20 flex items-center justify-center cursor-pointer overflow-hidden transition-all hover:border-primary/50 ${
                                                faction.icon_url ? "border-solid border-opacity-100 border-primary/20" : ""
                                            }`}
                                        >
                                            {faction.icon_url ? (
                                                <Image src={faction.icon_url} alt="Icon" fill className="object-cover" />
                                            ) : (
                                                <ImageIcon size={18} className="text-text-secondary opacity-40" />
                                            )}
                                            <input
                                                type="file"
                                                accept="image/*"
                                                className="hidden"
                                                onChange={(e) => {
                                                    const file = e.target.files?.[0];
                                                    if (file) handleFactionIconUpload(idx, file);
                                                }}
                                            />
                                            {uploadingFactions[idx] && (
                                                <div className="absolute inset-0 bg-background/60 backdrop-blur-sm flex items-center justify-center">
                                                    <motion.div
                                                        animate={{ rotate: 360 }}
                                                        transition={{ repeat: Infinity, duration: 1 }}
                                                        className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full"
                                                    />
                                                </div>
                                            )}
                                        </label>
                                    </div>

                                    {/* Bảng chọn màu (Color picker) */}
                                    <div className="relative group shrink-0">
                                        <label
                                            title={faction.color ? `Màu phe: ${faction.color} (Bấm để đổi)` : "Bấm để chọn màu cho phe"}
                                            className={`w-10 h-10 rounded-xl border-2 flex items-center justify-center cursor-pointer overflow-hidden transition-all hover:scale-105 shadow-sm relative group ${
                                                faction.color
                                                    ? "border-accent/20"
                                                    : "border-dashed border-accent/30 bg-background/50 hover:border-primary/50"
                                            }`}
                                            style={faction.color ? { backgroundColor: faction.color } : undefined}
                                        >
                                            <input
                                                type="color"
                                                value={faction.color || "#C17A3C"}
                                                onChange={(e) => updateFaction(idx, { color: e.target.value })}
                                                className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                                            />
                                            <Palette
                                                size={16}
                                                className={`transition-opacity pointer-events-none ${
                                                    faction.color
                                                        ? "text-white drop-shadow-md opacity-80 group-hover:opacity-100"
                                                        : "text-text-secondary opacity-40 group-hover:opacity-75"
                                                }`}
                                            />
                                        </label>

                                        {/* Nút xóa màu */}
                                        {faction.color && (
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    updateFaction(idx, { color: "" });
                                                }}
                                                title="Xóa màu phe"
                                                className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-surface border border-accent/30 rounded-full flex items-center justify-center text-text-secondary hover:bg-error hover:text-white hover:border-error transition-all shadow-sm z-10"
                                            >
                                                <X size={10} />
                                            </button>
                                        )}
                                    </div>

                                    {/* Input tên phe & mã key */}
                                    <div className="flex-1 flex items-center gap-2 min-w-0">
                                        <input
                                            type="text"
                                            placeholder="Tên phe (VD: Duke Leto, Harkonnen...)"
                                            value={faction.name}
                                            onChange={(e) => updateFaction(idx, { name: e.target.value })}
                                            className="w-full px-4 py-2 bg-background border border-accent border-opacity-20 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all h-10 text-sm shadow-sm"
                                        />
                                        <code
                                            title={`Mã ID: ${toSnakeKey(faction.name) || "chua_nhap"}`}
                                            className="hidden md:inline-block px-2 py-1.5 rounded-lg bg-background border border-accent/15 text-primary font-mono text-[11px] shrink-0 truncate max-w-[130px]"
                                        >
                                            {toSnakeKey(faction.name) || "key"}
                                        </code>
                                    </div>

                                    {/* Nút xóa */}
                                    <button
                                        type="button"
                                        onClick={() => removeFaction(faction.id)}
                                        className="p-2 text-text-secondary hover:text-error transition-colors shrink-0"
                                        title="Xóa phe này"
                                    >
                                        <Trash2 size={18} />
                                    </button>
                                </motion.div>
                            ))
                        ) : (
                            <p className="text-center py-6 text-sm text-text-secondary italic bg-background rounded-2xl border border-dashed border-accent border-opacity-20">
                                Game này chưa cấu hình phe nào. Nhấn &quot;Thêm phe&quot; nếu muốn người chơi chọn phe khi tạo trận.
                            </p>
                        )}
                    </div>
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
                                <span>Lưu thay đổi</span>
                            </>
                        )}
                    </button>
                </div>
            </form>

            <ConfirmDialog
                isOpen={confirmDelete.isOpen}
                title={confirmDelete.target === "game" ? "Xác nhận xóa Game" : "Xác nhận xóa cột"}
                message={
                    confirmDelete.target === "game" 
                        ? "Bạn có chắc chắn muốn xóa Board Game này khỏi hệ thống? Mọi dữ liệu liên quan sẽ bị mất." 
                        : "Bạn có chắc chắn muốn xóa cột điểm này không? Hành động này không thể hoàn tác."
                }
                confirmText="Xóa ngay"
                cancelText="Hủy bỏ"
                onConfirm={handleConfirmDelete}
                onCancel={() => setConfirmDelete({ isOpen: false, target: null, id: null })}
                type="danger"
            />
        </div>
    );
}
