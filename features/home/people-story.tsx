"use client";

import { Card, Typography } from "@heroui/react";
import Image from "next/image";

import { cn } from "@/lib/utils";

export const photos = ["01", "02", "03", "04", "05", "06"] as const;
export const portrait = (index: number) => "/home/people/" + photos[index] + ".webp";

const frames = [
  { photo: 2, lead: "", lines: ["The misfits.", "The rebels.", "The troublemakers."] },
  {
    photo: 4,
    lead: "The round pegs in the square holes.",
    lines: ["The ones who see", "things differently."],
  },
  {
    photo: 1,
    lead: "They’re not fond of rules,\nand they have",
    lines: ["no respect for", "the status quo."],
  },
  {
    photo: 5,
    lead: "You can quote them, disagree with them, glorify or vilify them.\nAbout the only thing you can’t do is",
    lines: ["ignore them."],
  },
  {
    photo: 3,
    lead: "Because they change things.",
    lines: ["They push the", "human race", "forward."],
  },
  { photo: 0, lead: "And while some see them\nas the crazy ones,", lines: ["we see genius."] },
];

function Caption({ lead, lines }: (typeof frames)[number]) {
  return (
    <Typography
      data-caption=""
      className="col-start-1 row-start-1 text-center text-inherit md:text-left"
    >
      {lead && (
        <span className="mb-[2.5svh] block overflow-hidden">
          <span
            data-lead=""
            className="block text-[clamp(1.125rem,5.2vw,1.75rem)] leading-[1.25] font-medium tracking-[-0.035em] text-balance whitespace-pre-line md:max-w-[26ch] md:text-[min(2.65vw,4.2svh,2.5rem)]"
          >
            {lead}{" "}
          </span>
        </span>
      )}
      {lines.map((line) => (
        <span key={line} className="block overflow-hidden">
          <span
            data-line=""
            className={cn(
              "block [font-family:var(--font-brutalism-display)] tracking-normal uppercase",
              lines.length === 1 ? "text-[min(17cqw,12svh,8rem)]" : "text-[min(12cqw,9svh,6rem)]",
              "leading-[1.12]"
            )}
          >
            {line}{" "}
          </span>
        </span>
      ))}
    </Typography>
  );
}

export function PeopleStory({ animated }: { animated: boolean }) {
  return (
    <div
      data-people-story=""
      className={cn(
        "relative mx-auto w-[90%] max-w-[1500px] border-y-2 border-current",
        animated && "h-[400svh]"
      )}
    >
      {(animated ? [frames] : frames.map((frame) => [frame])).map((scenes, index) => (
        <div
          key={animated ? "stage" : index}
          data-scene={index + 1}
          className={cn(
            "mx-auto flex max-w-[1160px] flex-col justify-center px-[min(1vw,1rem)]",
            animated ? "sticky top-0 h-svh pt-16 pb-6" : "py-14"
          )}
        >
          <div className="grid items-center gap-[5svh] md:grid-cols-[1.15fr_1fr] md:gap-[min(3vw,3rem)]">
            <div
              aria-hidden="true"
              className="relative mx-auto aspect-4/5 w-[min(51vw,27svh)] md:col-start-2 md:row-start-1 md:w-[min(33vw,48svh,460px)]"
            >
              {scenes.map(({ photo }) => (
                <Card key={photo} data-portrait="" className="absolute inset-0 overflow-hidden">
                  <Image alt="" fill unoptimized className="object-cover" src={portrait(photo)} />
                </Card>
              ))}
            </div>
            <div className="md:col-start-1 md:row-start-1">
              <div
                aria-hidden="true"
                className="mb-[3svh] flex items-center justify-center gap-3 font-mono text-xs tabular-nums md:mb-[5svh] md:justify-start md:text-sm"
              >
                <span className="h-[1lh] overflow-hidden">
                  <span data-counter="" className="block">
                    {scenes.map(({ photo }, i) => (
                      <span key={photo} className="block">
                        0{index + i + 1}
                      </span>
                    ))}
                  </span>
                </span>
                <div className="relative h-1 w-28 bg-current/15 md:w-44">
                  <div
                    data-fill=""
                    className="h-full origin-left bg-current"
                    style={{ scale: animated ? undefined : `${(index + 1) / frames.length} 1` }}
                  />
                  <div className="divide-warning absolute inset-0 flex divide-x-4">
                    {frames.map((frame) => (
                      <span key={frame.photo} className="flex-1" />
                    ))}
                  </div>
                </div>
                <span>0{frames.length}</span>
              </div>
              <div className="@container grid items-start">
                {scenes.map((frame) => (
                  <Caption key={frame.photo} {...frame} />
                ))}
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
