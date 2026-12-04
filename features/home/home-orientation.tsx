"use client";

import { PageContainer } from "@/components/layout/page-container";

import { Card, Chip, CloseButton, Link } from "@heroui/react";
import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import { useIsSSR } from "react-aria";

import { HOME_ORIENTATION_DOORS, dismissHomeOrientation } from "./home-orientation-storage";

export function HomeOrientation() {
  const isSSR = useIsSSR();
  const t = useTranslations("Home");
  const [dismissed, setDismissed] = useState(false);

  const dismiss = useCallback(() => {
    dismissHomeOrientation();
    setDismissed(true);
  }, []);

  if (dismissed) return null;

  return (
    <PageContainer as="section" aria-label={t("orientation.regionLabel")} className="pb-4 md:pb-8">
      <Card variant="secondary">
        <Card.Header className="gap-2 pe-12 md:gap-3">
          <Chip size="sm">{t("orientation.eyebrow")}</Chip>
          <CloseButton
            aria-label={t("orientation.dismiss")}
            className="absolute end-3 top-3"
            onPress={dismiss}
          />
          <Card.Title className="text-lg md:text-xl">{t("orientation.title")}</Card.Title>
          <Card.Description className="max-w-xl leading-6">
            {t("orientation.description")}
          </Card.Description>
        </Card.Header>
        <Card.Footer className="flex flex-wrap gap-3">
          {HOME_ORIENTATION_DOORS.map(({ destination, label }) => (
            <Link
              key={destination}
              href={isSSR ? `/orientation/${destination}` : `/${destination}`}
              onPress={dismiss}
            >
              {t(`orientation.${label}`)}
              <Link.Icon aria-hidden="true" />
            </Link>
          ))}
        </Card.Footer>
      </Card>
    </PageContainer>
  );
}
