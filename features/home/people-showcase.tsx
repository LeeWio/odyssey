"use client";

import { Card, Typography } from "@heroui/react";
import { useMediaQuery } from "@mantine/hooks";
import Image from "next/image";
import { useTranslations } from "next-intl";

import { Section } from "@/components/layout/section";
import { useReducedMotionPreference } from "@/hooks/use-reduced-motion-preference";
import { PeopleStory, photos, portrait } from "./people-story";
import { usePeopleMotion } from "./use-people-motion";
import { usePopupCards } from "./use-popup-cards";

function Cutout({ index }: { index: number }) {
  return (
    <span
      data-cutout=""
      className="relative z-10 mx-[0.08em] inline-block h-[0.93em] w-[1.1em] align-baseline"
    >
      <Card<"span">
        render={(props) => <span {...props} />}
        className="absolute inset-x-0 -inset-y-[5%] overflow-hidden"
      >
        <span className="absolute inset-x-0 -inset-y-[10%] block">
          <Image
            src={portrait(index)}
            alt=""
            fill
            unoptimized
            className="object-cover object-[50%_30%]"
          />
        </span>
      </Card>
    </span>
  );
}

export function PeopleShowcase() {
  const t = useTranslations("Home.people");
  const reducedMotion = useReducedMotionPreference();
  const grid = usePopupCards(reducedMotion);
  const hasRoom = useMediaQuery("(min-height: 580px)");
  const animated = !reducedMotion && hasRoom;
  const quote = usePeopleMotion(animated);

  return (
    <Section
      id="people"
      aria-labelledby="people-title"
      className="bg-warning text-warning-foreground relative isolate scroll-mt-0 overflow-x-clip px-0 pt-0 md:px-0 md:pt-0 xl:px-0"
    >
      <blockquote ref={quote} lang="en">
        <header className="@container mx-auto flex min-h-[89svh] max-w-[1666px] flex-col justify-center gap-[4svh] px-[5vw] pt-20 pb-10">
          <div className="flex justify-between border-y-2 border-current py-2 font-mono text-xs uppercase sm:text-sm">
            <span>Think Different</span>
            <span>Apple / 1997</span>
          </div>
          <Typography
            id="people-title"
            type="h2"
            weight="normal"
            align="center"
            className="[font-family:var(--font-brutalism-display)] text-[min(17.4cqw,22svh,268px)] leading-[1.13] text-inherit uppercase max-sm:text-[min(22.8cqw,17svh)]"
          >
            Here’s <Cutout index={0} /> <br className="sm:hidden" />
            to <br className="hidden sm:block" />
            the <br className="sm:hidden" />
            crazy <br />
            <Cutout index={2} /> ones.
          </Typography>
        </header>

        <PeopleStory animated={animated} />
        <div
          data-finale=""
          className="@container mx-auto max-w-[1400px] px-[5vw] pt-[8svh] pb-4 md:pb-12"
        >
          <Typography
            align="center"
            data-ending-line=""
            weight="medium"
            className="mx-auto max-w-[32ch] text-[clamp(1.25rem,3.1vw,3rem)] leading-[1.2] tracking-tight text-balance text-inherit"
          >
            Because the people who are crazy enough to think they can change the world,
          </Typography>
          <Typography
            align="center"
            className="mt-6 [font-family:var(--font-brutalism-display)] text-[min(16.6cqw,20svh,230px)] leading-[1.14] text-inherit uppercase md:mt-10"
          >
            <span data-ending-line="" className="block">
              are the ones{" "}
            </span>
            <span data-ending-line="" className="block">
              who <Cutout index={3} /> do.
            </span>
          </Typography>
        </div>
      </blockquote>
      <div className="px-5 md:px-8">
        <div
          ref={grid}
          data-people-gallery=""
          className="relative mx-auto mt-12 grid max-w-[1016px] grid-cols-2 gap-4 [perspective-origin:50%_-40%] md:mt-16 md:grid-cols-3 md:gap-5"
        >
          {photos.map((photo, i) => (
            <Card key={photo} className="aspect-4/5 origin-bottom overflow-hidden backface-hidden">
              <Image
                src={portrait(i)}
                alt={t(`photos.${photo}`)}
                fill
                unoptimized
                className="object-cover"
              />
            </Card>
          ))}
        </div>

        <Typography
          lang="en"
          align="center"
          type="body-xs"
          className="mt-16 font-mono tracking-widest text-inherit uppercase md:mt-24"
        >
          Curated with admiration.
        </Typography>
      </div>
    </Section>
  );
}
