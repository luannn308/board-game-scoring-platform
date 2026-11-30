import fs from "fs";
import path from "path";
import { buildMatchResultEmailHtml } from "../services/email.service";

const dummyMatch = {
    board_game_name: "Lost Ruins of Arnak",
    thumbnail_url: "https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=150&q=80",
    play_date: new Date(),
    description: "Alien: Anomaly... Trận chiến đầy kịch tính tranh giành ngôi vương cổ đại!",
    scoring_type: "HIGH_SCORE"
};

const dummyPlayers = [
    { name: "Marvin McKinney", email: "marvin@gmail.com", total_score: 250, rank: 1, is_winner: true },
    { name: "Theresa Webb", email: "theresa@gmail.com", total_score: 220, rank: 2, is_winner: false },
    { name: "Kristin Watson", email: "kristin@gmail.com", total_score: 180, rank: 3, is_winner: false },
    { name: "Eleanor Pena", email: "eleanor@gmail.com", total_score: 150, rank: 4, is_winner: false }
];

const dummyMedalIcons = {
    first: "https://lh3.googleusercontent.com/d/17LYY6SUIi0koAEPfnyYzGMQNDQVfpuzC=w150?authuser=0", // Sử dụng link thật do user đưa ra
    second: "",
    third: ""
};

const main = () => {
    // Render cho người thắng
    const htmlWinner = buildMatchResultEmailHtml(dummyMatch, dummyPlayers, dummyPlayers[0], dummyMedalIcons);
    const outputPathWinner = path.join(__dirname, "../../../preview-email-winner.html");
    fs.writeFileSync(outputPathWinner, htmlWinner, "utf8");
    console.log(`Đã xuất file xem trước email người thắng tại: ${outputPathWinner}`);

    // Render cho người thua
    const htmlLoser = buildMatchResultEmailHtml(dummyMatch, dummyPlayers, dummyPlayers[1], dummyMedalIcons);
    const outputPathLoser = path.join(__dirname, "../../../preview-email-loser.html");
    fs.writeFileSync(outputPathLoser, htmlLoser, "utf8");
    console.log(`Đã xuất file xem trước email người thua tại: ${outputPathLoser}`);
};

main();
