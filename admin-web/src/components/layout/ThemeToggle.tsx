"use client";

import React, { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Sun, Moon } from "lucide-react";

interface ThemeToggleProps {
  onlyIcon?: boolean;
}

export default function ThemeToggle({ onlyIcon = false }: ThemeToggleProps) {
  const [mounted, setMounted] = useState(false);
  const { theme, setTheme, resolvedTheme } = useTheme();

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    if (onlyIcon) {
      return (
        <div className="w-8 h-8 rounded-lg bg-black/5 dark:bg-white/5 border border-border/10 flex items-center justify-center opacity-50">
          <Sun size={18} className="text-text-secondary" />
        </div>
      );
    }
    return (
      <div className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-text-secondary opacity-25 border-l-4 border-transparent">
        <Sun size={20} />
        <span className="font-medium flex-1 text-left">Giao diện: ...</span>
      </div>
    );
  }

  const isDark = resolvedTheme === "dark";

  if (onlyIcon) {
    return (
      <button
        onClick={() => setTheme(isDark ? "light" : "dark")}
        className="w-8 h-8 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 border border-border/10 flex items-center justify-center transition-colors text-text-secondary hover:text-text-primary"
        aria-label="Toggle theme"
      >
        {isDark ? <Sun size={18} /> : <Moon size={18} />}
      </button>
    );
  }

  return (
    <button
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="w-full sidebar-item flex items-center gap-3 px-4 py-3 rounded-lg text-text-secondary hover:text-text-primary hover:bg-black/5 dark:hover:bg-white/5 transition-all text-left"
    >
      {isDark ? <Sun size={20} /> : <Moon size={20} />}
      <span className="font-medium flex-1">Giao diện: {isDark ? "Tối" : "Sáng"}</span>
    </button>
  );
}
