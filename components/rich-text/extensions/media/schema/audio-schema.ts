import { createAtomBlockMarkdownSpec, parseAttributes } from "@tiptap/core";
import { Audio as TiptapAudio } from "@tiptap/extension-audio";
import {
  audioDuration,
  audioFileLabel,
  audioPeaks,
  audioSource,
  audioTitle,
} from "../utils/audio-attributes";

function parsePeaks(value: string | null) {
  if (!value || value.length > 1024) return null;
  try {
    return audioPeaks(JSON.parse(value));
  } catch {
    return null;
  }
}

export const AudioSchema = TiptapAudio.extend({
  addAttributes() {
    return {
      src: {
        default: null,
        parseHTML: (element) =>
          audioSource(
            (element.matches("audio") ? element : element.querySelector("audio"))?.getAttribute(
              "src"
            )
          ),
      },
      title: {
        default: "",
        parseHTML: (element) =>
          audioTitle(element.getAttribute("data-title") ?? element.getAttribute("title")),
      },
      fileName: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-file-name") ?? "",
      },
      fileSize: {
        default: 0,
        parseHTML: (element) => Number(element.getAttribute("data-file-size")) || 0,
      },
      mimeType: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-mime-type") ?? "",
      },
      duration: {
        default: null,
        parseHTML: (element) => audioDuration(Number(element.getAttribute("data-duration"))),
      },
      waveformPeaks: {
        default: null,
        parseHTML: (element) => parsePeaks(element.getAttribute("data-waveform-peaks")),
      },
      uploadId: { default: null, rendered: false },
    };
  },

  parseHTML() {
    return [{ tag: "figure[data-article-audio]" }, { tag: "audio[src]" }];
  },

  renderHTML({ node }) {
    const { title, fileName, fileSize, mimeType, duration, waveformPeaks } = node.attrs;
    const src = audioSource(node.attrs.src);
    const label = audioTitle(title) || audioFileLabel(fileName, src);
    const peaks = audioPeaks(waveformPeaks);

    return [
      "figure",
      {
        class: "flex min-h-28 min-w-0 flex-col justify-center gap-2",
        "data-article-audio": "",
        "data-title": audioTitle(title) || null,
        "data-file-name": fileName || null,
        "data-file-size": fileSize > 0 ? fileSize : null,
        "data-mime-type": mimeType || null,
        "data-duration": audioDuration(duration),
        "data-waveform-peaks": peaks ? JSON.stringify(peaks) : null,
      },
      ...(label ? [["figcaption", { class: "truncate text-sm font-medium" }, label]] : []),
      ...(src
        ? [
            [
              "audio",
              { "aria-label": label || null, class: "w-full", controls: "", preload: "none", src },
            ],
          ]
        : []),
    ];
  },

  renderText({ node }) {
    return audioSource(node.attrs.src) ?? audioTitle(node.attrs.title);
  },

  ...createAtomBlockMarkdownSpec({
    nodeName: "audio",
    allowedAttributes: ["src", "duration"],
    parseAttributes: (source) => {
      const { src, duration } = parseAttributes(source);
      return { src: audioSource(src), duration: audioDuration(Number(duration)) };
    },
  }),
}).configure({
  allowBase64: false,
  addPasteHandler: true,
  inline: false,
});
