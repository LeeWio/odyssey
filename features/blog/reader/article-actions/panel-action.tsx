"use client";

import comment from "@iconify-icons/gravity-ui/comment";
import outline from "@iconify-icons/gravity-ui/list-ul";
import more from "@iconify-icons/gravity-ui/ellipsis";
import music from "@iconify-icons/lucide/headphones";
import { Button, Tooltip } from "@heroui/react";
import { Icon } from "@iconify/react";
import type { Panel } from "./use-reading-surface";

export const actionIcons = { comments: comment, outline, more, music };

export function PanelAction({
  kind,
  lifted,
  label,
  onPress,
}: {
  kind: Panel | "music";
  lifted?: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Tooltip delay={150}>
      <Button
        isIconOnly
        size="sm"
        variant="ghost"
        aria-label={label}
        aria-haspopup={kind === "comments" ? undefined : "dialog"}
        data-reading-action={kind}
        onPress={onPress}
      >
        <Icon
          className={lifted ? "invisible size-4" : "size-4"}
          aria-hidden="true"
          icon={actionIcons[kind]}
        />
      </Button>
      <Tooltip.Content>{label}</Tooltip.Content>
    </Tooltip>
  );
}
