import dotenv from "dotenv";
import { IUser } from "../models/User";
import Setting from "../models/Setting";

dotenv.config();

/**
 * Gửi email qua Resend HTTP API (HTTPS Port 443)
 * Hoàn toàn không phụ thuộc vào hạ tầng Gmail/Google Cloud
 */
export const sendMail = async (to: string, subject: string, html: string) => {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
        throw new Error("Chưa cấu hình RESEND_API_KEY trong biến môi trường");
    }

    const fromEmail = process.env.SMTP_FROM || "BGScore <notifications@homeboard.fun>";
    const replyTo = process.env.REPLY_TO || "homeboardvn@gmail.com";

    const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            from: fromEmail,
            to: [to],
            subject: subject,
            html: html,
            reply_to: replyTo,
        }),
    });

    const data: any = await res.json();
    if (!res.ok) {
        throw new Error(`Resend API error: ${data?.message || JSON.stringify(data)}`);
    }
    return data;
};

// Giữ lại alias để tương thích ngược nếu có controller cũ gọi
export const sendGmailViaAPI = sendMail;

interface PlayerResult {
    name: string;
    email?: string;
    total_score: number;
    rank: number;
    is_winner: boolean;
}

interface MatchData {
    id?: string;
    board_game_name: string;
    thumbnail_url?: string;
    play_date: Date;
    description?: string;
    scoring_type?: string;
}

export const buildMatchResultMessage = (recipient: PlayerResult, players: PlayerResult[], isWinnerOnly: boolean) => {
    if (recipient.is_winner) {
        return `🎉 Chúc mừng ${recipient.name} đã xuất sắc thống trị bàn chơi! 🔥`;
    }

    const resultSummary = isWinnerOnly
        ? "Bạn đã thua ván này"
        : `😢 Tiếc quá! ${recipient.name} xếp hạng ${recipient.rank}, chuẩn bị phục hận thôi!💪`;
    return resultSummary;
};

const formatPlayDate = (date: Date) => {
    try {
        const d = new Date(date);
        const hours = String(d.getHours()).padStart(2, "0");
        const minutes = String(d.getMinutes()).padStart(2, "0");
        const day = d.getDate();
        const month = d.getMonth() + 1;
        const year = d.getFullYear();
        return `${hours}:${minutes} - ${day}/${month}/${year}`;
    } catch (e) {
        return new Date(date).toLocaleString("vi-VN");
    }
};

export interface MedalIcons {
    first?: string;
    second?: string;
    third?: string;
    quote?: string;
}

export const buildMatchResultEmailHtml = (
    match: MatchData,
    players: PlayerResult[],
    recipient: PlayerResult,
    medalIcons?: MedalIcons,
) => {
    const isWinnerOnly = match.scoring_type === "WINNER_ONLY";
    const scoreHeader = isWinnerOnly ? "Kết quả" : "Điểm số";
    const backendUrl = process.env.BACKEND_URL || "http://localhost:4000";

    const firstIcon = medalIcons?.first || `${backendUrl}/public/icon/first.png`;
    const secondIcon = medalIcons?.second || `${backendUrl}/public/icon/second.png`;
    const thirdIcon = medalIcons?.third || `${backendUrl}/public/icon/third.png`;
    const quoteIcon = medalIcons?.quote;

    const playerRows = [...players]
        .sort((a, b) => a.rank - b.rank)
        .map((p) => {
            let rankContent = "";
            if (p.rank === 1) {
                rankContent = `
                  <img src="${firstIcon}" alt="1" style="width: 32px; height: 32px; display: inline-block; vertical-align: middle;" />
                `;
            } else if (p.rank === 2) {
                rankContent = `
                  <img src="${secondIcon}" alt="2" style="width: 32px; height: 32px; display: inline-block; vertical-align: middle;" />
                `;
            } else if (p.rank === 3) {
                rankContent = `
                  <img src="${thirdIcon}" alt="3" style="width: 32px; height: 32px; display: inline-block; vertical-align: middle;" />
                `;
            } else {
                rankContent = `
                  <span style="color: #475569; font-weight: 400; font-size: 16px; display: inline-block; width: 32px; text-align: center; line-height: 32px;">
                    ${p.rank}
                  </span>
                `;
            }

            const scoreContent = isWinnerOnly
                ? p.is_winner
                    ? '<span style="color: #059669; font-weight: bold;">Thắng</span>'
                    : '<span style="color: #94a3b8;">Thua</span>'
                : p.total_score;

            return `
              <tr style="border-bottom: 1px solid #f1f5f9; background: #ffffff;">
                <td style="padding: 12px; text-align: center; vertical-align: middle; width: 60px;">
                  ${rankContent}
                </td>
                <td style="padding: 12px; text-align: left; vertical-align: middle; color: #38322E; font-weight: 400; font-size: 16px;">
                  ${p.name}
                </td>
                <td style="padding: 12px; text-align: center; vertical-align: middle; color: #38322E; font-weight: 400; font-size: 16px;">
                  ${scoreContent}
                </td>
              </tr>
            `;
        })
        .join("");

    return `
      <link href="https://fonts.googleapis.com/css2?family=Barlow+Semi+Condensed:wght@400;500;700;800&display=swap" rel="stylesheet" />
      <div style="background-color: #fcf9f9; padding: 40px 20px; font-family: 'Barlow Semi Condensed', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; min-height: 100%;">
        <table align="center" border="0" cellpadding="0" cellspacing="0" width="600" style="max-width: 600px; width: 100%; border: 1px solid #ffedd5; overflow: hidden; background-color: #ffffff; box-shadow: 0 4px 20px rgba(253, 186, 116, 0.3); border-collapse: collapse;">
          <tr>
            <td style="padding: 0;">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="width: 100%; border-collapse: collapse; background-color: #8c6239;">
                <tr>
                  <td align="center" valign="middle" style="padding: 14px 20px; text-align: center;">
                    <h1 style="margin: 0; font-size: 24px; text-transform: uppercase; letter-spacing: 2px; font-weight: 700; color: #ffffff; line-height: 1.2;">VÁN CHƠI HOÀN TẤT!</h1>
                    <p style="margin: 4px 0 0; font-size: 20px; font-weight: 400; color: #ffffff; line-height: 1.2;">${match.board_game_name}</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          
          <!-- Main Content -->
          <tr>
            <td style="padding: 24px 32px;">
              
              <!-- Congratulations Block -->
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-bottom: 24px; border-radius: 16px;">
                <tr>
                  <td align="center" style="text-align: center; padding: 16px; background-color: #fff7ed; border: 1px dashed #fdba74; border-radius: 4px;">
                    <p style="margin: 0; color: #93653F; font-weight: bold; font-size: 16px; line-height: 1.5;">
                      ${buildMatchResultMessage(recipient, players, isWinnerOnly)}
                    </p>
                  </td>
                </tr>
              </table>

              <!-- Leaderboard Table -->
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="border-collapse: collapse; margin-bottom: 24px;">
                <thead>
                  <tr style="background: #EDEBE9;">
                    <th style="padding: 12px; text-align: center; color: #A3988F; font-weight: 500; font-size: 14px; width: 15%;">Hạng</th>
                    <th style="padding: 12px; text-align: left; color: #A3988F; font-weight: 500; font-size: 14px; width: 60%;">Người chơi</th>
                    <th style="padding: 12px; text-align: center; color: #A3988F; font-weight: 500; font-size: 14px; width: 25%;">${scoreHeader}</th>
                  </tr>
                </thead>
                <tbody>
                  ${playerRows}
                </tbody>
              </table>

              <!-- Note Block -->
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background: #FDE4D2; border-left: 4px solid #DB9763; border-radius: 4px;">
                <tr>
                  <td style="padding: 16px 20px; vertical-align: top; text-align: left;">
                    <p style="margin: 0; color: #38322E; font-size: 16px; font-weight: 400; line-height: 1.2; display: flex; align-items: center;">
                      ${quoteIcon 
                        ? `<img src="${quoteIcon}" alt="Icon" style="width: 20px; height: 20px; display: inline-block; vertical-align: middle; margin-right: 4px;" />`
                        : `<span style="font-size: 16px; margin-right: 4px; vertical-align: middle;">🕒</span>`
                      }
                      <span style="vertical-align: middle;">${formatPlayDate(match.play_date)}</span>
                    </p>
                    ${match.description ? `<p style="margin: 8px 0 0; color: #431407; font-style: italic; font-weight: 600; font-size: 16px; line-height: 1.5;">${match.description}</p>` : `<p style="margin: 8px 0 0; color: #431407; font-style: italic; font-weight: 600; font-size: 16px; line-height: 1.5;">Không có ghi chú nào cho ván này</p>`}
                  </td>
                </tr>
              </table>

              ${match.id ? `
              <!-- Action Button -->
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-top: 24px; text-align: center;">
                <tr>
                  <td align="center">
                    <a href="${process.env.FRONTEND_URL || "http://localhost:3000"}/history/${match.id}" style="background-color: #8c6239; color: #ffffff; padding: 12px 32px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 16px; display: inline-block; box-shadow: 0 4px 6px rgba(140, 98, 57, 0.2); font-family: 'Barlow Semi Condensed', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                      Chi tiết ván chơi
                    </a>
                  </td>
                </tr>
              </table>
              ` : ''}

            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td align="center" style="padding: 20px; text-align: center; color: #70655C; font-size: 13px; background-color: #FFF9F5; border-top: 1px solid #FDE4D2;">
              <p style="margin: 0;">Đây là email tự động từ ứng dụng BGSCORE.</p>
            </td>
          </tr>
        </table>
      </div>
    `;
};

/**
 * Gửi email thông báo kết quả ván đấu
 */
export const sendMatchResultEmail = async (match: MatchData, players: PlayerResult[]) => {
    const validEmailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const recipients = players.filter(
        (p): p is PlayerResult & { email: string } =>
            !!p.email && validEmailRegex.test(p.email) && !p.email.endsWith("@scorekeeper.local")
    );

    if (recipients.length === 0) {
        return [];
    }

    // Lấy medal icons từ DB
    let medalIcons: MedalIcons | undefined = undefined;
    try {
        const setting = await Setting.findOne({ key: "medal_icons" });
        if (setting?.value) {
            medalIcons = setting.value as MedalIcons;
        }
    } catch (dbError) {
        console.error("Lỗi khi đọc medal_icons từ Database:", dbError);
    }

    const subject = `[BGScore] Kết quả ván đấu: ${match.board_game_name}`;
    const results = await Promise.allSettled(
        recipients.map((recipient) =>
            sendMail(
                recipient.email,
                subject,
                buildMatchResultEmailHtml(match, players, recipient, medalIcons),
            ),
        ),
    );

    const errors: string[] = [];
    results.forEach((result, index) => {
        if (result.status === "rejected") {
            const errStr = result.reason?.message || String(result.reason);
            errors.push(`${recipients[index].email}: ${errStr}`);
            console.error(`❌ Lỗi khi gửi email kết quả tới ${recipients[index].email}:`, result.reason);
        }
    });

    if (errors.length === recipients.length) {
        throw new Error(`Gửi email thất bại cho toàn bộ người chơi (${errors.join("; ")})`);
    }

    return results;
};

/**
 * Gửi email chào mừng khi người chơi mới được tạo
 */
export const sendWelcomeEmail = async (user: IUser, password?: string) => {
    try {
        if (!user.email) {
            return;
        }

        const passwordSection = password
            ? `
          <tr>
            <td style="padding: 8px 0; color: #64748b; font-size: 14px;">Mật khẩu:</td>
            <td style="padding: 8px 0; text-align: right; color: #1e293b; font-weight: 600; font-size: 14px;"><code>${password}</code></td>
          </tr>
        `
            : "";

        const htmlContent = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e0e0e0; border-radius: 12px; overflow: hidden; background-color: #ffffff;">
        <div style="background: linear-gradient(135deg, #10b981 0%, #3b82f6 100%); padding: 40px 30px; text-align: center; color: white;">
          <div style="background: rgba(255, 255, 255, 0.2); width: 80px; height: 80px; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 20px; font-size: 40px;">
            👋
          </div>
          <h1 style="margin: 0; font-size: 28px; font-weight: 800; letter-spacing: -0.5px;">Chào mừng, ${user.name}!</h1>
          <p style="margin: 10px 0 0; opacity: 0.9; font-size: 16px;">Gia nhập cộng đồng Board Game Scorer</p>
        </div>
        
        <div style="padding: 40px 30px;">
          <p style="color: #334155; font-size: 16px; line-height: 1.6; margin-top: 0;">
            Chào mừng bạn đã chính thức trở thành một phần của hệ thống quản lý điểm số board game chuyên nghiệp nhất. 
            Tài khoản của bạn đã được khởi tạo thành công!
          </p>

          <div style="background: #f8fafc; border-radius: 12px; padding: 25px; margin: 30px 0; border: 1px solid #f1f5f9;">
            <h3 style="margin: 0 0 15px; color: #1e293b; font-size: 14px; text-transform: uppercase; letter-spacing: 1px;">Thông tin tài khoản của bạn:</h3>
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="padding: 8px 0; color: #64748b; font-size: 14px;">Họ tên:</td>
                <td style="padding: 8px 0; text-align: right; color: #1e293b; font-weight: 600; font-size: 14px;">${user.name}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #64748b; font-size: 14px;">Email:</td>
                <td style="padding: 8px 0; text-align: right; color: #1e293b; font-weight: 600; font-size: 14px;">${user.email}</td>
              </tr>
              ${passwordSection}
              <tr>
                <td style="padding: 8px 0; color: #64748b; font-size: 14px;">Vai trò:</td>
                <td style="padding: 8px 0; text-align: right;">
                  <span style="background: #e0f2fe; color: #0369a1; padding: 4px 10px; border-radius: 6px; font-size: 12px; font-weight: bold; display: inline-block;">
                    ${user.role === "ADMIN" ? "Quản trị viên" : "Người chơi"}
                  </span>
                </td>
              </tr>
            </table>
          </div>

          <div style="text-align: center; margin: 40px 0;">
            <a href="${process.env.FRONTEND_URL || "#"}" style="background: #1e293b; color: white; padding: 16px 32px; border-radius: 8px; text-decoration: none; font-weight: bold; display: inline-block; transition: all 0.3s ease;">
              Khám Phá Ngay
            </a>
          </div>

          <div style="border-top: 1px solid #f1f5f9; padding-top: 30px;">
            <p style="color: #64748b; font-size: 14px; line-height: 1.6; margin-bottom: 0;">
              Với Board Game Scorer, bạn có thể:
            </p>
            <ul style="color: #64748b; font-size: 14px; padding-left: 20px; line-height: 1.8;">
              <li>Theo dõi kết quả các ván đấu board game.</li>
              <li>Xem lịch sử và thống kê cá nhân (tỷ lệ thắng, số trận tham gia).</li>
              <li>Bảng xếp hạng người chơi cho từng tựa game.</li>
            </ul>
          </div>
        </div>

        <div style="background: #f8fafc; padding: 30px; text-align: center; color: #94a3b8; font-size: 12px; border-top: 1px solid #f1f5f9;">
          <p style="margin: 0 0 10px;">Đây là email tự động từ hệ thống Board Game Scorer.</p>
          <p style="margin: 0;">&copy; ${new Date().getFullYear()} Board Game Scorer. All rights reserved.</p>
        </div>
      </div>
    `;

        return await sendMail(
            user.email,
            `[Board Game Scorer] Chào mừng ${user.name} gia nhập hệ thống!`,
            htmlContent,
        );
    } catch (error) {
        console.error("❌ Lỗi khi gửi email chào mừng:", error);
    }
};

/**
 * Gửi email reset mật khẩu
 */
export const sendPasswordResetEmail = async (user: IUser, newPassword: string) => {
    try {
        if (!user.email) return;

        const htmlContent = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e0e0e0; border-radius: 12px; overflow: hidden; background-color: #ffffff;">
        <div style="background: linear-gradient(135deg, #ef4444 0%, #f97316 100%); padding: 40px 30px; text-align: center; color: white;">
          <h1 style="margin: 0; font-size: 24px; font-weight: 800;">Khôi phục mật khẩu</h1>
          <p style="margin: 10px 0 0; opacity: 0.9;">Mật khẩu mới của bạn đã được tạo</p>
        </div>
        
        <div style="padding: 40px 30px;">
          <p style="color: #334155; font-size: 16px; line-height: 1.6;">
            Xin chào ${user.name},<br>
            Chúng tôi đã nhận được yêu cầu khôi phục mật khẩu của bạn. Dưới đây là mật khẩu tạm thời mới của bạn:
          </p>

          <div style="background: #f8fafc; border-radius: 12px; padding: 25px; margin: 30px 0; text-align: center; border: 2px dashed #e2e8f0;">
            <p style="margin: 0 0 10px; color: #64748b; font-size: 12px; text-transform: uppercase;">Mật khẩu mới:</p>
            <span style="font-family: monospace; font-size: 28px; font-weight: bold; color: #1e293b; letter-spacing: 2px;">
              ${newPassword}
            </span>
          </div>

          <p style="color: #64748b; font-size: 14px; line-height: 1.6;">
            <strong>Lưu ý:</strong> Để bảo mật, vui lòng đăng nhập và đổi mật khẩu ngay sau khi nhận được email này.
          </p>

          <div style="text-align: center; margin: 40px 0;">
            <a href="${process.env.FRONTEND_URL || "#"}/login" style="background: #1e293b; color: white; padding: 16px 32px; border-radius: 8px; text-decoration: none; font-weight: bold; display: inline-block;">
              Đăng Nhập Ngay
            </a>
          </div>
        </div>

        <div style="background: #f8fafc; padding: 30px; text-align: center; color: #94a3b8; font-size: 12px; border-top: 1px solid #f1f5f9;">
          <p style="margin: 0;">Đây là email tự động từ hệ thống Board Game Scorer.</p>
        </div>
      </div>
    `;

        return await sendMail(
            user.email,
            `[Board Game Scorer] Khôi phục mật khẩu cho tài khoản ${user.name}`,
            htmlContent,
        );
    } catch (error) {
        console.error("❌ Lỗi khi gửi email reset mật khẩu:", error);
    }
};

