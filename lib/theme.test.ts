import { describe, expect, it } from "vitest";

import { getInitialTheme, getStoredThemeVariant } from "./theme";

describe("getStoredThemeVariant", () => {
  it("uses the cookie when localStorage is empty", () => {
    localStorage.removeItem("odyssey_theme_variant");
    document.cookie = "odyssey_theme_variant=mouve; path=/";

    expect(getStoredThemeVariant()).toBe("mouve");

    document.cookie = "odyssey_theme_variant=; path=/; max-age=0";
  });
});

describe("getInitialTheme", () => {
  it("reads the palette and mode cookies", () => {
    expect(getInitialTheme("odyssey_theme_variant=mouve; odyssey_theme_mode=light")).toEqual({
      resolvedMode: "light",
      selector: "mouve-light",
      variant: "mouve",
    });
  });

  it("falls back to the legacy combined cookie", () => {
    expect(getInitialTheme("odyssey_theme=brutalism-dark").selector).toBe("brutalism-dark");
  });

  it("uses the dark selector when mode is system", () => {
    expect(getInitialTheme("odyssey_theme_mode=system").selector).toBe("glass-dark");
  });
});
