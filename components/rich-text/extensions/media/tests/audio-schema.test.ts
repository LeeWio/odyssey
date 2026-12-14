import { generateHTML, generateJSON } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import { createConversionExtensions } from "../../conversion-schema";
import { getMediaValidationIssues } from "../../../utils/document-normalizer";
import { AUDIO_DOCUMENT } from "../../../testing/audio.fixture";
import { audioSource } from "../utils/audio-attributes";

describe("article audio", () => {
  it("keeps media metadata in HTML without serializing playback state", () => {
    const extensions = createConversionExtensions();
    const html = generateHTML(AUDIO_DOCUMENT, extensions);
    expect(html).toContain('data-duration="16"');
    expect(html).toContain('preload="none"');
    expect(html).toContain("Field recording");
    expect(html).not.toMatch(/autoplay|uploadId|playbackRate/);
    expect(generateJSON(html, extensions).content?.[1]).toMatchObject(AUDIO_DOCUMENT.content![1]);
  });

  it("keeps unsafe sources out of the player and blocks publication", () => {
    for (const src of [
      "blob:local",
      "data:audio/wav;base64,aaaa",
      "javascript:alert(1)",
      "//invalid.test/clip",
      "/\\invalid.test/clip",
    ]) {
      expect(audioSource(src)).toBeNull();
      const document = { type: "doc", content: [{ type: "audio", attrs: { src } }] };
      expect(getMediaValidationIssues(document)).toEqual([
        { code: "missing-source", nodeType: "audio" },
      ]);
      expect(generateHTML(document, createConversionExtensions())).not.toContain("<audio");
    }
  });

  it("accepts portable audio without an article wrapper", () => {
    const document = generateJSON(
      '<audio src="/voice.wav" title="Voice memo" controls></audio>',
      createConversionExtensions()
    );
    expect(document.content?.[0]).toMatchObject({
      type: "audio",
      attrs: { src: "/voice.wav", title: "Voice memo", duration: null, waveformPeaks: null },
    });
  });
});
