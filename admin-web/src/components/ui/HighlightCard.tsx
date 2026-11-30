import React from "react";
import Image from "next/image";
import { User as UserIcon } from "lucide-react";
import { getAvatarSrc } from "@/utils/user";

export interface HighlightCardProps {
    icon: React.ComponentType<{ size?: number | string; className?: string }>;
    label: string;
    title?: string;
    subtitle?: string;
    avatarUrl?: string | null;
    fallbackIcon?: React.ComponentType<{ size?: number | string; className?: string }>;
    isLoading?: boolean;
    hasAvatar?: boolean;
}

export default function HighlightCard({
    icon: Icon,
    label,
    title,
    subtitle,
    avatarUrl,
    fallbackIcon: FallbackIcon = UserIcon,
    isLoading = false,
    hasAvatar = false,
}: HighlightCardProps) {
    const avatarSrc = getAvatarSrc(avatarUrl || undefined);

    return (
        <div className="bg-surface rounded-2xl border border-accent border-opacity-10 p-5 shadow-sm min-h-[132px]">
            <div className="flex items-center gap-2 text-text-secondary text-xs font-bold uppercase">
                <Icon size={16} className="text-primary" />
                {label}
            </div>
            {isLoading ? (
                <div className="mt-5 h-10 rounded-lg bg-accent/10 animate-pulse" />
            ) : title ? (
                <div className="mt-4 flex items-center gap-3">
                    {hasAvatar && (
                        <div className="relative w-11 h-11 rounded-lg overflow-hidden border border-accent/10 bg-primary/10 flex items-center justify-center shrink-0">
                            {avatarSrc ? (
                                <Image src={avatarSrc} alt={title} fill className="object-cover" />
                            ) : (
                                <FallbackIcon size={18} className="text-primary/60" />
                            )}
                        </div>
                    )}
                    <div className="min-w-0">
                        <div className="font-bold text-text-primary truncate">{title}</div>
                        {subtitle && <div className="text-sm text-primary font-bold mt-0.5">{subtitle}</div>}
                    </div>
                </div>
            ) : (
                <div className="mt-4 text-sm text-text-secondary">Chưa có dữ liệu</div>
            )}
        </div>
    );
}
