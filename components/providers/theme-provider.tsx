"use client";

import type { ThemeProviderProps } from "next-themes";
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";
import * as React from "react";
import {
  DEFAULT_THEME_MODE,
  isResolvedThemeMode,
  isThemeMode,
  persistThemeMode,
  THEME_MODE_STORAGE_KEY,
} from "@/lib/theme";
import { useStoredThemeVariant } from "@/hooks/use-stored-theme-variant";

function ThemeRootSync() {
  const { resolvedTheme, theme } = useTheme();
  const variant = useStoredThemeVariant();

  React.useEffect(() => {
    if (!isResolvedThemeMode(resolvedTheme)) return;

    document.documentElement.dataset.theme = `${variant}-${resolvedTheme}`;
    if (isThemeMode(theme)) persistThemeMode(theme);
  }, [resolvedTheme, theme, variant]);

  return null;
}

export interface AppThemeProviderProps extends ThemeProviderProps {
  children: React.ReactNode;
}

export function AppThemeProvider({ children, ...themeProps }: AppThemeProviderProps) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme={DEFAULT_THEME_MODE}
      enableSystem
      storageKey={THEME_MODE_STORAGE_KEY}
      {...themeProps}
    >
      <ThemeRootSync />
      {children}
    </NextThemesProvider>
  );
}
