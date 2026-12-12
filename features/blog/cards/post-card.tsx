"use client";

import calendarIcon from "@iconify-icons/gravity-ui/calendar";
import personIcon from "@iconify-icons/gravity-ui/person";
import { Icon } from "@iconify/react";

import { Chip, Surface, Typography, cn } from "@heroui/react";
import Link from "next/link";
import { ArticleCover } from "@/components/card/article-cover";

export type PostCardVariant = "default" | "gradient-header" | "full-gradient";

interface PostCardProps {
  title: string;
  description: string;
  date: string;
  author: string;
  category: string;
  href: string;
  coverImage?: string;
  shaderPreset?: string | null;
  className?: string;
  variant?: PostCardVariant;
  gradient?: string; // e.g. "from-purple-500 to-blue-500"
}

export const PostCard = ({
  title,
  description,
  date,
  author,
  category,
  href,
  shaderPreset,
  className,
  variant = "default",
  gradient = "from-zinc-500 to-zinc-800",
}: PostCardProps) => {
  const content = (
    <Surface
      variant={variant === "default" ? "default" : "transparent"}
      className={cn(
        "flex h-full flex-col overflow-hidden border-none p-0 transition-all duration-300",
        variant === "default" && "hover:shadow-xl dark:hover:shadow-zinc-950/50",
        variant === "gradient-header" && "bg-background shadow-sm hover:shadow-md",
        variant === "full-gradient" && cn("bg-gradient-to-br text-white shadow-lg", gradient),
        className
      )}
    >
      {/* Variant: Gradient Header */}
      {variant === "gradient-header" && (
        <div
          className={cn(
            "relative isolate aspect-square w-full overflow-hidden bg-gradient-to-br sm:aspect-[4/3]",
            gradient
          )}
        >
          <ArticleCover presetId={shaderPreset} seed={`${href}:${title}`} />
        </div>
      )}

      {/* Variant: Default (Existing) */}
      {variant === "default" && (
        <div className="bg-surface-secondary relative isolate aspect-video w-full overflow-hidden">
          <ArticleCover presetId={shaderPreset} seed={`${href}:${title}`} />
          <div className="absolute top-4 left-4">
            <Chip
              size="sm"
              variant="soft"
              className="border-none bg-zinc-900/40 text-white backdrop-blur-md"
            >
              {category}
            </Chip>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className={cn("flex flex-1 flex-col", variant === "full-gradient" ? "p-8" : "p-6")}>
        {variant === "gradient-header" && (
          <div className="mb-4">
            <Chip size="sm" variant="soft" color="accent">
              {category}
            </Chip>
          </div>
        )}

        <Typography
          className={cn(
            "mb-2 line-clamp-2 leading-tight tracking-tight transition-colors",
            variant === "full-gradient"
              ? "text-2xl font-black text-white"
              : "text-foreground group-hover:text-primary text-xl font-bold",
            variant === "gradient-header" && "text-lg"
          )}
        >
          {title}
        </Typography>

        <Typography
          className={cn(
            "line-clamp-2 text-sm leading-relaxed",
            variant === "full-gradient" ? "text-white/80" : "text-default-500"
          )}
        >
          {description}
        </Typography>

        <div
          className={cn(
            "mt-auto flex items-center justify-between pt-6",
            variant !== "full-gradient" && "border-default-100 border-t",
            variant === "full-gradient" && "text-white/60"
          )}
        >
          <div className="flex items-center gap-2">
            {variant !== "full-gradient" && (
              <div className="bg-primary/10 flex h-8 w-8 items-center justify-center rounded-full">
                <Icon icon={personIcon} className="text-primary size-3.5" />
              </div>
            )}
            <Typography
              className={cn(
                "text-xs font-medium",
                variant === "full-gradient" ? "text-white/80" : "text-default-600"
              )}
            >
              {author}
            </Typography>
          </div>

          <div className="flex items-center gap-1.5 opacity-60">
            <Icon icon={calendarIcon} className="size-3.5" />
            <Typography
              className="text-[10px] tracking-widest uppercase tabular-nums"
              weight="bold"
            >
              {date}
            </Typography>
          </div>
        </div>
      </div>
    </Surface>
  );

  return (
    <div className={cn("h-full", className)}>
      <Link href={href} className="group block h-full">
        {content}
      </Link>
    </div>
  );
};
