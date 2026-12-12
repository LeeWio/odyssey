"use client";

import chevronDownIcon from "@iconify-icons/lucide/chevron-down";
import { Button, Chip, Dropdown, Label } from "@heroui/react";
import { Icon } from "@iconify/react";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";

import { useGetPublicMomentTopicsQuery } from "@/lib/features/moment";

const ALL_TOPICS = "all-topics";
const TOPIC_PREFIX = "topic:";

export function MomentTopicWidget({
  selected,
  onSelect,
}: {
  selected?: string;
  onSelect: (slug?: string) => void;
}) {
  const t = useTranslations("Moments");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const query = useGetPublicMomentTopicsQuery(undefined, {
    skip: !open,
    refetchOnMountOrArgChange: true,
  });
  return (
    <Dropdown isOpen={open} onOpenChange={setOpen}>
      <Button className="shrink-0" size="sm" variant="secondary">
        {t("topics")}
        <Icon aria-hidden="true" icon={chevronDownIcon} />
      </Button>
      <Dropdown.Popover>
        <Dropdown.Menu
          aria-label={t("topics")}
          selectedKeys={[selected ? `${TOPIC_PREFIX}${selected}` : ALL_TOPICS]}
          selectionMode="single"
          disallowEmptySelection
          onSelectionChange={(keys) => {
            if (keys === "all") return;
            const key = [...keys][0];
            if (typeof key !== "string") return;
            onSelect(key === ALL_TOPICS ? undefined : key.slice(TOPIC_PREFIX.length));
          }}
        >
          <Dropdown.Item id={ALL_TOPICS} textValue={t("allTopics")}>
            <Dropdown.ItemIndicator />
            <Label>{t("allTopics")}</Label>
          </Dropdown.Item>
          {query.isLoading ? (
            <Dropdown.Item id="loading" isDisabled textValue={t("loadingTopics")}>
              <Label>{t("loadingTopics")}</Label>
            </Dropdown.Item>
          ) : null}
          {(query.data ?? []).map(({ slug, count }) => (
            <Dropdown.Item key={slug} id={`${TOPIC_PREFIX}${slug}`} textValue={slug}>
              <Dropdown.ItemIndicator />
              <Label className="min-w-0 wrap-anywhere">{slug}</Label>
              <span className="text-muted ml-auto tabular-nums">
                {count.toLocaleString(locale)}
              </span>
            </Dropdown.Item>
          ))}
          {query.isError ? (
            <Dropdown.Item id="unavailable" isDisabled textValue={t("topicsUnavailable")}>
              <Label>{t("topicsUnavailable")}</Label>
            </Dropdown.Item>
          ) : null}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}

export function SelectedMomentTopic({ topic, onClear }: { topic: string; onClear: () => void }) {
  const t = useTranslations("Moments");
  return (
    <div className="flex min-w-0 items-center gap-1">
      <Chip size="sm" variant="soft" className="min-w-0">
        <Chip.Label className="truncate">{topic}</Chip.Label>
      </Chip>
      <Button size="sm" variant="ghost" className="shrink-0" onPress={onClear}>
        {t("clearTopic")}
      </Button>
    </div>
  );
}
