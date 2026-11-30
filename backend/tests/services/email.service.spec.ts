import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildMatchResultEmailHtml, buildMatchResultMessage } from "../../src/services/email.service";

const players = [
    {
        name: "Lâm",
        email: "lam@example.com",
        total_score: 42,
        rank: 1,
        is_winner: true,
    },
    {
        name: "Ngọc",
        email: "ngoc@example.com",
        total_score: 27,
        rank: 2,
        is_winner: false,
    },
];

describe("match result email personalization", () => {
    it("congratulates the winner by name", () => {
        const message = buildMatchResultMessage(players[0], players, false);

        assert.match(message, /Chúc mừng Lâm/);
        assert.match(message, /đã xuất sắc thống trị bàn chơi/);
    });

    it("comforts non-winners without announcing the winner", () => {
        const message = buildMatchResultMessage(players[1], players, false);

        assert.match(message, /Tiếc quá! Ngọc xếp hạng 2/);
        assert.doesNotMatch(message, /Người chiến thắng/);
        assert.doesNotMatch(message, /Lâm/);
    });

    it("uses a comforting winner-only message for non-winners", () => {
        const message = buildMatchResultMessage(players[1], players, true);

        assert.match(message, /Bạn đã thua ván này/);
        assert.doesNotMatch(message, /Người chiến thắng/);
    });

    it("renders recipient-specific HTML for the non-winner", () => {
        const html = buildMatchResultEmailHtml(
            {
                board_game_name: "Azul",
                thumbnail_url: "https://example.com/azul-thumbnail.jpg",
                play_date: new Date("2026-05-25T10:00:00.000Z"),
            },
            players,
            players[1],
        );

        assert.match(html, /Tiếc quá! Ngọc xếp hạng 2/);
        assert.doesNotMatch(html, /Người chiến thắng:/);
        // Kiểm tra xem banner có màu nền nâu đất ấm áp được áp dụng không
        assert.match(html, /background-color:\s*#8c6239/);
    });
});
