import localFont from "next/font/local";

/** One family for normal and italic. CSS requests the faces used by the page. */
export const fontSans = localFont({
  src: [
    {
      path: "../fonts/Geist/Geist-VariableFont_wght.woff2",
      style: "normal",
    },
    {
      path: "../fonts/Geist/Geist-Italic-VariableFont_wght.woff2",
      style: "italic",
    },
  ],
  adjustFontFallback: "Arial",
  display: "swap",
  preload: false,
  variable: "--font-sans",
});

export const fontMono = localFont({
  src: [
    {
      path: "../fonts/Geist_Mono/GeistMono-VariableFont_wght.woff2",
      style: "normal",
    },
    {
      path: "../fonts/Geist_Mono/GeistMono-Italic-VariableFont_wght.woff2",
      style: "italic",
    },
  ],
  adjustFontFallback: "Arial",
  display: "swap",
  preload: false,
  variable: "--font-mono",
});

export const fontDisplay = localFont({
  src: [
    {
      path: "../fonts/Instrument_Serif/InstrumentSerif-Regular.woff2",
      style: "normal",
    },
    {
      path: "../fonts/Instrument_Serif/InstrumentSerif-Italic.woff2",
      style: "italic",
    },
  ],
  adjustFontFallback: "Times New Roman",
  display: "swap",
  preload: false,
  variable: "--font-display",
});

export const fontBrutalismBody = localFont({
  src: "../fonts/Share_Tech_Mono/ShareTechMono-Regular.woff2",
  adjustFontFallback: "Arial",
  display: "swap",
  preload: false,
  variable: "--font-brutalism-body",
});

export const fontBrutalismDisplay = localFont({
  src: "../fonts/Anton/Anton-Regular.woff2",
  adjustFontFallback: "Arial",
  display: "swap",
  preload: false,
  variable: "--font-brutalism-display",
});

/** Comic Sans is available to rich-text font-family marks without changing the default body face. */
export const fontComicSans = localFont({
  src: [
    {
      path: "../fonts/Comic_Sans_MS/ComicSansMS-Regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../fonts/Comic_Sans_MS/ComicSansMS-Italic.ttf",
      weight: "400",
      style: "italic",
    },
    {
      path: "../fonts/Comic_Sans_MS/ComicSansMS-Bold.ttf",
      weight: "700",
      style: "normal",
    },
    {
      path: "../fonts/Comic_Sans_MS/ComicSansMS-BoldItalic.ttf",
      weight: "700",
      style: "italic",
    },
  ],
  adjustFontFallback: false,
  declarations: [{ prop: "font-family", value: "Comic Sans MS" }],
  display: "swap",
  preload: false,
  variable: "--font-comic-sans",
});
