import type { Config } from "tailwindcss";

const config: Config = {
    darkMode: "class",
    content: [
        "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
        "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
        "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    ],
    theme: {
        extend: {
            colors: {
                background: "var(--background)",
                surface: "var(--surface)",
                primary: {
                    DEFAULT: "#FF5E00", // Cam BGG
                    foreground: "#FFFFFF",
                },
                secondary: {
                    DEFAULT: "#3F8CFF", // Xanh Neon/Sci-fi làm màu phụ trợ
                    foreground: "#FFFFFF",
                },
                text: {
                    primary: "var(--text-primary)",
                    secondary: "var(--text-secondary)",
                },
                border: "var(--border-color)",
                success: "#10B981", // Emerald-500
                error: "#EF4444", // Red-500
                accent: "#FF5E00", // Cam viền sáng
            },
            borderRadius: {
                xl: "12px", // Giảm bo góc theo kế hoạch
                lg: "8px",
            },
            boxShadow: {
                premium: "0 10px 30px -10px rgba(0, 0, 0, 0.7)",
                neon: "0 0 15px rgba(255, 94, 0, 0.35)",
                "neon-strong": "0 0 25px rgba(255, 94, 0, 0.6)",
                "glass": "var(--shadow-glass)",
            },
        },
    },
    plugins: [],
};
export default config;

