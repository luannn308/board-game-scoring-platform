import assert from "node:assert/strict";
import { describe, it } from "node:test";
import mongoose from "mongoose";
import MatchPlayer from "../../src/models/MatchPlayer";
import { _findTopGameForUser } from "../../src/services/stats.service";

describe("stats service _findTopGameForUser logic", () => {
    it("builds correct pipeline for won (giỏi nhất - win_rate cao nhất, total_matches >= 5)", async () => {
        const userId = new mongoose.Types.ObjectId();
        let capturedPipeline: any[] = [];

        const originalAggregate = MatchPlayer.aggregate;
        MatchPlayer.aggregate = (async (pipeline: any[]) => {
            capturedPipeline = pipeline;
            return [
                {
                    board_game_id: new mongoose.Types.ObjectId(),
                    name: "Catan",
                    thumbnail_url: "catan.jpg",
                    count: 6,
                    win_rate: 83.33,
                    total_matches: 6,
                    wins: 5
                }
            ];
        }) as any;

        try {
            const result = await _findTopGameForUser(userId, "won");

            // Kiểm tra pipeline structure
            const matchStage = capturedPipeline.find((s) => s.$match && s.$match.user_id);
            assert.ok(matchStage, "Phải có $match stage cho user_id");

            const groupStage = capturedPipeline.find((s) => s.$group && s.$group.total_matches);
            assert.ok(groupStage, "Phải có $group stage tính total_matches và wins");

            const filterStage = capturedPipeline.find((s) => s.$match && s.$match.total_matches);
            assert.deepEqual(filterStage.$match.total_matches, { $gte: 5 }, "Phải có điều kiện total_matches >= 5");
            assert.deepEqual(filterStage.$match.wins, { $gt: 0 }, "Phải có điều kiện wins > 0 cho game giỏi nhất");

            const sortStage = capturedPipeline.find((s) => s.$sort && s.$sort.win_rate !== undefined);
            assert.equal(sortStage.$sort.win_rate, -1, "Phải sort win_rate giảm dần (-1) cho game chơi giỏi nhất");

            assert.equal(result?.name, "Catan");
            assert.equal(result?.win_rate, 83.33);
        } finally {
            MatchPlayer.aggregate = originalAggregate;
        }
    });

    it("builds correct pipeline for lost (gà nhất - last_place_rate cao nhất, total_matches >= 5, last_places > 0)", async () => {
        const userId = new mongoose.Types.ObjectId();
        let capturedPipeline: any[] = [];

        const originalAggregate = MatchPlayer.aggregate;
        MatchPlayer.aggregate = (async (pipeline: any[]) => {
            capturedPipeline = pipeline;
            return [
                {
                    board_game_id: new mongoose.Types.ObjectId(),
                    name: "Splendor",
                    thumbnail_url: "splendor.jpg",
                    count: 5,
                    last_place_rate: 60,
                    total_matches: 5,
                    last_places: 3
                }
            ];
        }) as any;

        try {
            const result = await _findTopGameForUser(userId, "lost");

            const groupStage = capturedPipeline.find((s) => s.$group && s.$group.last_places);
            assert.ok(groupStage, "Phải có $group stage tính last_places");

            const filterStage = capturedPipeline.find((s) => s.$match && s.$match.total_matches);
            assert.deepEqual(filterStage.$match.total_matches, { $gte: 5 }, "Phải có điều kiện total_matches >= 5");
            assert.deepEqual(filterStage.$match.last_places, { $gt: 0 }, "Phải có điều kiện last_places > 0 cho game gà nhất");

            const sortStage = capturedPipeline.find((s) => s.$sort && s.$sort.last_place_rate !== undefined);
            assert.equal(sortStage.$sort.last_place_rate, -1, "Phải sort last_place_rate giảm dần (-1) cho game chơi gà nhất");

            assert.equal(result?.name, "Splendor");
            assert.equal(result?.last_place_rate, 60);
        } finally {
            MatchPlayer.aggregate = originalAggregate;
        }
    });

    it("builds correct pipeline for played (chơi nhiều nhất)", async () => {
        const userId = new mongoose.Types.ObjectId();
        let capturedPipeline: any[] = [];

        const originalAggregate = MatchPlayer.aggregate;
        MatchPlayer.aggregate = (async (pipeline: any[]) => {
            capturedPipeline = pipeline;
            return [
                {
                    board_game_id: new mongoose.Types.ObjectId(),
                    name: "Exploding Kittens",
                    thumbnail_url: "ek.jpg",
                    count: 12
                }
            ];
        }) as any;

        try {
            const result = await _findTopGameForUser(userId, "played");

            const groupStage = capturedPipeline.find((s) => s.$group && s.$group.count);
            assert.ok(groupStage, "Phải có $group stage tính count");

            const sortStage = capturedPipeline.find((s) => s.$sort && s.$sort.count !== undefined);
            assert.equal(sortStage.$sort.count, -1, "Phải sort count giảm dần (-1)");

            assert.equal(result?.name, "Exploding Kittens");
            assert.equal(result?.count, 12);
        } finally {
            MatchPlayer.aggregate = originalAggregate;
        }
    });
});
