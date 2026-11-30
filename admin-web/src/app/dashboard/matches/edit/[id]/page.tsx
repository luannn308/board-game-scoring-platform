"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useParams } from "next/navigation";
import MatchForm from "@/components/matches/MatchForm";
import { matchService } from "@/services/match.service";

export default function EditMatchPage() {
    const params = useParams();
    const id = params.id as string;
    const [matchData, setMatchData] = useState<any>(null);
    const [isLoading, setIsLoading] = useState(true);

    const fetchMatch = useCallback(async () => {
        try {
            setIsLoading(true);
            const data = await matchService.getMatchById(id);
            // Dữ liệu từ API có cấu trúc { success, match, players }
            if (data.success) {
                setMatchData({
                    ...data.match,
                    score_columns: data.match?.score_columns || [],
                    players: data.players
                });
            }
        } catch (err) {
            console.error("Failed to fetch match", err);
        } finally {
            setIsLoading(false);
        }
    }, [id]);

    useEffect(() => {
        if (id) {
            fetchMatch();
        }
    }, [id, fetchMatch]);

    if (isLoading) return <div className="flex justify-center py-20">Đang tải dữ liệu trận đấu...</div>;
    if (!matchData) return <div className="text-center py-20 text-error">Không tìm thấy dữ liệu trận đấu</div>;

    return (
        <div className="max-w-6xl mx-auto space-y-8">
            <div className="flex items-center justify-between">
                <Link
                    href="/dashboard/matches"
                    className="flex items-center gap-2 text-text-secondary hover:text-primary transition-colors"
                >
                    <ArrowLeft size={20} />
                    <span className="font-medium">Quay lại</span>
                </Link>
                <h1 className="text-2xl font-bold text-text-primary">Chỉnh sửa kết quả</h1>
            </div>

            <MatchForm initialData={matchData} isEdit={true} />
        </div>
    );
}
