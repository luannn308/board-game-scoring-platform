"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Gamepad2, History, Users, Settings, LogOut, Tags, Lock, Trophy, ShieldAlert, X, Building2 } from "lucide-react";
import { motion } from "framer-motion";
import { authService } from "@/services/auth.service";
import { useRouter } from "next/navigation";
import ChangePasswordModal from "../auth/ChangePasswordModal";
import ThemeToggle from "./ThemeToggle";

interface SidebarProps {
    isOpen?: boolean;
    onClose?: () => void;
}

const Sidebar = ({ isOpen = false, onClose }: SidebarProps) => {
    const pathname = usePathname();
    const router = useRouter();
    const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
    const [user, setUser] = useState<any>(null);

    useEffect(() => {
        const storedUser = localStorage.getItem("user");
        if (storedUser) {
            try {
                setUser(JSON.parse(storedUser));
            } catch (e) {
                console.error(e);
            }
        }
    }, []);

    const menuGroups = [
        {
            title: "Chính",
            items: [
                { name: "Tổng quan", href: "/dashboard", icon: LayoutDashboard },
                { name: "Board Games", href: "/dashboard/games", icon: Gamepad2 },
                { name: "Lịch sử đấu", href: "/dashboard/matches", icon: History },
                { name: "Leaderboard", href: "/dashboard/leaderboard", icon: Trophy },
            ],
        },
        {
            title: "Quản lý",
            items: [
                { name: "Quản lý Nhóm", href: "/dashboard/groups", icon: Building2, adminOnly: true },
                { name: "Người chơi", href: "/dashboard/players", icon: Users },
                { name: "Thể loại", href: "/dashboard/categories", icon: Tags },
                { name: "Audit Logs", href: "/dashboard/audit-logs", icon: ShieldAlert, adminOnly: true },
                { name: "Cài đặt", href: "/dashboard/settings", icon: Settings },
            ],
        },
    ];

    const handleLogout = () => {
        authService.logout();
        router.push("/login");
    };

    return (
        <>
            {/* Backdrop for Mobile */}
            {isOpen && (
                <div 
                    className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
                    onClick={onClose}
                />
            )}

            <aside className={`w-[260px] bg-surface border-r border-border h-screen flex flex-col fixed inset-y-0 left-0 z-50 lg:sticky lg:translate-x-0 transition-transform duration-300 ease-in-out shadow-xl ${
                isOpen ? "translate-x-0" : "-translate-x-full"
            }`}>
                {/* Logo & Close Button */}
                <div className="p-8 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div>
                            <span className="text-text-primary font-black text-lg leading-tight tracking-tight block">Home <span className="text-primary">Board</span></span>
                            <p className="text-text-secondary/50 text-[10px] uppercase tracking-widest font-bold">Admin Console</p>
                        </div>
                    </div>
                    {/* Close button on Mobile */}
                    <button 
                        onClick={onClose}
                        className="lg:hidden p-1.5 text-text-secondary hover:text-text-primary hover:bg-black/5 dark:hover:bg-white/5 rounded-lg transition-all"
                    >
                        <X size={18} />
                    </button>
                </div>

            {/* Navigation */}
            <nav className="flex-1 px-4">
                {menuGroups.map((group, idx) => (
                    <div key={idx} className="mb-6">
                        <h2 className="heading-category">{group.title}</h2>
                        <div className="space-y-1">
                            {group.items.map((item) => {
                                // Ẩn các chức năng yêu cầu Admin nếu user không phải Admin
                                if (item.adminOnly && user?.role !== "ADMIN") {
                                    return null;
                                }

                                const isActive = pathname === item.href;
                                return (
                                    <Link key={item.name} href={item.href}>
                                        <motion.div
                                            whileHover={{ x: 4 }}
                                            whileTap={{ scale: 0.98 }}
                                            className={isActive ? "sidebar-item-active" : "sidebar-item"}
                                        >
                                            <item.icon size={20} />
                                            <span className="font-medium flex-1">{item.name}</span>
                                            {isActive && (
                                                <motion.div
                                                    layoutId="active-pill"
                                                    className="w-1 h-4 bg-primary rounded-full shadow-neon"
                                                />
                                            )}
                                        </motion.div>
                                    </Link>
                                );
                            })}
                        </div>
                    </div>
                ))}
            </nav>

            {/* Settings & Logout */}
            <div className="p-4 border-t border-border space-y-1">
                <ThemeToggle />

                <button 
                    onClick={() => setIsChangePasswordOpen(true)}
                    className="w-full sidebar-item"
                >
                    <Lock size={20} />
                    <span className="font-medium">Đổi mật khẩu</span>
                </button>
                
                <button onClick={handleLogout} className="w-full sidebar-item hover:bg-error/10 hover:text-error group transition-all">
                    <LogOut size={20} className="group-hover:text-error transition-colors" />
                    <span className="font-medium group-hover:text-error transition-colors">Đăng xuất</span>
                </button>
            </div>

            </aside>

            <ChangePasswordModal 
                isOpen={isChangePasswordOpen}
                onClose={() => setIsChangePasswordOpen(false)}
            />
        </>
    );
};

export default Sidebar;
