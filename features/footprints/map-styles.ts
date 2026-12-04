import { getVersion } from "maplibre-gl";

// OpenFreeMap's public instance serves these without an API key or registration, so the
// demos stay renderable for anyone copying them. Keyed providers watermark unkeyed tiles.
export const footprintMapStyles = {
  dark: "https://tiles.openfreemap.org/styles/dark",
  light: "https://tiles.openfreemap.org/styles/positron",
};

export const footprintMapWorkerUrl = `/vendor/maplibre/${getVersion()}/maplibre-gl-worker.mjs`;
