import type { JSONContent } from "@tiptap/core";
import { zipSync, unzipSync, strToU8, strFromU8 } from "fflate";
import { escapeHtml } from "./document-export";

const word = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const types = "application/vnd.openxmlformats-officedocument.wordprocessingml.";
const marks = { b: "bold", i: "italic", u: "underline", strike: "strike" };
const limit = 2 * 1024 * 1024;
const tableEndStyle = "OdysseyTableEnd";

function run(text: string, format: JSONContent["marks"] = []) {
  const styles = Object.entries(marks)
    .filter(([, name]) => format.some((m) => m.type === name))
    .map(([tag]) => (tag === "u" ? '<w:u w:val="single"/>' : "<w:" + tag + "/>"))
    .join("");
  return (
    "<w:r><w:rPr>" +
    styles +
    '</w:rPr><w:t xml:space="preserve">' +
    escapeHtml(text).replaceAll("\n", '</w:t><w:br/><w:t xml:space="preserve">') +
    "</w:t></w:r>"
  );
}

function serialize(node: JSONContent, prefix = ""): string {
  const children = node.content ?? [];
  const inner = () => children.map((child) => serialize(child)).join("");
  switch (node.type) {
    case "text":
      return run(node.text ?? "", node.marks);
    case "hardBreak":
      return "<w:r><w:br/></w:r>";
    case "emoji":
    case "mention":
    case "inlineMath":
      return run(
        String(
          node.attrs?.emoji ?? node.attrs?.label ?? node.attrs?.latex ?? node.attrs?.name ?? ""
        )
      );
    case "heading":
    case "paragraph":
    case "codeSnippet":
    case "codeBlock":
    case "detailsSummary": {
      const style =
        node.type === "heading"
          ? '<w:pPr><w:pStyle w:val="Heading' + Number(node.attrs?.level ?? 1) + '"/></w:pPr>'
          : "";
      return "<w:p>" + style + (prefix ? run(prefix) : "") + inner() + "</w:p>";
    }
    case "orderedList":
    case "taskList":
    case "bulletList":
      return children
        .map((item, i) =>
          item.content
            ?.map((child, j) =>
              serialize(
                child,
                j
                  ? ""
                  : node.type === "orderedList"
                    ? String(i + Number(node.attrs?.start ?? 1)) + ". "
                    : node.type === "taskList"
                      ? item.attrs?.checked
                        ? "☑ "
                        : "☐ "
                      : "• "
              )
            )
            .join("")
        )
        .join("");
    case "table":
      return "<w:tbl><w:tblPr/><w:tblGrid/>" + inner() + "</w:tbl>";
    case "tableRow":
      return "<w:tr>" + inner() + "</w:tr>";
    case "tableCell":
    case "tableHeader":
      return "<w:tc>" + (inner() || "<w:p/>") + "</w:tc>";
    default: {
      const label = node.attrs?.alt || node.attrs?.fileName || node.attrs?.latex || node.attrs?.src;
      return children.length ? inner() : label ? "<w:p>" + run(String(label)) + "</w:p>" : "";
    }
  }
}

// Keep Word as a portable, deliberately limited interchange format. The
// archive has no external relationships, macros, embedded HTML or media.
export function exportDocx(doc: JSONContent) {
  const relationships = (type: string, target: string) =>
    strToU8(
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/${type}" Target="${target}"/></Relationships>`
    );
  const styles = [1, 2, 3]
    .map(
      (n) =>
        `<w:style w:type="paragraph" w:styleId="Heading${n}"><w:name w:val="heading ${n}"/><w:pPr><w:outlineLvl w:val="${n - 1}"/></w:pPr><w:rPr><w:b/><w:sz w:val="${40 - n * 4}"/></w:rPr></w:style>`
    )
    .join("");
  // Writer needs a paragraph after a terminal table to end text export.
  // Mark only the synthetic paragraph so an authored blank line survives import.
  const content = serialize(doc);
  const trailing = content.endsWith("</w:tbl>")
    ? `<w:p><w:pPr><w:pStyle w:val="${tableEndStyle}"/></w:pPr></w:p>`
    : "";
  const trailingStyle = trailing
    ? `<w:style w:type="paragraph" w:styleId="${tableEndStyle}"><w:name w:val="Table end"/></w:style>`
    : "";
  return zipSync({
    "[Content_Types].xml": strToU8(
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${types}document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${types}styles+xml"/></Types>`
    ),
    "_rels/.rels": relationships("officeDocument", "word/document.xml"),
    "word/_rels/document.xml.rels": relationships("styles", "styles.xml"),
    "word/styles.xml": strToU8(`<w:styles xmlns:w="${word}">${styles}${trailingStyle}</w:styles>`),
    "word/document.xml": strToU8(
      `<w:document xmlns:w="${word}"><w:body>${content}${trailing}<w:sectPr/></w:body></w:document>`
    ),
  });
}

const children = (node: Element, tag: string) =>
  Array.from(node.children).filter((el) => el.namespaceURI === word && el.localName === tag);
const value = (element?: Element) => element?.getAttributeNS(word, "val");
function paragraph(p: Element): JSONContent {
  const props = children(p, "pPr")[0];
  const level = props && value(children(props, "pStyle")[0])?.match(/^heading ?([123])$/i)?.[1];
  const content: JSONContent[] = [];
  if (props && children(props, "numPr").length) content.push({ type: "text", text: "• " });
  const runs = Array.from(p.children).flatMap((el) =>
    el.namespaceURI !== word
      ? []
      : el.localName === "r"
        ? [el]
        : el.localName === "hyperlink"
          ? children(el, "r")
          : []
  );
  for (const r of runs) {
    const props = children(r, "rPr")[0];
    const format = Object.entries(marks)
      .filter(
        ([tag]) =>
          props &&
          children(props, tag).some(
            (el) => !["0", "false", "none", "off"].includes(value(el) ?? "")
          )
      )
      .map(([, type]) => ({ type }));
    for (const part of Array.from(r.children)) {
      if (part.namespaceURI !== word) continue;
      if (["br", "cr"].includes(part.localName)) content.push({ type: "hardBreak" });
      const text = part.localName === "tab" ? "\t" : part.localName === "t" ? part.textContent : "";
      if (text) content.push({ type: "text", text, ...(format.length ? { marks: format } : {}) });
    }
  }
  return level
    ? { type: "heading", attrs: { level: Number(level) }, content }
    : { type: "paragraph", content };
}

export function importDocx(data: Uint8Array): JSONContent {
  if (data.length > limit) throw new Error("File too large");
  let seen = false;
  const path = "word/document.xml";
  const parts = unzipSync(data, {
    filter: (entry) => {
      if (entry.name !== path) return false;
      if (seen || entry.originalSize > limit) throw new Error("Invalid document size");
      seen = true;
      return true;
    },
  });
  if (!parts[path]?.length || parts[path].length > limit) throw new Error("Missing document");
  const source = strFromU8(parts[path]);
  if (/<!DOCTYPE|<!ENTITY/i.test(source)) throw new Error("Unsupported XML declaration");
  const xml = new DOMParser().parseFromString(source, "application/xml");
  const body = children(xml.documentElement, "body")[0];
  if (xml.querySelector("parsererror") || !body) throw new Error("Invalid Word document");
  const content: JSONContent[] = [];
  for (const el of Array.from(body.children)) {
    if (el.namespaceURI !== word) continue;
    if (el.localName === "p") {
      const node = paragraph(el);
      const props = children(el, "pPr")[0];
      if (
        content.at(-1)?.type === "table" &&
        !node.content?.length &&
        props &&
        value(children(props, "pStyle")[0]) === tableEndStyle
      )
        continue;
      content.push(node);
    }
    if (el.localName === "tbl") {
      const rows = children(el, "tr").map((row) => ({
        type: "tableRow",
        content: children(row, "tc").map((cell) => {
          const paragraphs = children(cell, "p").map(paragraph);
          return {
            type: "tableCell",
            content: paragraphs.length ? paragraphs : [{ type: "paragraph" }],
          };
        }),
      }));
      if (
        !rows.length ||
        rows.some((row) => !row.content.length || row.content.length !== rows[0].content.length)
      )
        throw new Error("Unsupported table");
      content.push({ type: "table", content: rows });
    }
  }
  if (!content.length || !body.getElementsByTagNameNS(word, "t").length || !content.some(hasText))
    throw new Error("No supported text");
  return { type: "doc", content };
}
function hasText(node: JSONContent): boolean {
  return !!node.text?.trim() || !!node.content?.some(hasText);
}
