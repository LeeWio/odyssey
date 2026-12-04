import { describe, expect, it } from "vitest";
import { localizeApiPayload } from "./api-localization";

describe("API payload localization", () => {
  const category = { name: "Systems", translations: { ZH: { name: "系统" } } };
  const post = { title: "Original", translations: { zh: { title: "译文" } } };

  it("copies only the path to a changed taxonomy field", () => {
    const payload = { data: [post, { category }], metadata: { count: 2 } };
    const result = localizeApiPayload(payload, "zh");
    expect(result.data).not.toBe(payload.data);
    expect(result.data[1]).toEqual({ category: { ...category, name: "系统" } });
    expect(category.name).toBe("Systems");
    expect(result.data[0]).toBe(post);
    expect(result.metadata).toBe(payload.metadata);
  });

  it("reuses an untranslated tree and a tree already in the selected language", () => {
    const payload = { data: [post, { ...category, name: "系统" }], cursor: null };
    expect(localizeApiPayload(payload, "zh")).toBe(payload);
    expect(localizeApiPayload(post, "en")).toBe(post);
  });
});
