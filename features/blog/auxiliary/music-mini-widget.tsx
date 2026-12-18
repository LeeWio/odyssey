"use client";

import headphonesIcon from "@iconify-icons/lucide/headphones";
import { Button, Card, Typography } from "@heroui/react";
import { Icon } from "@iconify/react";
import { useTranslations } from "next-intl";
import { TrackCover } from "@/features/media/components/track-cover";
import { useMediaPlayer } from "@/features/media/hooks/use-media-player";
import { setMiniPlayerOpen, setSheetOpen } from "@/lib/features/ui";
import { useAppDispatch } from "@/lib/hooks";

export function MusicMiniWidget() {
  const t = useTranslations("MusicPlayer");
  const dispatch = useAppDispatch();
  const { queue, currentIndex } = useMediaPlayer();
  const track = queue[currentIndex];

  return (
    <Card className="h-full max-h-44 w-full min-w-0 sm:w-40">
      <Card.Header className="flex-row items-start justify-between">
        <TrackCover
          track={track?.cover ? track : { cover: "/music.webp" }}
          className="size-12 rounded-xl"
        />
        <Icon icon={headphonesIcon} aria-hidden="true" className="text-muted size-5" />
      </Card.Header>
      <Card.Content className="gap-0">
        <Typography weight="bold" className="truncate leading-tight">
          {track?.title ?? t("title")}
        </Typography>
        <Typography color="muted" type="body-xs" className="truncate">
          {track?.artist || t("recommendations")}
        </Typography>
      </Card.Content>
      <Card.Footer>
        <Button
          size="sm"
          variant="secondary"
          fullWidth
          onPress={() => {
            dispatch(setSheetOpen(false));
            dispatch(setMiniPlayerOpen(true));
          }}
        >
          {t("open")}
        </Button>
      </Card.Footer>
    </Card>
  );
}
