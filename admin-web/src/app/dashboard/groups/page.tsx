/* eslint-disable react-hooks/exhaustive-deps */
"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    Building2,
    Users,
    Gamepad2,
    CheckCircle2,
    Ban,
    Shield,
    Calendar,
    Mail,
    Search,
    Clock,
} from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import SearchInput from "@/components/ui/SearchInput";
import Pagination from "@/components/ui/Pagination";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import TableSkeleton from "@/components/ui/TableSkeleton";
import EmptyState from "@/components/ui/EmptyState";
import { groupService, GroupAdminItem } from "@/services/group.service";
import { toast } from "sonner";
import Image from "next/image";

export default function GroupsPage() {
    const [groups, setGroups] = useState<GroupAdminItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<"all" | "ACTIVE" | "SUSPENDED">("all");

    // Pagination states
    const [currentPage, setCurrentPage] = useState(1);
    const [pagination, setPagination] = useState({
        totalPages: 1,
        totalResults: 0,
        limit: 10,
    });

    // Action dialog states
    const [selectedGroup, setSelectedGroup] = useState<GroupAdminItem | null>(null);
    const [targetStatus, setTargetStatus] = useState<"ACTIVE" | "SUSPENDED">("SUSPENDED");
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);
    const [isUpdating, setIsUpdating] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchGroups();
        }, 300); // Debounce search

        return () => clearTimeout(timer);
    }, [searchQuery, statusFilter, currentPage]);

    const fetchGroups = async () => {
        try {
            setIsLoading(true);
            const res = await groupService.getAdminGroups({
                page: currentPage,
                limit: pagination.limit,
                search: searchQuery,
                status: statusFilter === "all" ? undefined : statusFilter,
            });
            const { results, totalPages, totalResults } = res.data;
            setGroups(results || []);
            setPagination((prev) => ({ ...prev, totalPages, totalResults }));
        } catch (err: any) {
            console.error("Failed to fetch groups", err);
            toast.error(err?.response?.data?.message || "Lỗi tải danh sách nhóm");
        } finally {
            setIsLoading(false);
        }
    };

    const handleOpenStatusModal = (group: GroupAdminItem, nextStatus: "ACTIVE" | "SUSPENDED") => {
        setSelectedGroup(group);
        setTargetStatus(nextStatus);
        setIsConfirmOpen(true);
    };

    const handleConfirmStatusChange = async () => {
        if (!selectedGroup) return;
        try {
            setIsUpdating(true);
            await groupService.updateGroupStatus(selectedGroup._id, targetStatus);
            toast.success(
                targetStatus === "SUSPENDED"
                    ? `Đã tạm dừng hoạt động nhóm "${selectedGroup.name}" thành công`
                    : `Đã kích hoạt lại nhóm "${selectedGroup.name}" thành công`
            );
            fetchGroups();
        } catch (err: any) {
            toast.error(err?.response?.data?.message || "Lỗi cập nhật trạng thái nhóm");
        } finally {
            setIsUpdating(false);
            setIsConfirmOpen(false);
            setSelectedGroup(null);
        }
    };

    const itemVariants = {
        hidden: { opacity: 0, y: 15 },
        show: { opacity: 1, y: 0 },
    };

    return (
        <div className="space-y-8 pb-20">
            <PageHeader
                title="Quản lý Nhóm (Groups)"
                description={`Danh sách toàn bộ ${pagination.totalResults} câu lạc bộ trên nền tảng HomeBoard và kiểm soát quyền truy cập.`}
            />

            {/* Filter Tabs & Search Bar */}
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-2 p-1 bg-surface border border-border rounded-2xl w-full md:w-auto">
                    <button
                        onClick={() => {
                            setStatusFilter("all");
                            setCurrentPage(1);
                        }}
                        className={`px-4 py-2 text-xs font-bold rounded-xl transition-all ${
                            statusFilter === "all"
                                ? "bg-primary text-white shadow-sm"
                                : "text-text-secondary hover:text-text-primary"
                        }`}
                    >
                        Tất cả
                    </button>
                    <button
                        onClick={() => {
                            setStatusFilter("ACTIVE");
                            setCurrentPage(1);
                        }}
                        className={`px-4 py-2 text-xs font-bold rounded-xl transition-all ${
                            statusFilter === "ACTIVE"
                                ? "bg-emerald-500 text-white shadow-sm"
                                : "text-text-secondary hover:text-emerald-500"
                        }`}
                    >
                        Hoạt động
                    </button>
                    <button
                        onClick={() => {
                            setStatusFilter("SUSPENDED");
                            setCurrentPage(1);
                        }}
                        className={`px-4 py-2 text-xs font-bold rounded-xl transition-all ${
                            statusFilter === "SUSPENDED"
                                ? "bg-red-500 text-white shadow-sm"
                                : "text-text-secondary hover:text-red-500"
                        }`}
                    >
                        Tạm dừng
                    </button>
                </div>

                <div className="w-full md:w-80">
                    <SearchInput
                        value={searchQuery}
                        onChange={(val) => {
                            setSearchQuery(val);
                            setCurrentPage(1);
                        }}
                        placeholder="Tìm theo tên hoặc slug nhóm..."
                    />
                </div>
            </div>

            {/* Data Table */}
            <AnimatePresence mode="popLayout">
                {isLoading ? (
                    <TableSkeleton columns={7} rows={8} hasAvatar={true} />
                ) : groups.length > 0 ? (
                    <>
                        <div className="bg-surface rounded-2xl border border-accent border-opacity-10 overflow-hidden shadow-sm">
                            <div className="overflow-x-auto no-scrollbar">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="bg-background/50">
                                            <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary">
                                                Câu lạc bộ
                                            </th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary">
                                                Slug định danh
                                            </th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary">
                                                Leader / Trưởng nhóm
                                            </th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary text-center">
                                                Thành viên
                                            </th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary text-center">
                                                Trận đấu
                                            </th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary text-center">
                                                Trạng thái
                                            </th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-text-secondary text-right">
                                                Thao tác
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-accent divide-opacity-10">
                                        {groups.map((group) => {
                                            const isSuspended = group.status === "SUSPENDED";

                                            return (
                                                <motion.tr
                                                    key={group._id}
                                                    variants={itemVariants}
                                                    initial="hidden"
                                                    animate="show"
                                                    exit={{ opacity: 0, x: -20 }}
                                                    className="hover:bg-accent/5 transition-colors group"
                                                >
                                                    {/* Nhóm & Avatar */}
                                                    <td className="px-6 py-4">
                                                        <div className="flex items-center gap-3">
                                                            <div className="relative w-11 h-11 rounded-xl overflow-hidden border border-accent border-opacity-10 flex-shrink-0 bg-primary/10 flex items-center justify-center font-black text-primary">
                                                                {group.avatar_url ? (
                                                                    <Image
                                                                        src={group.avatar_url}
                                                                        alt={group.name}
                                                                        fill
                                                                        className="object-cover"
                                                                    />
                                                                ) : (
                                                                    group.name.slice(0, 2).toUpperCase()
                                                                )}
                                                            </div>
                                                            <div className="min-w-0">
                                                                <div className="flex items-center gap-2">
                                                                    <p className="font-bold text-text-primary group-hover:text-primary transition-colors truncate">
                                                                        {group.name}
                                                                    </p>
                                                                    {group.is_default && (
                                                                        <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-black uppercase tracking-wider">
                                                                            Mặc định
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                {group.description && (
                                                                    <p className="text-text-secondary text-xs truncate max-w-[200px]">
                                                                        {group.description}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </td>

                                                    {/* Slug */}
                                                    <td className="px-6 py-4">
                                                        <code className="text-xs px-2.5 py-1 rounded-lg bg-background border border-border text-text-secondary font-mono">
                                                            {group.slug}
                                                        </code>
                                                    </td>

                                                    {/* Leader */}
                                                    <td className="px-6 py-4">
                                                        <div className="flex items-center gap-2.5">
                                                            <div className="w-8 h-8 rounded-full bg-accent/10 border border-border flex items-center justify-center text-xs font-bold text-text-primary overflow-hidden shrink-0">
                                                                {group.created_by?.avatar_url ? (
                                                                    <Image
                                                                        src={group.created_by.avatar_url}
                                                                        alt={group.created_by.name || "Leader"}
                                                                        width={32}
                                                                        height={32}
                                                                        className="object-cover"
                                                                    />
                                                                ) : (
                                                                    (group.created_by?.name || "U").slice(0, 1).toUpperCase()
                                                                )}
                                                            </div>
                                                            <div className="min-w-0">
                                                                <p className="text-xs font-bold text-text-primary truncate">
                                                                    {group.created_by?.name || "Chưa xác định"}
                                                                </p>
                                                                <p className="text-[11px] text-text-secondary truncate">
                                                                    {group.created_by?.email || "—"}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </td>

                                                    {/* Thành viên */}
                                                    <td className="px-6 py-4 text-center">
                                                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-background border border-border text-xs font-bold text-text-primary">
                                                            <Users size={13} className="text-primary/70" />
                                                            <span>{group.member_count}</span>
                                                        </div>
                                                    </td>

                                                    {/* Trận đấu */}
                                                    <td className="px-6 py-4 text-center">
                                                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-background border border-border text-xs font-bold text-text-primary">
                                                            <Gamepad2 size={13} className="text-primary/70" />
                                                            <span>{group.match_count}</span>
                                                        </div>
                                                    </td>

                                                    {/* Trạng thái */}
                                                    <td className="px-6 py-4 text-center">
                                                        {isSuspended ? (
                                                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/10 text-red-500 text-xs font-bold">
                                                                <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                                                                Tạm dừng
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-500 text-xs font-bold">
                                                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                                                Hoạt động
                                                            </span>
                                                        )}
                                                    </td>

                                                    {/* Thao tác */}
                                                    <td className="px-6 py-4 text-right">
                                                        {group.is_default ? (
                                                            <span className="text-xs text-text-secondary/60 italic">Hệ thống</span>
                                                        ) : isSuspended ? (
                                                            <button
                                                                onClick={() => handleOpenStatusModal(group, "ACTIVE")}
                                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500 text-emerald-500 hover:text-white rounded-xl text-xs font-bold transition-all"
                                                                title="Kích hoạt lại nhóm"
                                                            >
                                                                <CheckCircle2 size={14} />
                                                                <span>Kích hoạt</span>
                                                            </button>
                                                        ) : (
                                                            <button
                                                                onClick={() => handleOpenStatusModal(group, "SUSPENDED")}
                                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white rounded-xl text-xs font-bold transition-all"
                                                                title="Tạm dừng hoạt động nhóm"
                                                            >
                                                                <Ban size={14} />
                                                                <span>Tạm dừng</span>
                                                            </button>
                                                        )}
                                                    </td>
                                                </motion.tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Pagination */}
                        <Pagination
                            currentPage={currentPage}
                            totalPages={pagination.totalPages}
                            onPageChange={setCurrentPage}
                            isLoading={isLoading}
                        />
                    </>
                ) : (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                        <EmptyState
                            icon={Building2}
                            title="Không tìm thấy câu lạc bộ nào"
                            description="Hãy thử thay đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái."
                        />
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Confirm Modal */}
            <ConfirmDialog
                isOpen={isConfirmOpen}
                title={targetStatus === "SUSPENDED" ? "Tạm dừng hoạt động nhóm?" : "Kích hoạt lại nhóm?"}
                message={
                    targetStatus === "SUSPENDED"
                        ? `Bạn có chắc chắn muốn tạm dừng câu lạc bộ "${selectedGroup?.name}"? Khi bị tạm dừng, các thành viên thông thường của nhóm sẽ không thể xem bảng xếp hạng, lịch sử hay ghi điểm ván đấu mới.`
                        : `Kích hoạt lại câu lạc bộ "${selectedGroup?.name}"? Nhóm sẽ hoạt động bình thường trở lại ngay lập tức.`
                }
                onConfirm={handleConfirmStatusChange}
                onCancel={() => {
                    setIsConfirmOpen(false);
                    setSelectedGroup(null);
                }}
                confirmText={targetStatus === "SUSPENDED" ? "Xác nhận tạm dừng" : "Kích hoạt nhóm"}
                type={targetStatus === "SUSPENDED" ? "danger" : "info"}
            />
        </div>
    );
}
