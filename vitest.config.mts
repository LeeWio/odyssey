import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
      "@heroui-pro/react/carousel": fileURLToPath(
        new URL("./components/rich-text/testing/heroui-pro-carousel.mock.ts", import.meta.url)
      ),
      "@heroui-pro/react/resizable": fileURLToPath(
        new URL("./components/rich-text/testing/heroui-pro-resizable.mock.ts", import.meta.url)
      ),
      "@heroui-pro/react/rich-text-editor": fileURLToPath(
        new URL("./components/rich-text/testing/heroui-pro.mock.ts", import.meta.url)
      ),
      "@heroui-pro/react": fileURLToPath(
        new URL("./components/rich-text/testing/heroui-pro.mock.ts", import.meta.url)
      ),
      "@heroui/react": fileURLToPath(
        new URL("./components/rich-text/testing/heroui.mock.ts", import.meta.url)
      ),
    },
  },
  test: {
    environment: "jsdom",
    environmentOptions: {
      jsdom: {
        url: "http://localhost/",
      },
    },
    include: [
      "app/**/route.test.ts",
      "app/**/page.test.ts",
      "hooks/**/*.test.ts",
      "components/ui/**/*.test.ts",
      "components/reading/**/*.test.ts",
      "components/rich-text/**/*.test.ts",
      "components/auth/**/*.test.ts",
      "components/comment/**/*.test.ts",
      "components/command-palette/**/*.test.ts",
      "components/card/**/*.test.ts",
      "features/home/**/*.test.ts",
      "features/media/**/*.test.ts",
      "components/shader-background/**/*.test.ts",
      "lib/**/*.test.ts",
      "i18n/**/*.test.ts",
      "features/moment/**/*.test.ts",
      "features/notification/**/*.test.ts",
      "features/footprints/**/*.test.ts",
      "features/uses/**/*.test.ts",
      "features/blog/index/**/*.test.ts",
      "features/blog/reader/article-actions/**/*.test.ts",
      "features/blog/reader/article-ambient-background.test.ts",
      "features/blog/reader/article/**/*.test.ts",
    ],
    setupFiles: ["./components/rich-text/testing/setup.ts"],
  },
});
