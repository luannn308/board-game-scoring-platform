/**
 * Loại bỏ dấu tiếng Việt khỏi chuỗi
 */
export const removeAccents = (str: string): string => {
    return str
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D")
        .trim();
};

/**
 * Tạo slug từ chuỗi (không dấu, không ký tự đặc biệt, nối bằng dấu gạch ngang)
 */
export const slugify = (str: string): string => {
    return removeAccents(str)
        .toLowerCase()
        .replace(/[^a-z0-9\s-.]/g, "") // Giữ lại chữ thường, số, khoảng trắng, gạch ngang, dấu chấm
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-");
};

/**
 * Tạo slug URL chuẩn SEO từ chuỗi (không dấu, không ký tự đặc biệt, nối bằng dấu gạch ngang)
 */
export const toUrlSlug = (str: string, fallback = "board-game"): string => {
    const cleaned = removeAccents(str)
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, " ")
        .trim()
        .replace(/[\s-]+/g, "-")
        .replace(/^-+|-+$/g, "");
    return cleaned || fallback;
};

/**
 * Escape ký tự đặc biệt trước khi dùng trong RegExp
 */
export const escapeRegex = (str: string): string => {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

/**
 * Tạo snake_case key từ chuỗi (không dấu, nối bằng dấu gạch dưới, dùng cho faction id)
 * Ví dụ: "Mèo Marquise" -> "meo_marquise"
 */
export const toSnakeKey = (str: string): string => {
    return removeAccents(str)
        .toLowerCase()
        .replace(/[^a-z0-9\s_]/g, "")
        .trim()
        .replace(/\s+/g, "_")
        .replace(/_+/g, "_");
};
