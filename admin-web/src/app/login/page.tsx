"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { authService } from "@/services/auth.service";

export default function LoginPage() {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    
    // Forgot password states
    const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);
    const [forgotEmail, setForgotEmail] = useState("");
    const [forgotLoading, setForgotLoading] = useState(false);
    const [forgotMessage, setForgotMessage] = useState({ type: "", text: "" });

    const router = useRouter();

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError("");

        try {
            const res = await authService.login({ email, password });

            if (res.success) {
                router.push("/");
            } else {
                setError(res.message || "Đăng nhập thất bại");
            }
        } catch (err: any) {
            setError(err.response?.data?.message || "Đăng nhập thất bại. Vui lòng kiểm tra lại kết nối.");
        } finally {
            setLoading(false);
        }
    };

    const handleForgotPassword = async (e: React.FormEvent) => {
        e.preventDefault();
        setForgotLoading(true);
        setForgotMessage({ type: "", text: "" });

        try {
            const res = await authService.forgotPassword(forgotEmail);
            if (res.success) {
                setForgotMessage({ type: "success", text: "Mật khẩu mới đã được gửi vào email của bạn!" });
                setTimeout(() => {
                    setIsForgotModalOpen(false);
                    setForgotEmail("");
                    setForgotMessage({ type: "", text: "" });
                }, 3000);
            } else {
                setForgotMessage({ type: "error", text: res.message || "Có lỗi xảy ra" });
            }
        } catch (err: any) {
            setForgotMessage({ type: "error", text: err.response?.data?.message || "Không thể gửi yêu cầu reset mật khẩu" });
        } finally {
            setForgotLoading(false);
        }
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-background p-4 relative overflow-hidden">
            {/* Background Decorative Elements */}
            <div className="absolute top-[-20%] left-[-20%] w-[60%] h-[60%] bg-primary/10 rounded-full blur-[120px] animate-pulse pointer-events-none"></div>
            <div className="absolute bottom-[-20%] right-[-20%] w-[60%] h-[60%] bg-secondary/15 rounded-full blur-[120px] pointer-events-none"></div>

            <div className="w-full max-w-md glass-card p-8 rounded-xl border border-white/5 relative z-10">
                <div className="text-center mb-8 gap-1 flex flex-col">
                    <h1 className="text-3xl font-black text-text-primary tracking-tight">Board Game <span className="text-primary drop-shadow-[0_0_10px_rgba(255,94,0,0.3)]">Scoring</span></h1>
                    <p className="text-sm text-text-secondary">Admin Console Login</p>
                </div>

                <form onSubmit={handleLogin} className="space-y-6">
                    <div>
                        <label className="block text-sm font-semibold text-text-secondary mb-2" htmlFor="email">
                            Email
                        </label>
                        <input
                            id="email"
                            type="email"
                            required
                            className="w-full px-4 py-3 rounded-xl border border-white/10 focus:border-primary/85 focus:ring-2 focus:ring-primary/20 outline-none transition-all bg-surface/50 text-text-primary placeholder:text-text-secondary/30"
                            placeholder="admin@boardgame.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                        />
                    </div>

                    <div>
                        <div className="flex items-center justify-between mb-2">
                            <label className="block text-sm font-semibold text-text-secondary" htmlFor="password">
                                Mật khẩu
                            </label>
                            <button 
                                type="button"
                                onClick={() => setIsForgotModalOpen(true)}
                                className="text-sm text-primary hover:underline font-medium"
                            >
                                Quên mật khẩu?
                            </button>
                        </div>
                        <input
                            id="password"
                            type="password"
                            required
                            className="w-full px-4 py-3 rounded-xl border border-white/10 focus:border-primary/85 focus:ring-2 focus:ring-primary/20 outline-none transition-all bg-surface/50 text-text-primary placeholder:text-text-secondary/30"
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                        />
                    </div>

                    {error && <p className="text-error text-sm text-center font-medium">{error}</p>}

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-primary hover:bg-primary/95 text-white py-3 rounded-xl font-bold transition-all shadow-neon hover:shadow-neon-strong active:scale-[0.98] disabled:opacity-50"
                    >
                        {loading ? "Đang xử lý..." : "Đăng nhập"}
                    </button>
                </form>
            </div>

            {/* Forgot Password Modal */}
            {isForgotModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
                    <div className="w-full max-w-sm glass-card rounded-xl p-6 border border-white/10 shadow-glass">
                        <h3 className="text-xl font-bold text-text-primary mb-4">Quên mật khẩu?</h3>
                        <p className="text-sm text-text-secondary mb-6 leading-relaxed">
                            Nhập email của bạn, chúng tôi sẽ gửi một mật khẩu mới ngẫu nhiên.
                        </p>
                        <form onSubmit={handleForgotPassword} className="space-y-4">
                            <input
                                type="email"
                                required
                                className="w-full px-4 py-3 rounded-xl border border-white/10 focus:border-primary/85 focus:ring-2 focus:ring-primary/20 outline-none transition-all bg-surface/50 text-text-primary placeholder:text-text-secondary/30"
                                placeholder="Email của bạn"
                                value={forgotEmail}
                                onChange={(e) => setForgotEmail(e.target.value)}
                            />
                            
                            {forgotMessage.text && (
                                <p className={`text-sm font-medium ${forgotMessage.type === 'success' ? 'text-green-400' : 'text-error'}`}>
                                    {forgotMessage.text}
                                </p>
                            )}

                            <div className="flex gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setIsForgotModalOpen(false)}
                                    className="flex-1 px-4 py-3 rounded-xl border border-white/10 font-semibold text-text-secondary hover:bg-white/5 transition-all"
                                >
                                    Hủy
                                </button>
                                <button
                                    type="submit"
                                    disabled={forgotLoading}
                                    className="flex-2 px-6 py-3 rounded-xl bg-primary text-white font-bold hover:bg-primary/95 transition-all disabled:opacity-50 shadow-neon"
                                >
                                    {forgotLoading ? "Đang gửi..." : "Gửi mật khẩu"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

