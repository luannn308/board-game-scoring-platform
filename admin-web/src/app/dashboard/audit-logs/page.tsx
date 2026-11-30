'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { History, ShieldAlert } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

import PageHeader from '@/components/ui/PageHeader';
import Pagination from '@/components/ui/Pagination';
import TableSkeleton from '@/components/ui/TableSkeleton';
import EmptyState from '@/components/ui/EmptyState';

import { auditLogService, AuditLog, AuditLogFilters } from '@/services/audit-log.service';
import AuditLogFilter from '@/components/dashboard/audit-logs/AuditLogFilter';
import AuditLogTable from '@/components/dashboard/audit-logs/AuditLogTable';
import AuditLogDetailDrawer from '@/components/dashboard/audit-logs/AuditLogDetailDrawer';

export default function AuditLogsPage() {
  const router = useRouter();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // State bộ lọc chính (kích hoạt fetch API)
  const [filters, setFilters] = useState<AuditLogFilters>({
    page: 1,
    limit: 10,
    action: '',
    resource: '',
    startDate: '',
    endDate: '',
    search: '',
    actor: '',
  });

  // State nháp cho các ô text input để thực hiện debounce
  const [searchText, setSearchText] = useState('');
  const [actorText, setActorText] = useState('');

  // Pagination meta
  const [pagination, setPagination] = useState({
    totalPages: 1,
    totalResults: 0,
  });

  // Modal / Drawer state
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // 1. Kiểm tra quyền truy cập (Role Guard)
  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (!storedUser) {
      router.push('/login');
      return;
    }
    try {
      const user = JSON.parse(storedUser);
      if (user.role === 'ADMIN') {
        setIsAdmin(true);
      } else {
        setIsAdmin(false);
        toast.error('Bạn không có quyền truy cập vào khu vực Lịch sử hệ thống (Audit Logs)!');
        router.push('/dashboard');
      }
    } catch (err) {
      router.push('/login');
    }
  }, [router]);

  // 2. Debounce ô nhập tìm kiếm nội dung
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) => ({ ...prev, search: searchText, page: 1 }));
    }, 450);
    return () => clearTimeout(timer);
  }, [searchText]);

  // 3. Debounce ô nhập tên người thực hiện (actor)
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) => ({ ...prev, actor: actorText, page: 1 }));
    }, 450);
    return () => clearTimeout(timer);
  }, [actorText]);

  // 4. Hàm fetch danh sách log từ API
  const fetchAuditLogs = useCallback(async () => {
    if (isAdmin !== true) return;
    
    try {
      setIsLoading(true);
      const res = await auditLogService.getAuditLogs(filters);
      if (res.success && res.data) {
        setLogs(res.data.results || []);
        setPagination({
          totalPages: res.data.totalPages || 1,
          totalResults: res.data.totalResults || 0,
        });
      }
    } catch (err) {
      // Lỗi được api.client.ts hiển thị toast tự động
    } finally {
      setIsLoading(false);
    }
  }, [filters, isAdmin]);

  useEffect(() => {
    fetchAuditLogs();
  }, [fetchAuditLogs]);

  // Handler thay đổi bộ lọc (dropdown, date)
  const handleFilterChange = (newFilters: AuditLogFilters) => {
    // Nếu có sự thay đổi về search/actor, chúng ta cập nhật state nháp để chạy debounce
    if (newFilters.search !== undefined && newFilters.search !== searchText) {
      setSearchText(newFilters.search);
    }
    if (newFilters.actor !== undefined && newFilters.actor !== actorText) {
      setActorText(newFilters.actor);
    }

    // Các bộ lọc khác (dropdown, date) hoặc page được set trực tiếp để gọi API
    setFilters((prev) => ({
      ...prev,
      ...newFilters,
      // Reset về page 1 nếu thay đổi filter khác, trừ khi đang đổi page
      page: newFilters.page !== undefined ? newFilters.page : 1,
    }));
  };

  // Handler đặt lại bộ lọc về mặc định
  const handleResetFilters = () => {
    setSearchText('');
    setActorText('');
    setFilters({
      page: 1,
      limit: 10,
      action: '',
      resource: '',
      startDate: '',
      endDate: '',
      search: '',
      actor: '',
    });
  };

  // Handler chọn xem chi tiết log
  const handleSelectLog = (log: AuditLog) => {
    setSelectedLog(log);
    setIsDrawerOpen(true);
  };

  // Nếu chưa check xong role, hiển thị skeleton loading màn hình
  if (isAdmin === null) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] bg-background">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full"
        />
      </div>
    );
  }

  // Nếu không phải admin, không render nội dung trang
  if (isAdmin === false) {
    return null;
  }

  return (
    <div className="space-y-8 pb-20">
      {/* Tiêu đề trang */}
      <PageHeader
        title="Lịch sử hệ thống (Audit Logs)"
        description="Ghi nhận vết hoạt động, thay đổi dữ liệu của các quản trị viên và hệ thống."
      />

      {/* Khu vực bộ lọc */}
      <AuditLogFilter
        filters={{ ...filters, search: searchText, actor: actorText }}
        onChange={handleFilterChange}
        onReset={handleResetFilters}
      />

      {/* Bảng dữ liệu / Loading / Trạng thái trống */}
      <div className="mt-8">
        <AnimatePresence mode="popLayout">
          {isLoading ? (
            <TableSkeleton columns={6} rows={10} />
          ) : logs.length > 0 ? (
            <>
              {/* Bảng Audit Log */}
              <AuditLogTable logs={logs} onSelectLog={handleSelectLog} />

              {/* Phân trang */}
              <Pagination
                currentPage={filters.page || 1}
                totalPages={pagination.totalPages}
                onPageChange={(page) => handleFilterChange({ page })}
                isLoading={isLoading}
              />
            </>
          ) : (
            <EmptyState
              icon={History}
              title="Không tìm thấy log hoạt động nào"
              description="Hãy thử điều chỉnh lại bộ lọc hoặc khoảng thời gian tìm kiếm."
            />
          )}
        </AnimatePresence>
      </div>

      {/* Drawer xem chi tiết log & so sánh JSON diff */}
      <AuditLogDetailDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        log={selectedLog}
      />
    </div>
  );
}
