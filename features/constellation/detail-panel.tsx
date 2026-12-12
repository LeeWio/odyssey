"use client";

import xmarkIcon from "@iconify-icons/gravity-ui/xmark";
import { Icon } from "@iconify/react";

import { Button, Chip, Typography } from "@heroui/react";
import { EmptyState } from "@heroui-pro/react";
import { motion } from "motion/react";
import { Star, Article } from "./types";

interface DetailPanelProps {
  activeStar: Star | null;
  onClose: () => void;
}

export function DetailPanel({ activeStar, onClose }: DetailPanelProps) {
  if (!activeStar) return null;

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className="pointer-events-none absolute top-10 right-10 bottom-10 z-20 flex w-[400px] flex-col gap-6"
    >
      {/* Header Info */}
      <div className="pointer-events-auto rounded-3xl border border-white/10 bg-black/40 p-6 backdrop-blur-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-3xl font-black tracking-tighter text-white italic">
              {activeStar.name}
            </h2>
            <div className="mt-1 text-[10px] font-bold tracking-widest text-cyan-500 uppercase">
              {activeStar.articles.length} Articles
            </div>
          </div>
          <Button
            isIconOnly
            size="sm"
            variant="ghost"
            aria-label="Close star details"
            onPress={onClose}
          >
            <Icon icon={xmarkIcon} aria-hidden="true" />
          </Button>
        </div>
        <div className="mt-4">
          <Typography>{activeStar.description}</Typography>
        </div>
      </div>

      {/* Article List */}
      <div className="custom-scrollbar pointer-events-auto flex-1 overflow-y-auto rounded-3xl border border-white/10 bg-black/40 p-6 backdrop-blur-xl">
        <div className="flex flex-col gap-4">
          {activeStar.articles.map((article) => (
            <ArticleListItem key={article.id} article={article} />
          ))}
          {activeStar.articles.length === 0 && (
            <EmptyState size="sm">
              <EmptyState.Header>
                <EmptyState.Title>No articles found</EmptyState.Title>
              </EmptyState.Header>
            </EmptyState>
          )}
        </div>
      </div>

      {/* Featured Preview */}
      {activeStar.articles.length > 0 && (
        <div className="pointer-events-auto rounded-3xl border border-cyan-500/30 bg-black/60 p-6 shadow-[0_0_50px_rgba(6,182,212,0.1)] backdrop-blur-2xl">
          <div className="group relative mb-4 aspect-video overflow-hidden rounded-xl bg-cyan-900/20">
            <div className="absolute inset-0 z-10 bg-gradient-to-t from-black/80 to-transparent" />
            <div className="absolute inset-0 z-20 flex items-center justify-center opacity-40 transition-opacity group-hover:opacity-100">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan-500">
                <div className="ml-1 h-0 w-0 border-t-[6px] border-b-[6px] border-l-[8px] border-t-transparent border-b-transparent border-l-black" />
              </div>
            </div>
            <div className="flex h-full w-full items-center justify-center text-4xl font-black text-cyan-500/20 italic">
              ODYSSEY
            </div>
          </div>

          <h3 className="text-sm leading-snug font-bold tracking-tight text-white">
            {activeStar.articles[0].title}
          </h3>
          <div className="mt-2 flex gap-4">
            <div className="text-[9px] font-medium text-white/30">
              {activeStar.articles[0].publishedAt}
            </div>
            <div className="text-[9px] font-medium text-white/30">
              {activeStar.articles[0].readingTime} min read
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {activeStar.articles[0].topics.map((t) => (
              <Chip key={t} size="sm" variant="soft">
                {t}
              </Chip>
            ))}
          </div>

          <div className="mt-6">
            <Button fullWidth>Read Article →</Button>
          </div>
        </div>
      )}
    </motion.div>
  );
}

function ArticleListItem({ article }: { article: Article }) {
  return (
    <div className="group cursor-pointer">
      <div className="flex items-center justify-between rounded-2xl border border-white/5 bg-white/[0.02] p-3 transition-all group-hover:border-white/10 group-hover:bg-white/[0.05]">
        <div className="flex flex-col gap-1">
          <div className="line-clamp-1 text-xs font-medium text-white/80 transition-colors group-hover:text-white">
            {article.title}
          </div>
          <div className="text-[9px] font-medium tracking-wider text-white/30 uppercase">
            {article.publishedAt} · {article.readingTime} min
          </div>
        </div>
      </div>
    </div>
  );
}
