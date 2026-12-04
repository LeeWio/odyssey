import { describe, expect, it } from "vitest";
import { serializeCsv } from "./csv";

describe("dashboard CSV exports", () => {
  it("preserves delimiters, quotes, embedded line endings and Unicode in data cells", () => {
    expect(
      serializeCsv([
        ["Title", "Category", "Author", "Views", "Column"],
        ['他说 "你好", again\nNext line', "Music, books", "First\rLast", 0, ""],
      ])
    ).toBe(
      'Title,Category,Author,Views,Column\r\n"他说 ""你好"", again\nNext line","Music, books","First\rLast",0,'
    );
  });
});
