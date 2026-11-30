import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { AlertCircle, X } from "lucide-react";

interface ConfirmDialogProps {
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    onCancel: () => void;
    confirmText?: string;
    cancelText?: string;
    type?: "danger" | "warning" | "info";
}

const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
    isOpen,
    title,
    message,
    onConfirm,
    onCancel,
    confirmText = "Xác nhận",
    cancelText = "Hủy",
    type = "danger",
}) => {
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
        if (isOpen) {
            document.body.style.overflow = "hidden";
        } else {
            document.body.style.overflow = "unset";
        }
        return () => {
            document.body.style.overflow = "unset";
        };
    }, [isOpen]);

    const btnColors = {
        danger: "bg-red-500 hover:bg-red-600 shadow-red-500/20",
        warning: "bg-amber-500 hover:bg-amber-600 shadow-amber-500/20",
        info: "bg-primary hover:bg-primary/90 shadow-primary/20",
    };

    if (!mounted) return null;

    const dialogContent = (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onCancel}
                        className="absolute inset-0 bg-background/60 backdrop-blur-md"
                    />

                    {/* Dialog Body */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        className="relative w-full max-w-md bg-surface border border-accent/20 rounded-3xl shadow-2xl overflow-hidden"
                    >
                        <div className="p-8">
                            <div className="flex items-start justify-between mb-6">
                                <div
                                    className={`p-3 rounded-2xl ${type === "danger" ? "bg-red-500/10 text-red-500" : type === "warning" ? "bg-amber-500/10 text-amber-500" : "bg-primary/10 text-primary"}`}
                                >
                                    <AlertCircle size={28} />
                                </div>
                                <button
                                    onClick={onCancel}
                                    className="p-2 hover:bg-accent/10 rounded-xl transition-all text-text-secondary"
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            <h3 className="text-xl font-bold text-text-primary mb-2">{title}</h3>
                            <p className="text-text-secondary leading-relaxed mb-8">{message}</p>

                            <div className="flex gap-3">
                                <button
                                    onClick={onCancel}
                                    className="flex-1 px-6 py-4 rounded-2xl font-bold text-text-primary bg-accent/10 hover:bg-accent/20 transition-all"
                                >
                                    {cancelText}
                                </button>
                                <button
                                    onClick={() => {
                                        onConfirm();
                                    }}
                                    className={`flex-1 px-6 py-4 rounded-2xl font-bold text-white transition-all shadow-lg ${btnColors[type]}`}
                                >
                                    {confirmText}
                                </button>
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );

    return createPortal(dialogContent, document.body);
};

export default ConfirmDialog;
