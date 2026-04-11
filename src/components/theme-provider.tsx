"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";
import { useParams } from "next/navigation";
import { DEFAULT_THEME, THEMES, type ThemeId } from "@/lib/themes";

interface ThemeContextValue {
  theme: ThemeId;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function isThemeId(v: unknown): v is ThemeId {
  return typeof v === "string" && THEMES.some((t) => t.id === v);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const params = useParams();
  const raw = params?.theme;
  const resolved = useMemo<ThemeId | "landing">(() => {
    const candidate = Array.isArray(raw) ? raw[0] : raw;
    if (isThemeId(candidate)) return candidate;
    return "landing";
  }, [raw]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", resolved);
  }, [resolved]);

  const theme: ThemeId =
    resolved === "landing" ? DEFAULT_THEME : (resolved as ThemeId);

  return (
    <ThemeContext.Provider value={{ theme }}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}

export function useThemeMeta() {
  const { theme } = useTheme();
  return THEMES.find((t) => t.id === theme)!;
}
