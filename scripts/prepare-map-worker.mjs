import { copyFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import maplibre from "maplibre-gl/package.json" with { type: "json" };

const packageDir = dirname(fileURLToPath(import.meta.resolve("maplibre-gl/package.json")));
const destination = new URL(`../public/vendor/maplibre/${maplibre.version}/`, import.meta.url);

await mkdir(destination, { recursive: true });
for (const file of ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"]) {
  await copyFile(join(packageDir, "dist", file), new URL(file, destination));
}
await copyFile(join(packageDir, "LICENSE.txt"), new URL("LICENSE.txt", destination));
