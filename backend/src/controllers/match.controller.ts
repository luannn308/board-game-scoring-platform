import { Request, Response } from "express";
import {
    createMatchLogic,
    createFullMatchLogic,
    getMatchLogic,
    bulkUpdateScoresLogic,
    getMatchesLogic,
    getMatchesPaginatedLogic,
    deleteMatchLogic,
    getMatchCommentsLogic,
    createMatchCommentLogic,
    deleteMatchCommentLogic,
} from "../services/match.service";
import { extractAuditContext } from "../utils/request";
import MatchPlayer from "../models/MatchPlayer";
import Setting from "../models/Setting";
import { buildMatchResultEmailHtml, sendMail } from "../services/email.service";
import { emitMatchCommentCreated, emitMatchCommentDeleted } from "../services/realtime.service";
import { sendPushToUsers } from "../services/pushNotification.service";

export const createFullMatch = async (req: Request, res: Response) => {
    try {
        const createdBy = (req as any).user?._id?.toString();
        const groupId = (req as any).group?._id?.toString();
        const context = extractAuditContext(req);
        const result = await createFullMatchLogic({ ...req.body, group_id: groupId, created_by: createdBy }, context);
        res.status(201).json({ success: true, match: result.match, players: result.players });
    } catch (error: any) {
        res.status(400).json({ success: false, message: error.message });
    }
};

export const createMatch = async (req: Request, res: Response) => {
    try {
        const { board_game_id, player_ids, play_date } = req.body;
        const createdBy = (req as any).user?._id?.toString();
        const groupId = (req as any).group?._id?.toString();
        const context = extractAuditContext(req);
        const result = await createMatchLogic(board_game_id, player_ids, createdBy, play_date, context, groupId);
        res.status(201).json({ success: true, match: result.match, players: result.players });
    } catch (error: any) {
        const status = 400; // Default to 400 for service logic errors
        res.status(status).json({ success: false, message: error.message });
    }
};

export const getMatch = async (req: Request, res: Response) => {
    try {
        const groupId = (req as any).group?._id?.toString();
        const result = await getMatchLogic(req.params.id as string, groupId);
        res.status(200).json({ success: true, match: result.match, players: result.players });
    } catch (error: any) {
        const status = error.message === "Match not found" ? 404 : 500;
        res.status(status).json({ success: false, message: error.message });
    }
};

export const bulkUpdateScores = async (req: Request, res: Response) => {
    try {
        const { player_scores, description, winner_ids, send_email, image_attachments } = req.body;
        const groupId = (req as any).group?._id?.toString();
        const context = extractAuditContext(req);
        const result = await bulkUpdateScoresLogic(
            req.params.match_id as string,
            player_scores,
            description,
            winner_ids,
            send_email,
            image_attachments,
            context,
            groupId
        );
        res.status(200).json({ success: true, message: "Scores updated and stats calculated", data: result });
    } catch (error: any) {
        const status =
            error.message === "Match not found"
                ? 404
                : error.message === "player_scores must be an array"
                    ? 400
                    : 500;
        res.status(status).json({ success: false, message: error.message });
    }
};

export const getMatches = async (req: Request, res: Response) => {
    try {
        const { board_game_id, user_id, search, start_date, end_date, limit, page } = req.query;
        const groupId = (req as any).group?._id?.toString();

        // Nếu client truyền page hoặc limit thì sử dụng phân trang
        if (page !== undefined || limit !== undefined) {
            const parsedPage = page ? Math.max(1, parseInt(page as string, 10)) : 1;
            const parsedLimit = limit ? Math.max(1, Math.min(parseInt(limit as string, 10), 100)) : 10;

            const result = await getMatchesPaginatedLogic(
                {
                    group_id: groupId,
                    board_game_id: board_game_id as string,
                    user_id: user_id as string,
                    search: search as string,
                    start_date: start_date as string,
                    end_date: end_date as string,
                },
                {
                    page: parsedPage,
                    limit: parsedLimit,
                }
            );

            return res.status(200).json({
                success: true,
                count: result.results.length,
                data: result.results,
                results: result.results,
                page: result.page,
                limit: result.limit,
                totalResults: result.totalResults,
                totalPages: result.totalPages,
                pagination: {
                    page: result.page,
                    limit: result.limit,
                    totalResults: result.totalResults,
                    totalPages: result.totalPages,
                },
            });
        }

        const matches: any[] = await getMatchesLogic({
            group_id: groupId,
            board_game_id: board_game_id as string,
            user_id: user_id as string,
            search: search as string,
            start_date: start_date as string,
            end_date: end_date as string,
            limit: limit ? parseInt(limit as string, 10) : undefined,
        });
        res.status(200).json({ success: true, count: matches.length, data: matches });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

export const deleteMatch = async (req: Request, res: Response) => {
    try {
        const groupId = (req as any).group?._id?.toString();
        const context = extractAuditContext(req);
        const result = await deleteMatchLogic(req.params.id as string, context, groupId);
        res.status(200).json({ success: true, message: "Match deleted successfully", data: result });
    } catch (error: any) {
        const status = error.message === "Match not found" ? 404 : 500;
        res.status(status).json({ success: false, message: error.message });
    }
};

export const getMatchComments = async (req: Request, res: Response) => {
    try {
        const groupId = (req as any).group?._id?.toString();
        const comments = await getMatchCommentsLogic(req.params.id as string, groupId);
        res.status(200).json({ success: true, count: comments.length, data: comments });
    } catch (error: any) {
        const status = error.message === "Match not found" ? 404 : 500;
        res.status(status).json({ success: false, message: error.message });
    }
};

export const createMatchComment = async (req: Request, res: Response) => {
    try {
        const userId = (req as any).user?._id?.toString();
        const groupId = (req as any).group?._id?.toString();
        const matchId = req.params.id as string;
        const comment = await createMatchCommentLogic(matchId, userId, req.body?.content, req.body?.mentions, groupId);
        emitMatchCommentCreated(matchId, comment);
        MatchPlayer.find({ match_id: matchId }).select("user_id").lean()
            .then((players) => {
                const recipientIds = players
                    .map((player: any) => player.user_id?.toString())
                    .filter((id: string) => id && id !== userId);
                return sendPushToUsers(recipientIds, {
                    title: "Bình luận mới",
                    body: `${comment.user?.name || "Người chơi"}: ${comment.content}`,
                    data: {
                        matchId,
                        type: "MATCH_COMMENT",
                        url: `/history/${matchId}`,
                    },
                });
            })
            .catch((error) => console.warn(`[FCM] comment push failed: ${error?.message || error}`));
        res.status(201).json({ success: true, data: comment });
    } catch (error: any) {
        const status = error.message === "Match not found" ? 404 : 400;
        res.status(status).json({ success: false, message: error.message });
    }
};

export const deleteMatchComment = async (req: Request, res: Response) => {
    try {
        const userId = (req as any).user?._id?.toString();
        const userRole = (req as any).user?.role;
        const groupId = (req as any).group?._id?.toString();
        const matchId = req.params.id as string;
        const commentId = req.params.commentId as string;

        const result = await deleteMatchCommentLogic(matchId, commentId, userId, userRole, groupId);
        emitMatchCommentDeleted(matchId, commentId);

        res.status(200).json({ success: true, message: "Bình luận đã được xóa thành công", data: result });
    } catch (error: any) {
        let status = 400;
        if (error.message === "Match not found" || error.message === "Bình luận không tồn tại") {
            status = 404;
        } else if (error.message === "Bạn không có quyền xóa bình luận này") {
            status = 403;
        }
        res.status(status).json({ success: false, message: error.message });
    }
};

export const getMatchEmailPreview = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const groupId = (req as any).group?._id?.toString();
        const recipientId = typeof req.query.recipientId === "string" ? req.query.recipientId : undefined;

        const result = await getMatchLogic(id as string, groupId);
        const { match, players } = result;

        // Populate email for user_id to ensure we have email information
        await MatchPlayer.populate(players, { path: "user_id", select: "name email avatar_url" });

        // Map players to PlayerResult
        const mappedPlayers = players.map((p: any) => {
            const userObj = p.user_id as any;
            return {
                name: userObj?.name || "N/A",
                email: userObj?.email,
                total_score: p.total_score,
                rank: p.rank || 0,
                is_winner: p.is_winner,
            };
        });

        // Find recipient player
        let recipientPlayer = null;
        if (recipientId) {
            recipientPlayer = players.find((p: any) => (p.user_id as any)?._id?.toString() === recipientId);
        }
        
        if (!recipientPlayer) {
            // If no recipientId or not found, choose player with rank = 1
            recipientPlayer = players.find((p: any) => p.rank === 1);
        }

        // If still no player (e.g. game not yet finalized/ranked), fall back to the first player
        if (!recipientPlayer && players.length > 0) {
            recipientPlayer = players[0];
        }

        if (!recipientPlayer) {
            return res.status(400).json({ success: false, message: "Không tìm thấy người chơi nào trong trận đấu." });
        }

        const recipientUserObj = recipientPlayer.user_id as any;
        const mappedRecipient = {
            name: recipientUserObj?.name || "N/A",
            email: recipientUserObj?.email,
            total_score: recipientPlayer.total_score,
            rank: recipientPlayer.rank || 0,
            is_winner: recipientPlayer.is_winner,
        };

        let medalIcons = undefined;
        try {
            const setting = await Setting.findOne({ key: 'medal_icons' });
            if (setting?.value) {
                medalIcons = setting.value;
            }
        } catch (dbError) {
            console.error("Lỗi khi đọc medal_icons từ Database:", dbError);
        }

        const html = buildMatchResultEmailHtml(
            {
                id: match._id.toString(),
                board_game_name: match.board_game_name,
                thumbnail_url: match.thumbnail_url,
                play_date: match.play_date,
                description: match.description,
                scoring_type: match.scoring_type,
            },
            mappedPlayers,
            mappedRecipient,
            medalIcons
        );

        res.setHeader("Content-Type", "text/html");
        res.status(200).send(html);
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

export const sendTestEmailController = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { recipientId, testEmail } = req.body;

        if (!testEmail) {
            return res.status(400).json({ success: false, message: "Thiếu email người nhận testEmail." });
        }

        const groupId = (req as any).group?._id?.toString();
        const result = await getMatchLogic(id as string, groupId);
        const { match, players } = result;

        // Populate email for user_id
        await MatchPlayer.populate(players, { path: "user_id", select: "name email avatar_url" });

        // Map players to PlayerResult
        const mappedPlayers = players.map((p: any) => {
            const userObj = p.user_id as any;
            return {
                name: userObj?.name || "N/A",
                email: userObj?.email,
                total_score: p.total_score,
                rank: p.rank || 0,
                is_winner: p.is_winner,
            };
        });

        // Find recipient player to highlight their result
        let recipientPlayer = null;
        if (recipientId) {
            recipientPlayer = players.find((p: any) => (p.user_id as any)?._id?.toString() === recipientId);
        }

        if (!recipientPlayer) {
            recipientPlayer = players.find((p: any) => p.rank === 1);
        }

        if (!recipientPlayer && players.length > 0) {
            recipientPlayer = players[0];
        }

        if (!recipientPlayer) {
            return res.status(400).json({ success: false, message: "Không tìm thấy người chơi nào trong trận đấu." });
        }

        const recipientUserObj = recipientPlayer.user_id as any;
        const mappedRecipient = {
            name: recipientUserObj?.name || "N/A",
            email: recipientUserObj?.email,
            total_score: recipientPlayer.total_score,
            rank: recipientPlayer.rank || 0,
            is_winner: recipientPlayer.is_winner,
        };

        let medalIcons = undefined;
        try {
            const setting = await Setting.findOne({ key: 'medal_icons' });
            if (setting?.value) {
                medalIcons = setting.value;
            }
        } catch (dbError) {
            console.error("Lỗi khi đọc medal_icons từ Database:", dbError);
        }

        const html = buildMatchResultEmailHtml(
            {
                id: match._id.toString(),
                board_game_name: match.board_game_name,
                thumbnail_url: match.thumbnail_url,
                play_date: match.play_date,
                description: match.description,
                scoring_type: match.scoring_type,
            },
            mappedPlayers,
            mappedRecipient,
            medalIcons
        );

        const subject = `[Test] Kết quả ván đấu: ${match.board_game_name}`;
        await sendMail(testEmail, subject, html);

        res.status(200).json({ success: true, message: "Email test đã được gửi!" });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};
