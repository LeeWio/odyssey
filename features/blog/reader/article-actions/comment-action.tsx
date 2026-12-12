"use client";

import commentIcon from "@iconify-icons/gravity-ui/comment";
import { Button, Tooltip } from "@heroui/react";
import { Icon } from "@iconify/react";
import dynamic from "next/dynamic";
import { useState } from "react";
import { useTranslations } from "next-intl";

import { useReport, type Report } from "./use-engagement";

const CommentSheet = dynamic(
  () => import("@/components/comment/comment-sheet").then((mod) => mod.CommentSheet),
  { ssr: false }
);

export function CommentAction({ postId, report }: { postId: number; report: Report }) {
  const t = useTranslations("Article");
  const [isOpen, setIsOpen] = useState<boolean>();
  useReport("comments", isOpen === true, report);

  return (
    <>
      <Tooltip delay={100}>
        <Button
          isIconOnly
          aria-label={t("openComments")}
          size="sm"
          variant="ghost"
          onPress={() => setIsOpen(true)}
        >
          <Icon icon={commentIcon} />
        </Button>
        <Tooltip.Content>{t("comments")}</Tooltip.Content>
      </Tooltip>
      {isOpen !== undefined ? (
        <CommentSheet isOpen={isOpen} postId={postId} onOpenChange={setIsOpen} />
      ) : null}
    </>
  );
}
