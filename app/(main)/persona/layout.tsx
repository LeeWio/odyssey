import type { ReactNode } from "react";
import { RouteMessages } from "@/components/providers/route-messages";
import { HomeMessages } from "@/features/home/home-messages";

export default function PersonaLayout({ children }: { children: ReactNode }) {
  return (
    <RouteMessages namespaces={["Uses"]}>
      <HomeMessages>{children}</HomeMessages>
    </RouteMessages>
  );
}
