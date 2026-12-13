import type { JSONContent } from "@tiptap/core";

export const AUDIO_DOCUMENT: JSONContent = {
  type: "doc",
  content: [
    { type: "paragraph", content: [{ type: "text", text: "Notes from the field." }] },
    {
      type: "audio",
      attrs: {
        src: "/audio-e2e/field.wav",
        title: "Field recording",
        fileName: "field.wav",
        fileSize: 256044,
        duration: 16,
        waveformPeaks: Array.from({ length: 64 }, (_, index) => ((index % 10) + 1) / 10),
      },
    },
    {
      type: "audio",
      attrs: { src: "/audio-e2e/voice.wav", title: "Voice memo" },
    },
    { type: "paragraph" },
  ],
};
