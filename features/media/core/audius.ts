import { z } from "zod";
import type { MediaTrack } from "../types";

const api = "https://api.audius.co/v1";
const trackId = z.string().regex(/^[a-zA-Z0-9]+$/);
const artwork = z.url({ protocol: /^https$/ });
const trackSchema = z.object({
  id: trackId,
  title: z.string().trim().min(1),
  user: z.object({ name: z.string().trim().min(1), handle: z.string().optional() }),
  duration: z.number().positive(),
  artwork: z
    .object({ "480x480": artwork, mirrors: z.array(artwork).optional().catch(undefined) })
    .nullish()
    .catch(null),
  is_streamable: z.literal(true),
  is_stream_gated: z.literal(false),
  access: z.object({ stream: z.boolean() }).nullish(),
});

export function parseAudiusTracks(response: unknown): MediaTrack[] {
  const { data } = z.object({ data: z.array(z.unknown()) }).parse(response);
  const tracks: MediaTrack[] = [];
  const covers = new Set<string>();
  const ids = new Set<string>();
  for (const item of data) {
    const result = trackSchema.safeParse(item);
    if (!result.success) continue;
    const track = result.data;
    if (track.access?.stream === false || ids.has(track.id)) continue;
    // Several tracks on one release can point at different hosts for the same cover.
    const cover = track.artwork?.["480x480"];
    const path = cover && new URL(cover).pathname;
    if (path && covers.has(path)) continue;
    if (path) covers.add(path);
    ids.add(track.id);
    // This label publishes artist credits in the title, with the label as uploader.
    const credit = track.user.handle === "chillhopmusic" && track.title.match(/^(.+?) - (.+)$/);
    tracks.push({
      id: track.id,
      title: credit ? credit[2] : track.title,
      artist: credit ? credit[1] : track.user.name,
      cover,
      coverFallbacks: path
        ? track.artwork?.mirrors?.slice(0, 2).map((mirror) => new URL(mirror).origin + path)
        : undefined,
      duration: track.duration,
      src: `${api}/tracks/${track.id}/stream`,
    });
    if (tracks.length === 12) break;
  }
  return tracks;
}

export async function loadAudiusTracks(signal: AbortSignal) {
  const response = await fetch(`${api}/tracks/trending?genre=Lo-Fi&limit=50&time=week`, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
    credentials: "omit",
  });
  if (!response.ok) throw new Error("Audius unavailable");
  const tracks = parseAudiusTracks(await response.json());
  if (!tracks.length) throw new Error("No playable tracks");
  return tracks;
}
