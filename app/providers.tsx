"use client";

import type { AbstractIntlMessages } from "next-intl";
import type { ThemeProviderProps } from "next-themes";
import * as React from "react";
import { MiniPlayerGate } from "@/features/media/components/mini-player-gate";
import { MediaProvider } from "@/features/media/context/media-provider";
import {
  AppIntlProvider,
  AppRouterProvider,
  AppStoreProvider,
  AppThemeProvider,
  ToastProvider,
} from "@/components/providers";

export interface ProvidersProps {
  children: React.ReactNode;
  lang: string;
  messages: AbstractIntlMessages;
  themeProps?: ThemeProviderProps;
}

export function Providers({ children, lang, messages, themeProps }: ProvidersProps) {
  return (
    <AppIntlProvider lang={lang} messages={messages}>
      <AppRouterProvider>
        <AppStoreProvider>
          <AppThemeProvider {...themeProps}>
            <MediaProvider controls={<MiniPlayerGate />}>{children}</MediaProvider>
            <ToastProvider />
          </AppThemeProvider>
        </AppStoreProvider>
      </AppRouterProvider>
    </AppIntlProvider>
  );
}
