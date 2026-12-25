import type { Node as PMNode } from "@tiptap/pm/model";

export function writingStats(text: string) {
  const han = text.match(/\p{Script=Han}/gu)?.length ?? 0;
  const words = text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)?.length ?? 0;
  const minutes = Math.ceil(han / 400 + words / 200);
  return { han, words, minutes };
}

const punctuation: Record<string, string> = {
  ",": "，",
  ".": "。",
  "?": "？",
  "!": "！",
  ":": "：",
  ";": "；",
};
const han = /\p{Script=Han}/u;
const latin = /[a-zA-Z0-9]/;

export function polishText(text: string, previous = "", next = "") {
  // Protect URLs, email addresses and literal spaces outside Chinese prose.
  const parts = text.split(
    /((?:https?:\/\/|www\.)[^\s\u3000-\u303f，。！？；：\p{Script=Han}]+|[\w.+-]+@[\w.-]+\.\w+)/giu
  );
  return parts
    .map((chunk, index) => {
      if (index % 2) return chunk;
      const before = index ? "" : previous;
      const after = index === parts.length - 1 ? next : "";
      if (!han.test(before + chunk + after)) return chunk;
      let result = "";
      const chars = Array.from(chunk);
      for (let i = 0; i < chars.length; i++) {
        const ch = chars[i],
          left = chars[i - 1] ?? before,
          right = chars[i + 1] ?? after;
        if (ch === " " && left === " ") continue;
        if ((han.test(left) && latin.test(ch)) || (latin.test(left) && han.test(ch))) result += " ";
        result +=
          punctuation[ch] &&
          (han.test(left) || han.test(right)) &&
          !(ch === "." && (right === "." || left === "." || latin.test(right)))
            ? punctuation[ch]
            : ch;
      }
      return result;
    })
    .join("");
}

export function typographyChanges(doc: PMNode, range?: { from: number; to: number }) {
  const changes: { from: number; before: string; after: string }[] = [];
  const editable = (node: PMNode | null) =>
    node?.isText && !node.marks.some((mark) => mark.type.spec.code || mark.type.name === "link");
  doc.descendants((node, pos, parent, index) => {
    if (node.type.spec.code || node.type.name === "codeSnippet") return false;
    if (!parent || !editable(node) || !node.text) return;
    const left = parent.maybeChild(index - 1),
      right = parent.maybeChild(index + 1);
    const start = range ? Math.max(0, range.from - pos) : 0;
    const end = range ? Math.min(node.text.length, range.to - pos) : node.text.length;
    if (start >= end) return;
    const before = node.text.slice(start, end);
    const after = polishText(
      before,
      start ? node.text[start - 1] : editable(left) ? left?.text?.slice(-1) : "",
      node.text[end] ?? (editable(right) ? right?.text?.slice(0, 1) : "")
    );
    if (after !== before) changes.push({ from: pos + start, before, after });
  });
  return changes;
}
