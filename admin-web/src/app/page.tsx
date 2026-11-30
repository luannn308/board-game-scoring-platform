'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Gamepad2, ArrowRight, ShieldCheck, Zap, LayoutDashboard } from 'lucide-react';
import Link from 'next/link';

export default function Home() {
  const router = useRouter();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      setIsLoggedIn(true);
      // Tự động chuyển hướng vào dashboard nếu đã đăng nhập
      router.push('/dashboard');
    } else {
      setIsLoading(false);
    }
  }, [router]);

  if (isLoading && isLoggedIn) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full"
        />
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-background relative overflow-hidden flex flex-col items-center justify-center p-6">
      {/* Background Decorative Elements */}
      <div className="absolute top-[-20%] left-[-20%] w-[60%] h-[60%] bg-primary/10 rounded-full blur-[120px] animate-pulse pointer-events-none"></div>
      <div className="absolute bottom-[-20%] right-[-20%] w-[60%] h-[60%] bg-secondary/15 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="absolute top-[40%] right-[10%] w-[30%] h-[30%] bg-purple-500/5 rounded-full blur-[100px] pointer-events-none"></div>

      <div className="z-10 max-w-4xl w-full text-center space-y-12">
        {/* Logo & Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="space-y-4"
        >
          <div className="w-20 h-20 bg-surface/50 mx-auto rounded-xl flex items-center justify-center shadow-neon mb-8 border border-primary/30 relative group overflow-hidden">
            <div className="absolute inset-0 bg-primary/10 rounded-xl blur-md opacity-70 group-hover:opacity-100 transition-opacity"></div>
            <Gamepad2 className="text-primary w-10 h-10 relative z-10 animate-pulse" />
          </div>
          <h1 className="text-5xl md:text-6xl font-black text-text-primary tracking-tight">
            Board Game <span className="text-primary drop-shadow-[0_0_10px_rgba(255,94,0,0.3)]">Scoring</span>
          </h1>
          <p className="text-xl md:text-2xl text-text-secondary font-medium max-w-2xl mx-auto leading-relaxed">
            Hệ thống quản trị và tính điểm Board Game chuyên nghiệp, tối giản và hiện đại.
          </p>
        </motion.div>

        {/* Features Grid */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3, duration: 0.5 }}
          className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left"
        >
          <div className="glass-card p-6 rounded-xl border border-white/5 hover:border-primary/30 transition-all duration-300 hover:-translate-y-1 group">
            <ShieldCheck className="text-primary w-8 h-8 mb-4 group-hover:scale-110 transition-transform" />
            <h3 className="font-bold text-lg text-text-primary">Bảo mật & Phân quyền</h3>
            <p className="text-sm text-text-secondary mt-2">Quản lý người chơi và phân quyền Admin chặt chẽ.</p>
          </div>
          <div className="glass-card p-6 rounded-xl border border-white/5 hover:border-primary/30 transition-all duration-300 hover:-translate-y-1 group">
            <Zap className="text-primary w-8 h-8 mb-4 group-hover:scale-110 transition-transform" />
            <h3 className="font-bold text-lg text-text-primary">Tốc độ & Hiệu năng</h3>
            <p className="text-sm text-text-secondary mt-2">Giao diện Next.js tối ưu, phản hồi tức thì mọi thao tác.</p>
          </div>
          <div className="glass-card p-6 rounded-xl border border-white/5 hover:border-primary/30 transition-all duration-300 hover:-translate-y-1 group">
            <LayoutDashboard className="text-primary w-8 h-8 mb-4 group-hover:scale-110 transition-transform" />
            <h3 className="font-bold text-lg text-text-primary">Dashboard Trực quan</h3>
            <p className="text-sm text-text-secondary mt-2">Theo dõi thống kê và lịch sử trận đấu một cách dễ dàng.</p>
          </div>
        </motion.div>

        {/* Action Button */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6, duration: 0.5 }}
        >
          <Link 
            href="/login" 
            className="group relative inline-flex items-center justify-center px-10 py-5 rounded-xl font-black text-lg transition-all duration-300 hover:-translate-y-1 overflow-hidden border border-primary/50 shadow-neon hover:shadow-neon-strong"
          >
            {/* Slide-in gradient background */}
            <div className="absolute inset-0 bg-gradient-to-r from-primary via-orange-500 to-yellow-500 -translate-x-full group-hover:translate-x-0 transition-transform duration-500 ease-out z-0"></div>
            {/* Inside dark panel that disappears on hover */}
            <div className="absolute inset-[1px] bg-[#0B0F19] rounded-[11px] group-hover:opacity-0 transition-opacity duration-300 z-10"></div>
            {/* Text and Icon */}
            <span className="relative z-20 flex items-center gap-3 text-primary group-hover:text-white transition-colors duration-300">
              Vào hệ thống quản trị
              <ArrowRight className="group-hover:translate-x-2 transition-transform duration-300" />
            </span>
          </Link>
          <p className="mt-6 text-sm text-text-secondary font-medium">
            Phiên bản Admin Console v1.0 • Phát triển bởi Google Deepmind
          </p>
        </motion.div>
      </div>

      {/* Footer Decoration */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-8 opacity-25">
        <span className="text-xs font-bold tracking-[0.3em] text-text-secondary uppercase">Strategy</span>
        <span className="text-xs font-bold tracking-[0.3em] text-text-secondary uppercase">Tactics</span>
        <span className="text-xs font-bold tracking-[0.3em] text-text-secondary uppercase">Victory</span>
      </div>
    </main>
  );
}
