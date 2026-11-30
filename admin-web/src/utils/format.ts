export const formatDate = (date?: string): string => {
    if (!date) return "Chưa có";
    return new Date(date).toLocaleDateString("vi-VN");
};

export const formatDateTime = (dateStr?: string): string => {
    if (!dateStr) return "Chưa có";
    return new Date(dateStr).toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
};

export const formatNumber = (value?: number): string => {
    if (value === undefined || value === null) return "0";
    return Number.isInteger(value) ? String(value) : value.toFixed(2);
};

export const getWinRateClass = (rate = 0): string => {
    if (rate >= 50) return "text-emerald-600";
    if (rate >= 30) return "text-primary";
    return "text-red-500";
};

export const getLastPlaceRateClass = (rate = 0): string => {
    if (rate <= 15) return "text-emerald-600";
    if (rate <= 30) return "text-primary";
    return "text-red-500";
};

/**
 * Chuyển chuỗi tiếng Việt có dấu thành snake_case key không dấu
 * Ví dụ: "Mèo Marquise" -> "meo_marquise"
 */
export const toSnakeKey = (str: string): string => {
    return str
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D")
        .toLowerCase()
        .replace(/[^a-z0-9\s_]/g, "")
        .trim()
        .replace(/\s+/g, "_")
        .replace(/_+/g, "_");
};
