import { Match, MatchPlayer } from "@/services/match.service";
import { getAvatarSrc } from "./user";

export const normalizeMatchDetail = (response: any): Match => {
    const players = (response.players || []).map((player: any): MatchPlayer => {
        const user = player.user_id;
        const avatarUrl = user?.avatar_url || player.avatar_url;

        return {
            user_id: user?._id || user || player.user_id || "",
            name: user?.name || player.name || "Người chơi đã xóa",
            avatar_url: avatarUrl ? getAvatarSrc(avatarUrl) || undefined : undefined,
            total_score: player.total_score,
            is_winner: player.is_winner,
            rank: player.rank,
            scores: player.scores,
            faction_id: player.faction_id,
        };
    });

    return {
        ...response.match,
        match_id: response.match?._id || response.match?.match_id,
        factions: response.match?.factions || [],
        players,
    };
};
