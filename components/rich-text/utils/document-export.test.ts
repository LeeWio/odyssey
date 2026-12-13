import { describe, expect, it } from "vitest";
import { buildPrintableDocument, buildWordDocument, escapeHtml } from "./document-export";

describe("document export", () => {
  it("escapes titles before embedding them in export markup", () => {
    expect(escapeHtml(`<script>alert("x")</script>`)).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;"
    );
  });

  it("creates print and Word-compatible wrappers", () => {
    expect(buildPrintableDocument("<p>Body</p>", "Title")).toContain("<title>Title</title>");
    expect(buildPrintableDocument("<p>Body</p>")).toContain("<p>Body</p>");
    expect(buildWordDocument("<p>Body</p>")).toContain("urn:schemas-microsoft-com:office:word");
  });
});
