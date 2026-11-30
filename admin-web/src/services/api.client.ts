import axios from "axios";
import { toast } from "sonner";

const API_URL = `${process.env.NEXT_PUBLIC_API_URL}/api/v1`;

const apiClient = axios.create({
    baseURL: API_URL,
    headers: {
        "Content-Type": "application/json",
    },
});

// Thêm interceptor để đính kèm token vào mỗi request (nếu có)
apiClient.interceptors.request.use(
    (config) => {
        const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    },
);

// Thêm interceptor để xử lý lỗi response toàn cục
apiClient.interceptors.response.use(
    (response) => response,
    (error) => {
        const message = error.response?.data?.message || "Đã có lỗi xảy ra, vui lòng thử lại!";
        
        // Khi token hết hạn hoặc không hợp lệ (mã lỗi 401 Unauthorized)
        if (error.response?.status === 401) {
            if (typeof window !== "undefined") {
                localStorage.removeItem("token");
                localStorage.removeItem("user");
                
                // Chỉ chuyển hướng và hiển thị toast nếu không ở sẵn trang đăng nhập
                if (window.location.pathname !== "/login") {
                    toast.error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại!");
                    window.location.href = "/login";
                }
            }
        } else {
            toast.error(message);
        }
        
        return Promise.reject(error);
    }
);

export default apiClient;

