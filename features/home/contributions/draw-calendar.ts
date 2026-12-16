import type { Day } from "./calendar";

type Point = [number, number];
type Tile = { index: number; path: Path2D; x: number; y: number };

const mix = (a: string, weight: number, b: string) => `color-mix(in oklab, ${a} ${weight}%, ${b})`;

export function calendarColors(token = (name: string) => `var(--${name})`) {
  const base = token("default");
  const success = token("success");
  const ink = token("foreground");
  const shadow = token("success-foreground");
  const levels = [
    base,
    mix(success, 30, base),
    mix(success, 62, base),
    success,
    mix(success, 72, ink),
  ];
  return {
    levels,
    ink,
    muted: token("muted"),
    sides: levels.map((color) => [mix(color, 82, shadow), mix(color, 62, shadow)]),
  };
}

function polygon(points: Point[]) {
  const path = new Path2D();
  path.moveTo(...points[0]);
  for (const point of points.slice(1)) path.lineTo(...point);
  path.closePath();
  return path;
}

function smooth(value: number) {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}

type Plot = {
  days: Day[];
  width: number;
  colors: ReturnType<typeof calendarColors>;
  font: string;
  months: string[];
  month: string;
  monthKeys: string[];
  weekdays: string[];
  selected: number | null;
  emphasis: { week: number; opacity: number[] };
  reveal: number;
};

// Orthographic projection. Fit the whole calendar, including its highest possible roof, at every angle.
export function drawCalendar(
  ctx: CanvasRenderingContext2D,
  plot: Plot,
  progress: number,
  yaw: number
) {
  const { width, days, colors, selected, emphasis, reveal } = plot;
  const weeks = Math.ceil(days.length / 7);
  const narrow = weeks <= 26;
  const left = narrow ? 29 : 34;
  const tilt = smooth(progress);
  const angle = ((yaw - 14) * tilt * Math.PI) / 180;
  const pitch = (52 * tilt * Math.PI) / 180;
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  const vertical = Math.cos(pitch),
    rise = Math.sin(pitch);
  const spanX = weeks * cos + 7 * Math.abs(sin);
  const spanY = (weeks * Math.abs(sin) + 7 * cos) * vertical + 5.3 * rise;
  const flatHeight = ((width - left - 4) / weeks) * 7 + 28;
  const skyHeight = narrow ? Math.min(280, width * 0.47 + 22) : width * 0.33;
  const height = Math.round(flatHeight + (skyHeight - flatHeight) * smooth(progress * 1.4));
  const scale = Math.min((width - left - 4) / spanX, (height - 28) / spanY);
  const depth = (x: number, y: number) => (x - weeks / 2) * sin + (y - 3.5) * cos;
  function project(x: number, y: number, z = 0): Point {
    return [
      (width + left - 4) / 2 + ((x - weeks / 2) * cos - (y - 3.5) * sin) * scale,
      (height - 20) / 2 + (depth(x, y) * vertical + (2.65 - z) * rise) * scale,
    ];
  }

  const dpr = Math.min(2, window.devicePixelRatio);
  const canvas = ctx.canvas;
  if (canvas.width !== Math.round(width * dpr)) canvas.width = Math.round(width * dpr);
  if (canvas.height !== Math.round(height * dpr)) canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const max = Math.max(1, ...days.map((day) => day.count));
  const order = days.map((_, index) => ({
    index,
    week: Math.floor(index / 7),
    row: index % 7,
    depth: depth(Math.floor(index / 7), index % 7),
  }));
  if (tilt) order.sort((a, b) => a.depth - b.depth);

  // Paint back to front. Keep the same paths for hit testing, including both visible walls.
  const tiles: Tile[] = [];
  const labels: { month: string; path: Path2D }[] = [];
  for (const { index, week, row } of order) {
    const { count, level } = days[index];
    const active = selected === index;
    const enter = smooth(reveal * 2 - week / weeks);
    ctx.globalAlpha = active ? 1 : enter * emphasis.opacity[index];
    const wave = smooth(progress * 1.45 - (week / weeks) * 0.45);
    const z = (count ? 0.3 + (count / max) * 4.6 : 0.06) * wave + (active ? 0.3 * tilt : 0);
    const inset = 0.08 + tilt * 0.02 + (active ? 0 : (1 - enter) * 0.14);
    const x = week + inset,
      y = row + inset;
    const size = 1 - 2 * inset;
    const roof = [
      project(x, y, z),
      project(x + size, y, z),
      project(x + size, y + size, z),
      project(x, y + size, z),
    ];
    const path = new Path2D();
    const top = new Path2D();
    if (!tilt) {
      top.roundRect(...roof[0], size * scale, size * scale, scale * 0.19);
    } else {
      top.addPath(polygon(roof));
      const wall = (a: Point, b: Point, color: string) => {
        const h = z * rise * scale;
        const side = polygon([a, b, [b[0], b[1] + h], [a[0], a[1] + h]]);
        ctx.fillStyle = color;
        ctx.fill(side);
        path.addPath(side);
      };
      const side = sin > 0 ? 1 : 0;
      wall(roof[side], roof[3 - side], colors.sides[level][0]);
      wall(roof[2], roof[3], colors.sides[level][1]);
    }
    ctx.fillStyle = colors.levels[level];
    ctx.fill(top);
    if (tilt) path.addPath(top);
    else path.rect(...project(week, row), scale, scale);
    if (active) {
      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 1.5;
      ctx.stroke(top);
    }
    tiles.push({
      index,
      path,
      x: (roof[0][0] + roof[2][0]) / 2,
      y: Math.min(...roof.map((p) => p[1])),
    });
  }

  ctx.globalAlpha = 1;
  ctx.fillStyle = colors.muted;
  ctx.font = `${narrow ? 10 : 11}px ${plot.font}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  let lastRight = 0;
  for (let index = 0; index < days.length; index++) {
    const key = plot.monthKeys[index];
    if (key === plot.monthKeys[index - 1]) continue;
    const chosen = key === plot.month;
    if (!chosen && index === 0 && plot.monthKeys[14] && plot.monthKeys[14] !== key) continue;
    const [start, y] = project(Math.ceil(index / 7), 7);
    const label = plot.months[days[index].date.getUTCMonth()];
    const labelWidth = ctx.measureText(label).width;
    const x = Math.min(start, width - labelWidth);
    if (x < lastRight) continue;
    ctx.fillStyle = chosen ? colors.ink : colors.muted;
    ctx.fillText(label, x, y + 13);
    if (chosen) {
      const [markerX, markerY] = project(emphasis.week, 7);
      ctx.fillRect(Math.min(markerX, width - labelWidth), markerY + 20, labelWidth, 2);
    }
    const path = new Path2D();
    const targetWidth = Math.max(labelWidth + 6, Math.min(scale * 4, 44));
    path.rect(x - (targetWidth - labelWidth) / 2, y + 2, targetWidth, 23);
    labels.push({ month: key, path });
    lastRight = x + labelWidth + 5;
  }
  ctx.fillStyle = colors.muted;
  ctx.textAlign = "right";
  for (const row of [1, 3, 5]) {
    const [x, y] = project(0, row + 0.5);
    if (plot.weekdays[row]) ctx.fillText(plot.weekdays[row], x - 5, y);
  }
  // Paths and pointer coordinates are in CSS pixels.
  ctx.resetTransform();
  return { tiles: tiles.reverse(), labels };
}

export type CalendarTiles = ReturnType<typeof drawCalendar>;
