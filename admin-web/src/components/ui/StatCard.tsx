import React from "react";

export interface StatCardProps {
    icon: React.ComponentType<{ size?: number | string; className?: string }>;
    label: string;
    value: string | number;
    tone?: "success" | "error";
    compact?: boolean;
    valueClassName?: string;
}

export default function StatCard({
    icon: Icon,
    label,
    value,
    tone,
    compact,
    valueClassName,
}: StatCardProps) {
    const valueClass = valueClassName || (tone === "success" ? "text-success" : tone === "error" ? "text-error" : "text-text-primary");

    return (
        <div className="bg-surface rounded-2xl border border-accent border-opacity-10 p-4 shadow-sm">
            <div className="flex items-center gap-2 text-text-secondary text-xs font-bold uppercase">
                <Icon size={15} className="text-primary" />
                {label}
            </div>
            <div className={`mt-3 font-bold ${compact ? "text-base" : "text-2xl"} ${valueClass}`}>
                {value}
            </div>
        </div>
    );
}
