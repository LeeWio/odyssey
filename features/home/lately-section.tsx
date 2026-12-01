import { Section } from "@/components/layout/section";
import { EmptyState } from "@heroui-pro/react";
import { Chip, Typography } from "@heroui/react";
import { useTranslations } from "next-intl";
import {
  HOME_SECTION_DESCRIPTION,
  HOME_SECTION_HEADER_CENTERED,
  HOME_SECTION_TITLE,
} from "./layout";

export function LatelySection() {
  const t = useTranslations("Home.lately");

  return (
    <Section id="lately" aria-labelledby="lately-title">
      <header className={HOME_SECTION_HEADER_CENTERED}>
        <Typography id="lately-title" type="h2" weight="bold" className={HOME_SECTION_TITLE}>
          {t("sectionTitle")}
        </Typography>
        <Typography type="body" color="muted" className={HOME_SECTION_DESCRIPTION}>
          {t("sectionDescription")}
        </Typography>
        <div className="mt-4">
          <Chip size="sm" variant="soft">
            {t("trackBadge")}
          </Chip>
        </div>
      </header>

      <EmptyState className="mt-4">
        <EmptyState.Header>
          <EmptyState.Title>{t("placeholderTitle")}</EmptyState.Title>
          <EmptyState.Description>{t("placeholderDescription")}</EmptyState.Description>
        </EmptyState.Header>
      </EmptyState>
    </Section>
  );
}
