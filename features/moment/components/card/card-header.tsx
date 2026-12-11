"use client";

import { Avatar, Typography } from "@heroui/react";
import { type ReactNode } from "react";
import { motion } from "motion/react";
import { momentLayoutTransition, useMomentMotion } from "../feed-motion";

interface CardHeaderProps {
  authorName: string;
  authorAvatar: string | null;
  fallbackInitial: string;
  timeLabel: string;
  mood?: ReactNode;
}

export const CardHeader = ({
  authorName,
  authorAvatar,
  fallbackInitial,
  timeLabel,
  mood,
}: CardHeaderProps) => {
  const { enabled, reduced } = useMomentMotion();

  return (
    <motion.div
      className="flex w-full flex-row items-center justify-between gap-3"
      layout={enabled ? "position" : undefined}
      transition={{ layout: reduced ? { duration: 0 } : momentLayoutTransition }}
    >
      <div className="flex min-w-0 flex-row items-center gap-2">
        <Avatar>
          {authorAvatar ? <Avatar.Image alt={authorName} src={authorAvatar} /> : null}
          <Avatar.Fallback>{fallbackInitial}</Avatar.Fallback>
        </Avatar>

        <div className="flex min-w-0 flex-col">
          <Typography className="leading-none" weight="bold" truncate align="start" type="body">
            {authorName}
          </Typography>
          <Typography truncate align="start" type="body-xs" color="muted">
            {timeLabel}
          </Typography>
        </div>
      </div>

      {mood}
    </motion.div>
  );
};
