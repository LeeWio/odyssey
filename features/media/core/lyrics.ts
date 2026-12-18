export function parseLyrics(input: string) {
  const offset = Number(input.match(/\[offset:([+-]?\d+)\]/i)?.[1] ?? 0) / 1000;
  const lines = input
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const timed = lines.flatMap((line) => {
    const stamps = [...line.matchAll(/\[(\d{1,4}):([0-5]?\d(?:\.\d+)?)\]/g)];
    const text = line.slice(line.lastIndexOf("]") + 1).trim();
    return text
      ? stamps.map((match) => ({
          time: Math.max(0, Number(match[1]) * 60 + Number(match[2]) - offset),
          text,
        }))
      : [];
  });
  return timed.length
    ? timed.sort((a, b) => a.time - b.time)
    : lines.map((text) => ({ time: null, text }));
}
