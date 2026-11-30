/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { X, Check, Sparkles, Users, Clock, Tag, Library, Ban, AlertCircle, Edit3 } from "lucide-react";
import { BoardGame } from "@/services/board-game.service";
import { Category } from "@/services/category.service";

interface ApproveGameModalProps {
    isOpen: boolean;
    onClose: () => void;
    game: BoardGame | null;
    categories: Category[];
    onApprove: (gameId: string, updateData: Partial<BoardGame>) => Promise<void>;
    onReject: (gameId: string, reason: string) => Promise<void>;
}

export default function ApproveGameModal({
    isOpen,
    onClose,
    game,
    categories,
    onApprove,
    onReject,
}: ApproveGameModalProps) {
    const [mounted, setMounted] = useState(false);
    const [mode, setMode] = useState<"approve" | "reject">("approve");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [rejectionReason, setRejectionReason] = useState("");

    // Form data chuẩn hóa trước khi duyệt
    const [formData, setFormData] = useState({
        name: "",
        min_players: 2,
        max_players: 4,
        min_play_time: 15,
        max_play_time: 60,
        description: "",
        thumbnail_url: "",
        category_ids: [] as string[],
    });

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        if (isOpen && game) {
            setMode("approve");
            setRejectionReason("");
            const initialCatIds = (game.category_ids || [])
                .map((cat: any) => (typeof cat === "string" ? cat : cat?._id))
                .filter(Boolean);

            setFormData({
                name: game.name || "",
                min_players: game.min_players || 2,
                max_players: game.max_players || 4,
                min_play_time: game.min_play_time || 15,
                max_play_time: game.max_play_time || 60,
                description: game.description || "",
                thumbnail_url: game.thumbnail_url || "",
                category_ids: initialCatIds,
            });
            document.body.style.overflow = "hidden";
        } else {
            document.body.style.overflow = "unset";
        }
        return () => {
            document.body.style.overflow = "unset";
        };
    }, [isOpen, game]);

    if (!mounted || !isOpen || !game) return null;

    const toggleCategory = (catId: string) => {
        setFormData((prev) => ({
            ...prev,
            category_ids: prev.category_ids.includes(catId)
                ? prev.category_ids.filter((id) => id !== catId)
                : [...prev.category_ids, catId],
        }));
    };

    const handleConfirmApprove = async () => {
        if (!formData.name.trim()) return;
        setIsSubmitting(true);
        try {
            await onApprove(game._id, formData);
            onClose();
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleConfirmReject = async () => {
        if (!rejectionReason.trim()) return;
        setIsSubmitting(true);
        try {
            await onReject(game._id, rejectionReason.trim());
            onClose();
        } finally {
            setIsSubmitting(false);
        }
    };

    const groupName = game.created_by_group?.name || "Nhóm đề xuất";

    const modalContent = (
        <AnimatePresence>
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 bg-black/60 backdrop-blur-sm"
                    onClick={onClose}
                />

                <motion.div
                    initial={{ scale: 0.95, opacity: 0, y: 15 }}
                    animate={{ scale: 1, opacity: 1, y: 0 }}
                    exit={{ scale: 0.95, opacity: 0, y: 15 }}
                    transition={{ type: "spring", duration: 0.25 }}
                    className="relative w-full max-w-2xl bg-surface border border-accent border-opacity-10 rounded-2xl shadow-2xl overflow-hidden z-10 flex flex-col max-h-[90vh]"
                >
                    {/* Header */}
                    <div className="flex items-center justify-between p-5 border-b border-border bg-background/50">
                        <div className="flex items-center gap-2">
                            <div className={`p-2 rounded-xl ${mode === "approve" ? "bg-primary/10 text-primary" : "bg-red-500/10 text-red-500"}`}>
                                {mode === "approve" ? <Sparkles size={20} /> : <Ban size={20} />}
                            </div>
                            <div>
                                <h3 className="font-bold text-text-primary text-base">
                                    {mode === "approve" ? "Phê Duyệt Board Game Vào Thư Viện Tổng" : "Từ Chối Phê Duyệt Board Game"}
                                </h3>
                                <p className="text-text-secondary text-xs">
                                    Đề xuất từ CLB: <span className="font-semibold text-text-primary">{groupName}</span>
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={onClose}
                            className="p-2 text-text-secondary hover:text-text-primary hover:bg-black/5 dark:hover:bg-white/5 rounded-xl transition-all"
                            aria-label="Đóng"
                        >
                            <X size={18} />
                        </button>
                    </div>

                    {/* Body */}
                    <div className="p-5 overflow-y-auto space-y-5">
                        {/* Mode Selector */}
                        <div className="flex items-center gap-2 p-1 bg-background rounded-xl border border-border">
                            <button
                                type="button"
                                onClick={() => setMode("approve")}
                                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                                    mode === "approve"
                                        ? "bg-primary text-white shadow-sm"
                                        : "text-text-secondary hover:text-text-primary"
                                }`}
                            >
                                <Check size={14} />
                                <span>Chuẩn hóa & Phê duyệt</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setMode("reject")}
                                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                                    mode === "reject"
                                        ? "bg-red-500 text-white shadow-sm"
                                        : "text-text-secondary hover:text-red-500"
                                }`}
                            >
                                <Ban size={14} />
                                <span>Từ chối yêu cầu</span>
                            </button>
                        </div>

                        {mode === "approve" ? (
                            <>
                                {/* Form Chuẩn Hóa */}
                                <div className="space-y-4">
                                    <div>
                                        <label className="text-xs font-bold text-text-secondary block mb-1">
                                            Tên Board Game (Đã chuẩn hóa) *
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.name}
                                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                            className="w-full px-3.5 py-2.5 rounded-xl bg-background border border-border text-sm text-text-primary font-medium focus:outline-none focus:border-primary transition-colors"
                                            placeholder="Tên game chuẩn..."
                                            required
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                        <div>
                                            <label className="text-xs font-bold text-text-secondary block mb-1">Min Players</label>
                                            <input
                                                type="number"
                                                min={1}
                                                value={formData.min_players}
                                                onChange={(e) => setFormData({ ...formData, min_players: parseInt(e.target.value) || 1 })}
                                                className="w-full px-3 py-2 rounded-xl bg-background border border-border text-sm text-text-primary text-center"
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-bold text-text-secondary block mb-1">Max Players</label>
                                            <input
                                                type="number"
                                                min={1}
                                                value={formData.max_players}
                                                onChange={(e) => setFormData({ ...formData, max_players: parseInt(e.target.value) || 1 })}
                                                className="w-full px-3 py-2 rounded-xl bg-background border border-border text-sm text-text-primary text-center"
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-bold text-text-secondary block mb-1">Min Time (phút)</label>
                                            <input
                                                type="number"
                                                min={0}
                                                value={formData.min_play_time}
                                                onChange={(e) => setFormData({ ...formData, min_play_time: parseInt(e.target.value) || 0 })}
                                                className="w-full px-3 py-2 rounded-xl bg-background border border-border text-sm text-text-primary text-center"
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-bold text-text-secondary block mb-1">Max Time (phút)</label>
                                            <input
                                                type="number"
                                                min={0}
                                                value={formData.max_play_time}
                                                onChange={(e) => setFormData({ ...formData, max_play_time: parseInt(e.target.value) || 0 })}
                                                className="w-full px-3 py-2 rounded-xl bg-background border border-border text-sm text-text-primary text-center"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="text-xs font-bold text-text-secondary block mb-1">Ảnh đại diện URL (Thumbnail)</label>
                                        <input
                                            type="text"
                                            value={formData.thumbnail_url}
                                            onChange={(e) => setFormData({ ...formData, thumbnail_url: e.target.value })}
                                            className="w-full px-3.5 py-2.5 rounded-xl bg-background border border-border text-sm text-text-primary font-medium focus:outline-none focus:border-primary transition-colors"
                                            placeholder="https://..."
                                        />
                                    </div>

                                    <div>
                                        <label className="text-xs font-bold text-text-secondary block mb-1">Mô tả tóm tắt</label>
                                        <textarea
                                            rows={2}
                                            value={formData.description}
                                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                            className="w-full px-3.5 py-2 rounded-xl bg-background border border-border text-xs text-text-primary font-medium focus:outline-none focus:border-primary transition-colors"
                                            placeholder="Mô tả game..."
                                        />
                                    </div>

                                    {/* Gắn Thể Loại */}
                                    <div className="space-y-1.5">
                                        <label className="flex items-center gap-1.5 text-xs font-bold text-text-primary uppercase tracking-wider">
                                            <Tag size={13} className="text-primary" />
                                            Gắn Thể Loại Cho Game
                                        </label>
                                        <div className="flex flex-wrap gap-1.5 pt-1 max-h-32 overflow-y-auto">
                                            {categories.map((cat) => {
                                                const isSelected = formData.category_ids.includes(cat._id);
                                                return (
                                                    <button
                                                        key={cat._id}
                                                        type="button"
                                                        onClick={() => toggleCategory(cat._id)}
                                                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all flex items-center gap-1 border ${
                                                            isSelected
                                                                ? "bg-primary text-white border-primary shadow-sm"
                                                                : "bg-surface hover:bg-black/5 dark:hover:bg-white/5 border-border text-text-secondary"
                                                        }`}
                                                    >
                                                        {isSelected && <Check size={11} strokeWidth={3} />}
                                                        <span>{cat.name}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>

                                {/* Thông báo quyền lợi */}
                                <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 text-xs text-text-secondary leading-relaxed">
                                    💡 Sau khi phê duyệt, game này sẽ tự động chuyển sang trạng thái{" "}
                                    <strong className="text-primary">APPROVED</strong>, công khai lên Thư viện tổng (
                                    <code>is_public = true</code>) và tự động gán vào Tủ game CLB Homefun.
                                </div>
                            </>
                        ) : (
                            /* Mode Từ Chối */
                            <div className="space-y-4">
                                <div className="p-4 rounded-xl bg-red-500/5 border border-red-500/20 flex items-start gap-3">
                                    <AlertCircle className="text-red-500 shrink-0 mt-0.5" size={18} />
                                    <div className="text-xs text-text-secondary leading-relaxed">
                                        Khi từ chối, game sẽ giữ trạng thái <strong className="text-red-500">REJECTED</strong> và không xuất hiện trên Thư viện tổng. Nhóm đề xuất sẽ xem được lý do từ chối để chỉnh sửa lại.
                                    </div>
                                </div>

                                <div>
                                    <label className="text-xs font-bold text-text-secondary block mb-1.5">
                                        Lý do từ chối (Bắt buộc) *
                                    </label>
                                    <textarea
                                        rows={4}
                                        value={rejectionReason}
                                        onChange={(e) => setRejectionReason(e.target.value)}
                                        className="w-full px-3.5 py-2.5 rounded-xl bg-background border border-border text-sm text-text-primary focus:outline-none focus:border-red-500 transition-colors"
                                        placeholder="Ví dụ: Tên game bị trùng lặp, thiếu thông tin cột tính điểm, hình ảnh vi phạm bản quyền..."
                                        required
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Footer */}
                    <div className="flex items-center justify-end gap-3 p-4 border-t border-border bg-background/50">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isSubmitting}
                            className="px-4 py-2.5 rounded-xl text-sm font-bold text-text-secondary hover:bg-black/5 dark:hover:bg-white/5 transition-all"
                        >
                            Đóng
                        </button>

                        {mode === "approve" ? (
                            <button
                                type="button"
                                onClick={handleConfirmApprove}
                                disabled={isSubmitting || !formData.name.trim()}
                                className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl text-sm font-bold shadow-md shadow-primary/25 hover:bg-primary/90 transition-all disabled:opacity-50"
                            >
                                <Check size={16} strokeWidth={2.5} />
                                <span>{isSubmitting ? "Đang lưu..." : "Phê duyệt & Đưa vào Thư viện"}</span>
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={handleConfirmReject}
                                disabled={isSubmitting || !rejectionReason.trim()}
                                className="flex items-center gap-2 px-5 py-2.5 bg-red-500 text-white rounded-xl text-sm font-bold shadow-md shadow-red-500/25 hover:bg-red-600 transition-all disabled:opacity-50"
                            >
                                <Ban size={16} strokeWidth={2.5} />
                                <span>{isSubmitting ? "Đang xử lý..." : "Xác nhận từ chối"}</span>
                            </button>
                        )}
                    </div>
                </motion.div>
            </div>
        </AnimatePresence>
    );

    return createPortal(modalContent, document.body);
}
