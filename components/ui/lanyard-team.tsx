"use client";

/**
 * Lanyard Team — a team section where every member hangs on a lanyard.
 * Drag a badge and let go, brush past it, or click to flip it for the bio.
 * Adapted for HeroUI, keyboard accessible,
 * respects prefers-reduced-motion. © El Mehdi Sekrare — MIT.
 */
import { Avatar, Button, Card, Chip, Link, Tooltip, Typography } from "@heroui/react";
import * as React from "react";
import { cn } from "@/lib/utils";
import { hashString, RAIL_Y, useLanyardMotion } from "./use-lanyard-motion";

export type LanyardLink = { label: string; href: string };

export type LanyardMember = {
  id?: string;
  name: string;
  accent?: string;
  strap?: string;
} & (
  | {
      front: React.ComponentType<{ flip: React.ReactNode }>;
      back: React.ComponentType<{ flip: React.ReactNode }>;
    }
  | {
      role: string;
      /** Image URL. Falls back to initials. */
      avatar?: string;
      location?: string;
      bio?: string;
      skills?: string[];
      links?: LanyardLink[];
      /** Printed on the badge, e.g. "042". Generated from the name when empty. */
      badgeNumber?: string;
    }
);

export type LanyardLabels = {
  flip: string;
  flipBack: string;
  about: string;
  access: string;
  hint: string;
};

export type LanyardTeamProps = Omit<React.HTMLAttributes<HTMLElement>, "title"> & {
  members: LanyardMember[];
  eyebrow?: React.ReactNode;
  title?: React.ReactNode;
  description?: React.ReactNode;
  /** Printed along every strap and on the badge band. */
  event?: string;
  /** Gentle idle sway. */
  breeze?: boolean;
  /** Badges drop in on first view. */
  entrance?: boolean;
  labels?: Partial<LanyardLabels>;
};

const DEFAULT_LABELS: LanyardLabels = {
  flip: "Flip badge",
  flipBack: "Show front",
  about: "About",
  access: "All access",
  hint: "Drag a badge to swing it, or use the flip button to read the back.",
};

// The print stays distinct across themes. Surfaces and controls use the active theme.
const PALETTE = ["#E5484D", "#3E63DD", "#12A594", "#8E4EC6", "#F76B15"];

function seeded(seed: number) {
  let a = seed || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return (
    (parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")
  ).toUpperCase();
}

// ---------- decorative pieces ----------
export function Barcode({ seed, className }: { seed: number; className?: string }) {
  const r = seeded(seed);
  const bars: Array<[number, number]> = [];
  let x = 0;
  while (x < 96) {
    const w = 0.8 + Math.floor(r() * 3) * 0.9;
    if (r() > 0.3) bars.push([x, w]);
    x += w + 0.9 + r() * 1.2;
  }
  return (
    <svg viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true" className={className}>
      {bars.map(([bx, w], i) => (
        <rect key={i} x={bx} y={0} width={w} height={20} fill="currentColor" />
      ))}
    </svg>
  );
}

function DotCode({ seed, className }: { seed: number; className?: string }) {
  const r = seeded(seed);
  const n = 13;
  const cells: React.ReactNode[] = [];
  const finder = (x: number, y: number) =>
    (x < 4 && y < 4) || (x > n - 5 && y < 4) || (x < 4 && y > n - 5);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (finder(x, y)) continue;
      if (r() > 0.52)
        cells.push(<rect key={`${x}-${y}`} x={x} y={y} width={0.86} height={0.86} rx={0.2} />);
    }
  const finderMark = (x: number, y: number) => (
    <g>
      <rect
        x={x}
        y={y}
        width={3.6}
        height={3.6}
        rx={0.8}
        fill="none"
        stroke="currentColor"
        strokeWidth={0.7}
      />
      <rect x={x + 1.1} y={y + 1.1} width={1.4} height={1.4} rx={0.3} />
    </g>
  );
  return (
    <svg viewBox={`0 0 ${n} ${n}`} aria-hidden="true" className={className} fill="currentColor">
      {cells}
      {finderMark(0, 0)}
      {finderMark(n - 3.6, 0)}
      {finderMark(0, n - 3.6)}
    </svg>
  );
}

function FlipIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2.5 8a5.5 5.5 0 0 1 9.4-3.9L13.5 5.6" />
      <path d="M13.5 2.5v3.1h-3.1" />
      <path d="M13.5 8a5.5 5.5 0 0 1-9.4 3.9L2.5 10.4" />
      <path d="M2.5 13.5v-3.1h3.1" />
    </svg>
  );
}

// ---------- component ----------
export function LanyardTeam({
  members,
  eyebrow,
  title,
  description,
  event = "TEAM",
  breeze = true,
  entrance = true,
  labels: labelsProp,
  className,
  ...rest
}: LanyardTeamProps) {
  const labels = { ...DEFAULT_LABELS, ...labelsProp };
  const count = members.length;
  const uid = React.useId();

  const {
    layout,
    cardH,
    strapW,
    lengths,
    stageH,
    flipped,
    reduced,
    stageRef,
    colEls,
    groupEls,
    strapEls,
    cardEls,
    innerEls,
    sheenEls,
    onStagePointerMove,
    onCardPointerDown,
    onCardPointerMove,
    onCardPointerUp,
    toggleFlip,
    nudge,
  } = useLanyardMotion(members, breeze, entrance);

  const focusAfterFlip = React.useRef<number | null>(null);
  React.useLayoutEffect(() => {
    const i = focusAfterFlip.current;
    if (i === null) return;
    innerEls.current[i]
      ?.querySelector<HTMLButtonElement>("[data-face]:not([inert]) [data-flip]")
      ?.focus({ preventScroll: true });
    focusAfterFlip.current = null;
  }, [flipped, innerEls]);

  const flipButton = (index: number, label: string) => (
    <Tooltip>
      <Button
        data-flip=""
        isIconOnly
        size="sm"
        variant="secondary"
        aria-label={label}
        onPress={(e) => {
          if (e.pointerType === "keyboard" || e.pointerType === "virtual")
            focusAfterFlip.current = index;
          toggleFlip(index);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.preventDefault();
            nudge(index, e.key === "ArrowLeft" ? -1 : 1);
          }
        }}
      >
        <FlipIcon />
      </Button>
      <Tooltip.Content>{label}</Tooltip.Content>
    </Tooltip>
  );

  const Wrapper = title ? "section" : "div";
  return (
    <Wrapper
      {...rest}
      aria-labelledby={title ? rest["aria-labelledby"] : undefined}
      data-slot="lanyard-team"
      className={cn(
        "relative left-1/2 w-screen max-w-none -translate-x-1/2 overflow-visible",
        className
      )}
    >
      {(eyebrow || title || description) && (
        <header className="relative z-10 mx-auto flex max-w-2xl flex-col items-center gap-3 px-6 pt-14 text-center">
          {eyebrow && (
            <Typography type="body-xs" color="muted">
              {eyebrow}
            </Typography>
          )}
          {title && (
            <Typography type="h2" weight="semibold">
              {title}
            </Typography>
          )}
          {description && <Typography color="muted">{description}</Typography>}
        </header>
      )}

      <div
        ref={stageRef}
        role="list"
        data-ready={layout.ready}
        aria-labelledby={rest["aria-labelledby"]}
        aria-label={
          rest["aria-labelledby"] ? undefined : typeof title === "string" ? title : "Team"
        }
        aria-describedby={`${uid}-hint`}
        onPointerMove={onStagePointerMove}
        className={cn(
          "relative mt-6 w-full",
          entrance && "motion-safe:opacity-0",
          layout.scroll
            ? "snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overflow-y-hidden"
            : "overflow-visible"
        )}
        style={{ height: stageH }}
      >
        <div
          className="relative flex h-full"
          style={{ width: layout.scroll ? count * layout.colW : "100%" }}
        >
          {/* ceiling rail */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0"
            style={{ top: RAIL_Y - 4 }}
          >
            <div className="from-foreground/20 via-foreground/10 to-foreground/25 h-[5px] w-full rounded-full bg-linear-to-b shadow-[0_6px_14px_-6px_rgba(0,0,0,.35)]" />
          </div>

          {members.map((m, i) => {
            const ink = m.accent ?? PALETTE[i % PALETTE.length];
            const accent = `color-mix(in oklab, ${ink} 87%, black)`;
            const seed = hashString(m.id ?? m.name);
            const number =
              ("badgeNumber" in m && m.badgeNumber) || String(seed % 1000).padStart(3, "0");
            const L = lengths[i] ?? 100;
            const isFlipped = !!flipped[i];
            const strapText = m.strap ?? `${event} · `.repeat(5);
            return (
              <div
                key={m.id ?? `${m.name}-${i}`}
                role="listitem"
                ref={(el) => {
                  colEls.current[i] = el;
                }}
                className="relative h-full shrink-0 snap-center focus-within:z-10 active:z-20"
                style={{ width: layout.colW }}
              >
                {/* hook */}
                <div
                  aria-hidden="true"
                  className="border-foreground/30 bg-background absolute left-1/2 size-[11px] -translate-x-1/2 rounded-full border-2"
                  style={{ top: RAIL_Y - 7 }}
                />
                {/* pendulum: strap + card rotate around the hook */}
                <div
                  ref={(el) => {
                    groupEls.current[i] = el;
                  }}
                  className="absolute top-0 left-1/2 will-change-transform"
                  style={{
                    top: RAIL_Y,
                    width: 0,
                    height: L,
                    transformOrigin: "0 0",
                  }}
                >
                  {/* strap */}
                  <div
                    ref={(el) => {
                      strapEls.current[i] = el;
                    }}
                    aria-hidden="true"
                    className="absolute top-0 overflow-hidden rounded-b-[3px] shadow-[inset_1px_0_0_rgba(255,255,255,.18),inset_-1px_0_0_rgba(0,0,0,.18)]"
                    style={{
                      left: -strapW / 2,
                      width: strapW,
                      height: L,
                      background: accent,
                      transformOrigin: "50% 0",
                    }}
                  >
                    <span
                      className="absolute top-1 left-1/2 -translate-x-1/2 font-mono font-semibold whitespace-nowrap text-white/75 uppercase [writing-mode:vertical-rl] rtl:font-sans rtl:!tracking-normal"
                      style={{ fontSize: Math.max(7, strapW * 0.62), letterSpacing: "0.18em" }}
                    >
                      {strapText}
                    </span>
                  </div>

                  {/* card, hinged at the clip */}
                  <div
                    ref={(el) => {
                      cardEls.current[i] = el;
                    }}
                    onPointerDown={onCardPointerDown(i)}
                    onPointerMove={onCardPointerMove(i)}
                    onPointerUp={onCardPointerUp(i)}
                    onPointerCancel={onCardPointerUp(i)}
                    onLostPointerCapture={onCardPointerUp(i)}
                    className={cn(
                      "absolute left-0 select-none",
                      reduced ? "cursor-pointer" : "cursor-grab active:cursor-grabbing",
                      !layout.scroll && !reduced && "touch-pan-y"
                    )}
                    style={{
                      top: L,
                      width: layout.cardW,
                      height: cardH,
                      transformOrigin: "50% 0",
                      transform: "translate3d(-50%,0,0)",
                    }}
                  >
                    {/* clip */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 40 34"
                      className="text-foreground/55 pointer-events-none absolute left-1/2 z-20 -translate-x-1/2"
                      style={{ top: -layout.cardW * 0.1, width: layout.cardW * 0.2 }}
                    >
                      <rect x="11" y="0" width="18" height="12" rx="3" fill="currentColor" />
                      <rect
                        x="14"
                        y="2.5"
                        width="12"
                        height="2"
                        rx="1"
                        fill="white"
                        fillOpacity=".35"
                      />
                      <path
                        d="M15 11 L15 22 a5 5 0 0 0 10 0 L25 11"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.6"
                      />
                    </svg>

                    <div
                      ref={(el) => {
                        innerEls.current[i] = el;
                      }}
                      className="relative size-full transform-3d"
                    >
                      <div
                        data-face="front"
                        aria-hidden={isFlipped}
                        inert={isFlipped}
                        className="absolute inset-0 backface-hidden"
                      >
                        <Card className="h-full" variant="secondary">
                          <Slot />
                          {"front" in m ? (
                            <m.front flip={flipButton(i, labels.flip + " · " + m.name)} />
                          ) : (
                            <>
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
                              >
                                <div
                                  className="relative h-[27%] overflow-hidden bg-linear-to-br from-[var(--print)] to-[color-mix(in_oklab,var(--print)_72%,black)]"
                                  style={{ "--print": accent } as React.CSSProperties}
                                >
                                  <div className="h-full bg-[repeating-linear-gradient(-45deg,rgba(255,255,255,.1)_0_1px,transparent_1px_7px)]" />
                                  <div
                                    ref={(el) => {
                                      sheenEls.current[i] = el;
                                    }}
                                    className="absolute inset-y-0 -left-1/2 w-[200%] bg-[linear-gradient(105deg,transparent_38%,rgba(255,255,255,.17)_48%,rgba(255,255,255,.1)_53%,transparent_62%)] motion-reduce:hidden"
                                  />
                                </div>
                              </div>
                              <Card.Header className="relative items-center">
                                {/* On narrow touch screens, drag the band or swipe the body to scroll. */}
                                <div className="flex h-10 w-full items-center justify-between gap-1 font-mono text-[10px] font-semibold tracking-wider text-white motion-safe:touch-pan-y">
                                  <span className="truncate">{event}</span>
                                  <span className="shrink-0">No. {number}</span>
                                </div>
                                <Avatar size="lg">
                                  {m.avatar && (
                                    <Avatar.Image
                                      src={m.avatar}
                                      alt=""
                                      loading="lazy"
                                      draggable={false}
                                    />
                                  )}
                                  <Avatar.Fallback>{initials(m.name)}</Avatar.Fallback>
                                </Avatar>
                              </Card.Header>
                              <Card.Content className="items-center text-center">
                                <Card.Title>{m.name}</Card.Title>
                                <Card.Description>{m.role}</Card.Description>
                                {m.location && (
                                  <Chip size="sm" variant="secondary">
                                    {m.location}
                                  </Chip>
                                )}
                              </Card.Content>
                              <Card.Footer className="justify-between">
                                <div className="flex flex-col gap-1">
                                  <span className="text-muted font-mono text-[10px] tracking-widest uppercase">
                                    {labels.access}
                                  </span>
                                  <Barcode seed={seed} className="text-foreground h-5 w-24" />
                                </div>
                                {flipButton(i, labels.flip + " · " + m.name)}
                              </Card.Footer>
                            </>
                          )}
                        </Card>
                      </div>
                      <div
                        data-face="back"
                        aria-hidden={!isFlipped}
                        inert={!isFlipped}
                        className="absolute inset-0 rotate-y-180 backface-hidden"
                      >
                        <Card className="h-full" variant="secondary">
                          <Slot />
                          {"back" in m ? (
                            <m.back flip={flipButton(i, labels.flipBack + " · " + m.name)} />
                          ) : (
                            <>
                              <Card.Header>
                                <div className="text-muted flex h-8 items-center justify-between font-mono text-[10px] tracking-wider uppercase motion-safe:touch-pan-y">
                                  <span>{labels.about}</span>
                                  <span>No. {number}</span>
                                </div>
                                <Card.Title>{m.name}</Card.Title>
                              </Card.Header>
                              <Card.Content>
                                {m.bio && <Card.Description>{m.bio}</Card.Description>}
                                {m.skills?.length ? (
                                  <ul className="flex flex-wrap gap-1">
                                    {m.skills.slice(0, 4).map((skill) => (
                                      <li key={skill}>
                                        <Chip size="sm" variant="soft">
                                          {skill}
                                        </Chip>
                                      </li>
                                    ))}
                                  </ul>
                                ) : null}
                              </Card.Content>
                              <Card.Footer className="justify-between">
                                <DotCode seed={seed} className="text-foreground size-9" />
                                {m.links?.map((link) => (
                                  <Link
                                    key={link.href}
                                    href={link.href}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    {link.label}
                                    <Link.Icon aria-hidden="true" />
                                  </Link>
                                ))}
                                {flipButton(i, labels.flipBack + " · " + m.name)}
                              </Card.Footer>
                            </>
                          )}
                        </Card>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <span id={`${uid}-hint`} className="sr-only">
        {labels.hint}
      </span>
    </Wrapper>
  );
}

function Slot() {
  return (
    <div
      aria-hidden="true"
      className="bg-background pointer-events-none absolute top-2 left-1/2 z-10 h-1.5 w-1/4 -translate-x-1/2 rounded-full shadow-inner"
    />
  );
}
