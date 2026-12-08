"use client";

import type { ReactNode } from "react";
import { RouterProvider } from "@heroui/react";
import { useRouter } from "next/navigation";

/**
 * Global React Aria router for HeroUI Link, Navbar, Sidebar, and AppLayout.
 * `useRouter` is client-only, so this stays a client component rendered from
 * the root layout. An explicit `navigate` on those components still wins.
 */
export function AppRouterProvider({ children }: { children: ReactNode }) {
  const router = useRouter();

  return <RouterProvider navigate={router.push}>{children}</RouterProvider>;
}
