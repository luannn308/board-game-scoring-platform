import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
    title: "Board Game Scoring - Admin Dashboard",
    description: "Quản lý hệ thống tính điểm Board Game",
};

import QueryProvider from "@/providers/QueryProvider";
import { ThemeProvider } from "@/providers/ThemeProvider";
import { Toaster } from "sonner";

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="vi" suppressHydrationWarning>
            <body className={`${inter.className} antialiased selection:bg-primary/20 selection:text-primary`}>
                <ThemeProvider>
                    <QueryProvider>
                        <Toaster position="top-right" richColors />
                        {children}
                    </QueryProvider>
                </ThemeProvider>
            </body>
        </html>
    );
}

