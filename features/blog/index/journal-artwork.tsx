import { useId } from "react";

// Each article gets the same composition on the server, on hydration and on return visits.
export function journalArtwork(id: number) {
  let state = id >>> 0;
  function range(min: number, max: number) {
    state = (state + 0x6d2b79f5) >>> 0;
    let n = Math.imul(state ^ (state >>> 15), state | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return min + Math.floor((((n ^ (n >>> 14)) >>> 0) / 4294967296) * (max - min + 1));
  }

  const dark = range(0, 99) >= 50;
  const hue = range(0, 359) + (dark ? 148 : 184);
  const shift = range(20, 82) * (range(0, 99) < 48 ? -1 : 1);
  const bend = range(0, 100);
  const color = (offset: number, lightness: number, chroma: number) =>
    `oklch(${lightness}% ${chroma} ${hue + offset})`;
  const ground = color(0, dark ? 25 : 96, dark ? 0.054 : 0.025);
  const depth = color(shift, dark ? 35 : 87, 0.085);
  const mesh = [
    `radial-gradient(ellipse ${range(24, 47)}% ${range(38, 81)}% at ${range(65, 100)}% ${range(52, 100)}%, ${color(-shift * 0.4, dark ? 57 : 76, 0.17)}, transparent)`,
    `radial-gradient(ellipse ${range(30, 60)}% ${range(48, 87)}% at ${range(76, 103)}% ${range(9, 52)}%, ${color(shift * 1.9, dark ? 66 : 78, 0.18)}, transparent)`,
    `radial-gradient(ellipse 56% 85% at ${range(41, 72)}% ${range(0, 95)}%, ${color(shift * 0.86, dark ? 49 : 81, 0.14)}, transparent)`,
    `linear-gradient(${range(105, 142)}deg, ${ground}, ${depth})`,
  ].join(", ");

  // Some covers are entirely diffused. Others have translucent folds or organic lobes.
  const layers = Array.from({ length: bend < 24 ? 0 : range(2, 4) }, (_, i) => {
    const y = i % 2 ? -45 : 345;
    const x = range(180, 445);
    const tip = range(12, 272);
    const turn = range(452, 658);
    const arc = range(112, 323) * (i % 2 ? 1 : -1);
    const curve = bend + range(-16, 16);
    const edge =
      curve < 46
        ? `L${turn} ${tip} L780 ${tip + range(-164, 164)}`
        : curve < 68
          ? `Q${turn} ${Math.round(y + arc * 1.7)} 780 ${tip}`
          : `C${x + 115} ${y + arc} ${turn} ${tip + arc * 0.5} 780 ${tip}`;
    return {
      path: `M${x} ${y} ${edge} V${y} Z`,
      highlight: color(shift * (i + 1) * 0.81, dark ? 82 : 99, dark ? 0.118 : 0.02),
      tint: color(shift + range(-48, 74), dark ? 51 : 75, 0.165),
      angle: range(-26, 26),
    };
  });
  const veil = [
    `linear-gradient(90deg, ${ground} 0%, transparent 84%)`,
    `radial-gradient(ellipse 74% 43% at 90% 106%, ${ground} 20%, transparent)`,
    `radial-gradient(ellipse 62% 41% at 90% -8%, ${ground} 17%, transparent)`,
  ].join(", ");
  return { dark, ground, depth, mesh, layers, veil };
}

// Non-interactive, generated artwork only. All reading content and actions live in HeroUI slots.
export function JournalArtwork({ art }: { art: ReturnType<typeof journalArtwork> }) {
  const uid = useId();
  const { veil, depth, mesh, layers, dark } = art;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden [border-radius:inherit]"
    >
      <div
        className="absolute -inset-1 origin-[65%_50%] blur-[1px] motion-safe:transition-[transform,filter] motion-safe:duration-700 motion-safe:ease-out motion-safe:group-hover/story:scale-105 motion-safe:group-hover/story:blur-none"
        style={{ background: mesh }}
      >
        {layers.length > 0 && (
          <svg viewBox="0 0 720 300" preserveAspectRatio="none" className="size-full">
            {layers.map(({ path, highlight, tint, angle }, index) => {
              const gradient = `${uid}-${index}`;
              return (
                <g key={gradient}>
                  <linearGradient
                    id={gradient}
                    x1=".65"
                    y1={index % 2 ? 1 : 0}
                    x2=".25"
                    y2={index % 2 ? 0 : 1}
                    gradientTransform={`rotate(${angle} .5 .5)`}
                  >
                    <stop stopColor={highlight} stopOpacity=".84" />
                    <stop offset=".44" stopColor={tint} stopOpacity=".57" />
                    <stop offset="1" stopColor={depth} stopOpacity=".13" />
                  </linearGradient>
                  <path d={path} fill={`url(#${gradient})`} />
                </g>
              );
            })}
          </svg>
        )}
      </div>
      <div
        className="absolute inset-0 motion-safe:transition-opacity motion-safe:duration-700 motion-safe:group-hover/story:opacity-90"
        style={{ background: veil }}
      />
      <div
        className={
          dark
            ? "absolute inset-0 bg-black/40 [mask-image:linear-gradient(to_right,black_69%,#0004_92%)] @max-lg:[mask-image:none]"
            : "absolute inset-0 bg-white/30 [mask-image:linear-gradient(to_right,black_42%,transparent_85%)]"
        }
      />
    </div>
  );
}
