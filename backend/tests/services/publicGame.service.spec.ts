import assert from "assert";
import { describe, it, beforeEach, afterEach } from "node:test";
import mongoose from "mongoose";
import BoardGame, { ScoringType } from "../../src/models/BoardGame";
import { cache } from "../../src/utils/cache";
import { toUrlSlug, escapeRegex } from "../../src/utils/string";
import { ensureUniqueBoardGameSlug } from "../../src/services/boardGame.service";
import {
    PUBLIC_GAME_FIELDS,
    getPublicGamesLogic,
    getPublicGameBySlugLogic,
    getPublicGameSitemapItemsLogic,
} from "../../src/services/publicGame.service";
import { backfillBoardGameSlugsLogic } from "../../src/scripts/backfill-boardgame-slugs";

describe("Public Game Hub & Slug Logic", () => {
    beforeEach(() => {
        cache.delPrefix("public-games:");
    });

    afterEach(() => {
        cache.delPrefix("public-games:");
    });

    describe("URL Slug Utilities", () => {
        it("creates clean SEO slug from Vietnamese and punctuated names", () => {
            assert.strictEqual(toUrlSlug("Ma Sói Ultimate (Deluxe)"), "ma-soi-ultimate-deluxe");
            assert.strictEqual(toUrlSlug("7 Wonders: Duel!"), "7-wonders-duel");
            assert.strictEqual(toUrlSlug("Cờ Tỷ Phú - Đại Gia"), "co-ty-phu-dai-gia");
            assert.strictEqual(toUrlSlug("   !!!   "), "board-game");
        });

        it("escapes regex special characters safely", () => {
            assert.strictEqual(escapeRegex("7 Wonders (2nd)"), "7 Wonders \\(2nd\\)");
        });
    });

    describe("ensureUniqueBoardGameSlug", () => {
        it("appends incremental suffix when slug already exists", async () => {
            const origFindOne = BoardGame.findOne;
            const checkedSlugs: string[] = [];

            try {
                BoardGame.findOne = ((query: any) => {
                    checkedSlugs.push(query.slug);
                    const exists = query.slug === "catan" || query.slug === "catan-2";
                    return {
                        select: () => ({
                            lean: async () => (exists ? { _id: new mongoose.Types.ObjectId() } : null),
                        }),
                    };
                }) as any;

                const slug = await ensureUniqueBoardGameSlug("Catan");
                assert.strictEqual(slug, "catan-3");
                assert.deepStrictEqual(checkedSlugs, ["catan", "catan-2", "catan-3"]);
            } finally {
                BoardGame.findOne = origFindOne;
            }
        });
    });

    describe("getPublicGamesLogic", () => {
        it("queries only public games with non-empty slug and excludes internal stats via projection", async () => {
            const origFind = BoardGame.find;
            const origCountDocuments = BoardGame.countDocuments;

            let capturedQuery: any = null;
            let capturedSelect: string | null = null;
            const mockGames = [
                {
                    _id: new mongoose.Types.ObjectId(),
                    name: "Catan",
                    slug: "catan",
                    scoring_type: ScoringType.COLUMN_BASED,
                    score_columns: [],
                    factions: [],
                },
            ];

            try {
                BoardGame.find = ((query: any) => {
                    capturedQuery = query;
                    return {
                        select: (fields: string) => {
                            capturedSelect = fields;
                            return {
                                populate: () => ({
                                    sort: () => ({
                                        skip: () => ({
                                            limit: () => ({
                                                lean: async () => mockGames,
                                            }),
                                        }),
                                    }),
                                }),
                            };
                        },
                    };
                }) as any;

                BoardGame.countDocuments = (async () => 1) as any;

                const result = await getPublicGamesLogic({
                    search: "Catan (Base)",
                    scoringType: ScoringType.COLUMN_BASED,
                    page: 1,
                    limit: 12,
                });

                assert.deepStrictEqual(capturedQuery.is_public, { $ne: false });
                assert.deepStrictEqual(capturedQuery.slug, { $exists: true, $nin: [null, ""] });
                assert.strictEqual(capturedQuery.scoring_type, ScoringType.COLUMN_BASED);
                assert.strictEqual(capturedQuery.name.$regex, "Catan \\(Base\\)");
                assert.strictEqual(capturedSelect, PUBLIC_GAME_FIELDS);
                assert.ok(!PUBLIC_GAME_FIELDS.includes("overview_stats"));
                assert.strictEqual(result.results.length, 1);
                assert.strictEqual(result.totalResults, 1);
            } finally {
                BoardGame.find = origFind;
                BoardGame.countDocuments = origCountDocuments;
            }
        });
    });

    describe("getPublicGameBySlugLogic", () => {
        it("returns public game detail when found", async () => {
            const origFindOne = BoardGame.findOne;
            let capturedQuery: any = null;
            let capturedSelect: string | null = null;

            try {
                BoardGame.findOne = ((query: any) => {
                    capturedQuery = query;
                    return {
                        select: (fields: string) => {
                            capturedSelect = fields;
                            return {
                                populate: () => ({
                                    lean: async () => ({
                                        _id: new mongoose.Types.ObjectId(),
                                        name: "Splendor",
                                        slug: "splendor",
                                        scoring_type: ScoringType.TOTAL_SCORE_ONLY,
                                    }),
                                }),
                            };
                        },
                    };
                }) as any;

                const game = await getPublicGameBySlugLogic("  SPLENDOR  ");
                assert.deepStrictEqual(capturedQuery, {
                    slug: "splendor",
                    is_public: { $ne: false },
                });
                assert.strictEqual(capturedSelect, PUBLIC_GAME_FIELDS);
                assert.strictEqual(game.slug, "splendor");
            } finally {
                BoardGame.findOne = origFindOne;
            }
        });

        it("throws not found error when game does not exist or slug is empty", async () => {
            const origFindOne = BoardGame.findOne;

            try {
                BoardGame.findOne = (() => ({
                    select: () => ({
                        populate: () => ({
                            lean: async () => null,
                        }),
                    }),
                })) as any;

                await assert.rejects(() => getPublicGameBySlugLogic("missing-game"), /Board game not found/);
                await assert.rejects(() => getPublicGameBySlugLogic("   "), /Board game not found/);
            } finally {
                BoardGame.findOne = origFindOne;
            }
        });
    });

    describe("getPublicGameSitemapItemsLogic", () => {
        it("returns only slug and updatedAt items", async () => {
            const origFind = BoardGame.find;
            const updatedAt = new Date("2026-11-10T10:00:00Z");

            try {
                BoardGame.find = (() => ({
                    select: () => ({
                        sort: () => ({
                            lean: async () => [
                                { _id: new mongoose.Types.ObjectId(), slug: "catan", updatedAt },
                                { _id: new mongoose.Types.ObjectId(), slug: "", updatedAt },
                            ],
                        }),
                    }),
                })) as any;

                const items = await getPublicGameSitemapItemsLogic();
                assert.deepStrictEqual(items, [{ slug: "catan", updatedAt }]);
            } finally {
                BoardGame.find = origFind;
            }
        });
    });

    describe("backfillBoardGameSlugsLogic", () => {
        it("backfills missing slug and is_public idempotently", async () => {
            const origFind = BoardGame.find;
            const origFindOne = BoardGame.findOne;
            const origUpdateOne = BoardGame.updateOne;

            const id1 = new mongoose.Types.ObjectId();
            const id2 = new mongoose.Types.ObjectId();
            const updates: Array<{ id: any; set: any }> = [];

            try {
                BoardGame.find = (() => ({
                    select: () => ({
                        sort: () => ({
                            lean: async () => [
                                { _id: id1, name: "Catan", slug: undefined, is_public: undefined },
                                { _id: id2, name: "Avalon", slug: "avalon", is_public: false },
                            ],
                        }),
                    }),
                })) as any;

                BoardGame.findOne = (() => ({
                    select: () => ({
                        lean: async () => null,
                    }),
                })) as any;

                BoardGame.updateOne = (async (filter: any, update: any) => {
                    updates.push({ id: filter._id, set: update.$set });
                    return { modifiedCount: 1 };
                }) as any;

                const summary = await backfillBoardGameSlugsLogic({ silent: true });
                assert.deepStrictEqual(summary, {
                    totalGames: 2,
                    slugsBackfilled: 1,
                    visibilityInitialized: 1,
                });
                assert.strictEqual(updates.length, 1);
                assert.strictEqual(updates[0].id, id1);
                assert.deepStrictEqual(updates[0].set, { slug: "catan", is_public: true });
            } finally {
                BoardGame.find = origFind;
                BoardGame.findOne = origFindOne;
                BoardGame.updateOne = origUpdateOne;
            }
        });
    });
});
