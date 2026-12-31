import { expect, it } from "vitest";
import { journalArtwork } from "./journal-artwork";

it("keeps each story reproducible while varying colors, contours and depth", () => {
  const samples = Array.from({ length: 128 }, (_, i) => journalArtwork(i + 1));
  expect(samples).toEqual(samples.map((_, i) => journalArtwork(i + 1)));
  expect(new Set(samples.map((art) => art.mesh)).size).toBe(samples.length);
  expect(samples.some((art) => art.layers.length === 0)).toBe(true);
  expect(new Set(samples.map((art) => art.ground)).size).toBeGreaterThan(90);
  const paths = samples.flatMap((art) => art.layers.map((layer) => layer.path));
  for (const command of ["L", "Q", "C"])
    expect(paths.some((path) => path.includes(command))).toBe(true);
  expect(new Set(samples.map((art) => art.dark)).size).toBe(2);
});
