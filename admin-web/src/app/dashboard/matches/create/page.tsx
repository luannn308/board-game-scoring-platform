"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import MatchForm from "@/components/matches/MatchForm";

export default function CreateMatchPage() {
    return (
        <div className="max-w-6xl mx-auto space-y-8">
            <div className="flex items-center justify-between">
                <Link
                    href="/dashboard/matches"
                    className="flex items-center gap-2 text-text-secondary hover:text-primary transition-colors"
                >
                    <ArrowLeft size={20} />
                    <span className="font-medium">Quay lại danh sách</span>
                </Link>
                <h1 className="text-2xl font-bold text-text-primary">Ghi nhận trận đấu mới</h1>
            </div>

            <MatchForm />
        </div>
    );
}
