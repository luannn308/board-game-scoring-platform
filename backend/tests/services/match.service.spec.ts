import assert from "node:assert/strict";
import { describe, it, beforeEach, afterEach } from "node:test";
import mongoose from "mongoose";
import {
    getMatchLogic,
    createFullMatchLogic,
    bulkUpdateScoresLogic,
    getMatchCommentsLogic,
    createMatchCommentLogic,
    deleteMatchCommentLogic,
} from "../../src/services/match.service";
import Match from "../../src/models/Match";
import MatchPlayer from "../../src/models/MatchPlayer";
import BoardGame from "../../src/models/BoardGame";
import { cache } from "../../src/utils/cache";

describe("match service getMatchLogic", () => {
    beforeEach(() => {
        cache.flush();
    });

    afterEach(() => {
        cache.flush();
    });

    it("returns cached data on cache hit without hitting database", async () => {
        const mockId = "6a9d513df1c369990c769113";
        const cachedPayload = {
            match: { _id: mockId, board_game_name: "Phục Dựng (Cached)" },
            players: [{ _id: "p1", total_score: 100 }],
        };
        cache.set(`matches:detail:${mockId}`, cachedPayload);

        const result = await getMatchLogic(mockId);
        assert.deepEqual(result, cachedPayload);
    });

    it("throws 'Match not found' if match is null", async () => {
        const mockId = "000000000000000000000000";

        const originalFindById = Match.findById;
        const originalFind = MatchPlayer.find;

        (Match as any).findById = () => ({
            populate: () => ({
                lean: async () => null,
            }),
        });

        (MatchPlayer as any).find = () => ({
            populate: () => ({
                sort: () => ({
                    lean: async () => [],
                }),
            }),
        });

        try {
            await assert.rejects(
                async () => {
                    await getMatchLogic(mockId);
                },
                { message: "Match not found" }
            );
        } finally {
            Match.findById = originalFindById;
            MatchPlayer.find = originalFind;
        }
    });

    it("fetches match and players in parallel, formats result and sets cache", async () => {
        const mockId = "6a9d513df1c369990c769113";
        const mockBoardGame = {
            _id: "bg1",
            name: "Phục Dựng",
            thumbnail_url: "https://example.com/thumb.jpg",
            scoring_type: "COLUMN_BASED",
            score_columns: [{ id: "c1", name: "Công trình" }],
            min_players: 2,
            max_players: 4,
        };
        const mockMatchDoc = {
            _id: mockId,
            board_game_id: mockBoardGame,
            player_count: 2,
            description: "Test match",
        };
        const mockPlayersDoc = [
            {
                _id: "mp1",
                match_id: mockId,
                user_id: { _id: "u1", name: "Luân", avatar_url: "avatar.png" },
                scores: { c1: 50 },
                total_score: 50,
                rank: 1,
                is_winner: true,
            },
        ];

        const originalFindById = Match.findById;
        const originalFind = MatchPlayer.find;

        (Match as any).findById = (id: string) => {
            assert.equal(id, mockId);
            return {
                populate: () => ({
                    lean: async () => mockMatchDoc,
                }),
            };
        };

        (MatchPlayer as any).find = (query: any) => {
            assert.equal(query.match_id, mockId);
            return {
                populate: () => ({
                    sort: () => ({
                        lean: async () => mockPlayersDoc,
                    }),
                }),
            };
        };

        try {
            const result = await getMatchLogic(mockId);

            assert.equal(result.match._id, mockId);
            assert.equal(result.match.board_game_name, "Phục Dựng");
            assert.equal(result.match.board_game_id, "bg1");
            assert.deepEqual(result.match.factions, []);
            assert.equal(result.players.length, 1);
            assert.equal(result.players[0].total_score, 50);

            const fromCache = cache.get(`matches:detail:${mockId}`);
            assert.deepEqual(fromCache, result);
        } finally {
            Match.findById = originalFindById;
            MatchPlayer.find = originalFind;
        }
    });

    it("validates factions when boardgame has factions configured", async () => {
        const bgId = "6a9d513df1c369990c769114";
        const mockBoardGameWithFactions = {
            _id: bgId,
            name: "Root",
            scoring_type: "TOTAL_SCORE_ONLY",
            score_columns: [{ id: "vp", name: "Điểm thắng" }],
            factions: [
                { id: "meo_marquise", name: "Mèo Marquise" },
                { id: "chim_eyrie", name: "Chim Eyrie" },
            ],
            min_players: 2,
            max_players: 4,
        };

        const originalBgFindById = BoardGame.findById;
        (BoardGame as any).findById = () => ({
            lean: async () => mockBoardGameWithFactions,
        });

        try {
            // Case 1: Thiếu chọn phe
            await assert.rejects(
                async () => {
                    await createFullMatchLogic({
                        board_game_id: bgId,
                        players: [
                            { user_id: "6a9d513df1c369990c769111", scores: { vp: 30 } },
                            { user_id: "6a9d513df1c369990c769112", scores: { vp: 25 }, faction_id: "chim_eyrie" },
                        ],
                    });
                },
                { message: "Vui lòng chọn phe cho tất cả người chơi" }
            );

            // Case 2: Phe không hợp lệ
            await assert.rejects(
                async () => {
                    await createFullMatchLogic({
                        board_game_id: bgId,
                        players: [
                            { user_id: "6a9d513df1c369990c769111", scores: { vp: 30 }, faction_id: "invalid_faction" },
                            { user_id: "6a9d513df1c369990c769112", scores: { vp: 25 }, faction_id: "chim_eyrie" },
                        ],
                    });
                },
                { message: "Phe đã chọn (invalid_faction) không hợp lệ" }
            );

            // Case 3: Trùng phe giữa các người chơi
            await assert.rejects(
                async () => {
                    await createFullMatchLogic({
                        board_game_id: bgId,
                        players: [
                            { user_id: "6a9d513df1c369990c769111", scores: { vp: 30 }, faction_id: "meo_marquise" },
                            { user_id: "6a9d513df1c369990c769112", scores: { vp: 25 }, faction_id: "meo_marquise" },
                        ],
                    });
                },
                { message: "Mỗi người chơi phải chọn một phe khác nhau" }
            );
        } finally {
            BoardGame.findById = originalBgFindById;
        }
    });

    describe("multi-tenant group isolation", () => {
        it("throws 'Match not found' if match belongs to another group", async () => {
            const matchId = new mongoose.Types.ObjectId().toString();
            const correctGroupId = new mongoose.Types.ObjectId().toString();
            const differentGroupId = new mongoose.Types.ObjectId().toString();

            const originalFindById = Match.findById;
            const originalPlayerFind = MatchPlayer.find;

            (Match as any).findById = () => ({
                populate: () => ({
                    lean: async () => ({
                        _id: matchId,
                        group_id: new mongoose.Types.ObjectId(correctGroupId),
                        board_game_id: { _id: "bg1", name: "Game" },
                    }),
                }),
            });

            (MatchPlayer as any).find = () => ({
                populate: () => ({
                    sort: () => ({
                        lean: async () => [],
                    }),
                }),
            });

            try {
                await assert.rejects(
                    async () => {
                        await getMatchLogic(matchId, differentGroupId);
                    },
                    { message: "Match not found" }
                );
            } finally {
                Match.findById = originalFindById;
                MatchPlayer.find = originalPlayerFind;
            }
        });

        it("blocks bulkUpdateScoresLogic and comment operations on match belonging to another group", async () => {
            const matchBId = new mongoose.Types.ObjectId().toString();
            const groupAId = new mongoose.Types.ObjectId().toString();
            const groupBId = new mongoose.Types.ObjectId();
            const userAId = new mongoose.Types.ObjectId().toString();
            const commentId = new mongoose.Types.ObjectId().toString();

            const originalFindById = Match.findById;

            const plainDoc = {
                _id: matchBId,
                group_id: groupBId,
            };

            (Match as any).findById = () => ({
                select: async () => plainDoc,
                then: (resolve: any, reject: any) => Promise.resolve(plainDoc).then(resolve, reject),
            });

            try {
                await assert.rejects(
                    () => bulkUpdateScoresLogic(matchBId, [{ user_id: userAId, scores: { vp: 10 } }], undefined, undefined, false, undefined, undefined, groupAId),
                    { message: "Match not found" }
                );
                await assert.rejects(
                    () => getMatchCommentsLogic(matchBId, groupAId),
                    { message: "Match not found" }
                );
                await assert.rejects(
                    () => createMatchCommentLogic(matchBId, userAId, "Cross-group comment", undefined, groupAId),
                    { message: "Match not found" }
                );
                await assert.rejects(
                    () => deleteMatchCommentLogic(matchBId, commentId, userAId, "USER", groupAId),
                    { message: "Match not found" }
                );
            } finally {
                Match.findById = originalFindById;
            }
        });
    });
});
