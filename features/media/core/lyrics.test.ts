import { describe, expect, it } from "vitest";
import { parseLyrics } from "./lyrics";

describe("local lyrics", () => {
  it("expands repeated timestamps, applies the LRC offset and orders lines", () => {
    expect(
      parseLyrics("[ar:Artist]\r\n[offset:+500]\n[01:12.5][00:00.10]Refrain\n[00:23]Verse")
    ).toEqual([
      { time: 0, text: "Refrain" },
      { time: 22.5, text: "Verse" },
      { time: 72, text: "Refrain" },
    ]);
  });
  it("leaves plain lyrics readable without creating seek positions", () => {
    expect(parseLyrics(" One\n\nTwo ")).toEqual([
      { time: null, text: "One" },
      { time: null, text: "Two" },
    ]);
  });
});
