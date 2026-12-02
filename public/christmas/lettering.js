// Original single-line lettering. The pen travels the curves in reading order,
// including pen lifts for the dot and crossbar. Distances drive the reveal.
const glyphs = {
  M: [
    46,
    [
      "M-3 36 C-12 30 -4 14 7 12 C14 11 17 17 13 23 C10 27 6 26 7 23",
      "M-1 44 C9 42 16 21 25 4 C27 0 30 1 29 5 L17 42 C24 29 34 14 43 6 C46 3 48 4 46 9 L33 41 C40 28 51 12 59 7 C61 6 62 7 60 11 C55 20 44 36 42 42 C40 48 44 48 50 39",
    ],
  ],
  e: [15, ["M0 39 C6 34 11 27 12 29 C15 33 4 39 2 39 C0 47 6 50 15 39"]],
  r: [14, ["M0 39 C5 34 9 25 8 26 C5 28 6 32 11 31 C17 29 15 32 11 36 C5 47 8 48 14 39"]],
  y: [
    20,
    [
      "M0 39 C3 36 7 31 10 28 C5 35 0 46 5 45 C11 44 17 34 21 28 C17 37 11 57 3 62 C-4 66 -4 57 4 52 C10 48 16 45 20 39",
    ],
  ],
  C: [
    37,
    [
      "M31 18 C38 13 39 4 33 4 C20 4 3 25 3 39 C3 53 21 52 33 38 C37 33 39 31 40 29",
      "M9 26 C2 30 -6 28 -4 24 C-2 19 11 16 19 16",
    ],
  ],
  h: [
    19,
    [
      "M0 39 C12 26 31 3 26 2 C18 0 5 30 1 44 C6 37 15 27 18 29 C22 32 8 44 13 45 C15 46 17 43 19 39",
    ],
  ],
  i: [9, ["M0 39 L10 28 C7 34 0 43 3 45 C5 46 8 41 9 39", "M12 22 Q13 19 14 20"]],
  s: [15, ["M0 39 C4 35 9 29 12 25 C8 32 12 36 9 41 C5 48 0 46 2 43 C5 42 10 45 15 39"]],
  t: [11, ["M0 39 C10 28 16 19 19 16 C12 28 1 43 5 45 C7 46 10 42 11 39", "M5 29 Q13 27 21 28"]],
  m: [
    29,
    [
      "M0 39 L10 28 L2 44 C9 37 18 27 19 29 C20 32 13 41 12 44 C20 34 28 27 30 29 C31 32 19 43 23 45 C25 46 28 41 29 39",
    ],
  ],
  a: [
    18,
    [
      "M0 39 C7 28 16 26 16 30 C14 26 6 30 2 40 C-1 49 7 47 16 31 L19 28 C14 36 8 46 13 45 C15 45 17 41 18 39",
    ],
  ],
};

export function sampleGreeting() {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  const samples = [];
  let offset = 0,
    length = 0;
  for (const char of "Merry Christmas") {
    if (char === " ") {
      offset += 17;
      continue;
    }
    const [advance, strokes] = glyphs[char];
    for (const stroke of strokes) {
      path.setAttribute("d", stroke);
      const distance = path.getTotalLength();
      const steps = Math.ceil(distance / 0.48);
      let last = path.getPointAtLength(0);
      for (let i = 1; i <= steps; i++) {
        const point = path.getPointAtLength((distance * i) / steps);
        const dx = point.x - last.x,
          dy = point.y - last.y;
        const step = Math.hypot(dx, dy) || 1;
        length += step;
        samples.push({ x: offset + point.x, y: point.y, nx: -dy / step, ny: dx / step, length });
        last = point;
      }
      // A pen lift takes a moment even though it leaves no ink.
      length += 1.8;
    }
    offset += advance;
  }
  // The distance lookup lets the bright nib follow the exact same strokes as the grains.
  function penAt(progress) {
    const target = progress * length;
    let lo = 0,
      hi = samples.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (samples[mid].length < target) lo = mid + 1;
      else hi = mid;
    }
    const here = samples[lo],
      before = samples[Math.max(0, lo - 1)];
    const mix = Math.max(
      0,
      Math.min(1, (target - before.length) / (here.length - before.length || 1))
    );
    return { x: before.x + (here.x - before.x) * mix, y: before.y + (here.y - before.y) * mix };
  }
  return { samples, width: offset + 10, length, penAt };
}
