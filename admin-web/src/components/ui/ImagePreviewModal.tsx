"use client";

import React from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

interface PreviewImage {
    url: string;
    fileName: string;
}

interface ImagePreviewModalProps {
    images: PreviewImage[];
    initialIndex: number;
    onClose: () => void;
}

export default function ImagePreviewModal({ images, initialIndex, onClose }: ImagePreviewModalProps) {
    const [mounted, setMounted] = React.useState(false);
    const [currentIndex, setCurrentIndex] = React.useState(initialIndex);
    const hasMultipleImages = images.length > 1;
    const currentImage = images[currentIndex];

    React.useEffect(() => {
        setMounted(true);
        return () => setMounted(false);
    }, []);

    React.useEffect(() => {
        setCurrentIndex(initialIndex);
    }, [initialIndex]);

    const showPreviousImage = React.useCallback(() => {
        setCurrentIndex((index) => (index - 1 + images.length) % images.length);
    }, [images.length]);

    const showNextImage = React.useCallback(() => {
        setCurrentIndex((index) => (index + 1) % images.length);
    }, [images.length]);

    React.useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
            if (event.key === "ArrowLeft" && hasMultipleImages) showPreviousImage();
            if (event.key === "ArrowRight" && hasMultipleImages) showNextImage();
        };

        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [hasMultipleImages, onClose, showNextImage, showPreviousImage]);

    if (!mounted || !currentImage) return null;

    return createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
            <motion.button
                type="button"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={onClose}
                className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                aria-label="Đóng ảnh phóng to"
            />
            <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="relative z-10 grid w-full max-w-6xl grid-rows-[auto_minmax(0,1fr)_auto] gap-4 h-[88vh]"
            >
                <div className="flex justify-end">
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-3 bg-surface/90 text-text-primary rounded-full hover:bg-surface transition-all shadow-lg"
                        aria-label="Đóng ảnh phóng to"
                    >
                        <X size={22} />
                    </button>
                </div>

                <div className="grid min-h-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 sm:gap-5">
                    <div className="w-11 sm:w-14 flex justify-center">
                        {hasMultipleImages && (
                            <button
                                type="button"
                                onClick={showPreviousImage}
                                className="p-3 bg-surface/90 text-text-primary rounded-full hover:bg-surface transition-all shadow-lg"
                                aria-label="Xem ảnh trước"
                            >
                                <ChevronLeft size={26} />
                            </button>
                        )}
                    </div>

                    <div className="relative min-h-0 h-full">
                        <Image
                            src={currentImage.url}
                            alt={currentImage.fileName}
                            fill
                            className="object-contain"
                            sizes="100vw"
                            priority
                        />
                    </div>

                    <div className="w-11 sm:w-14 flex justify-center">
                        {hasMultipleImages && (
                            <button
                                type="button"
                                onClick={showNextImage}
                                className="p-3 bg-surface/90 text-text-primary rounded-full hover:bg-surface transition-all shadow-lg"
                                aria-label="Xem ảnh tiếp theo"
                            >
                                <ChevronRight size={26} />
                            </button>
                        )}
                    </div>
                </div>

                {hasMultipleImages && (
                    <div className="flex justify-center">
                        <div className="px-3 py-1.5 bg-surface/90 text-text-primary text-sm font-bold rounded-full shadow-lg">
                            {currentIndex + 1} / {images.length}
                        </div>
                    </div>
                )}
            </motion.div>
        </div>,
        document.body,
    );
}
