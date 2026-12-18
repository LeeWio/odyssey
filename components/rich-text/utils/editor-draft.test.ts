import { describe, expect, it } from "vitest";

import { sanitizePostData } from "./editor-draft";

describe("article draft metadata", () => {
  it("restores older drafts with the original fields and opaque translation data", () => {
    const translations = {
      zh: { title: "中文标题", content: "正文" },
      en: { title: "English", summary: "Excerpt" },
    };
    expect(
      sanitizePostData({
        title: "Original title",
        summary: "Original excerpt",
        content: "Original document",
        translations,
      })
    ).toEqual({
      title: "Original title",
      summary: "Original excerpt",
      content: "Original document",
      translations,
    });
  });

  it("keeps music order and distinguishes clearing music from a missing field", () => {
    const tracks = [2, 1].map((fileId) => ({
      fileId,
      title: "Song",
      artist: "",
      src: "/files/" + fileId,
    }));
    const music = { autoplay: true, tracks };
    expect(sanitizePostData({ music })?.music).toEqual(music);
    expect(sanitizePostData({ music: null })?.music).toBeNull();
    expect(sanitizePostData({ music: { tracks: [] } })?.music).toBeUndefined();
    expect(sanitizePostData({})?.music).toBeUndefined();
  });

  it("preserves a saved check-in and an explicit weather removal", () => {
    const entryContext = {
      mood: "CALM",
      place: { precision: "VENUE", label: "南街咖啡" },
      weather: null,
    };
    expect(sanitizePostData({ entryContext })?.entryContext).toEqual(entryContext);
    expect(sanitizePostData({ entryContext: {} })?.entryContext).toEqual({});
    expect(sanitizePostData({})?.entryContext).toBeUndefined();
  });
});
