import type { Route } from "@playwright/test";

function wavFile() {
  const sampleRate = 8000;
  const samples = sampleRate * 16;
  const buffer = Buffer.alloc(44 + samples * 2);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(buffer.length - 8, 4);
  buffer.write("WAVEfmt ", 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(samples * 2, 40);
  for (let index = 0; index < samples; index++) {
    const envelope = (index / samples) * 300;
    buffer.writeInt16LE(
      Math.round(Math.sin((index * 2 * Math.PI * 440) / sampleRate) * envelope),
      44 + index * 2
    );
  }
  return buffer;
}

export const wav = wavFile();
export async function serveAudio(route: Route) {
  const range = /^bytes=(\d+)-(\d*)$/.exec(route.request().headers().range ?? "");
  if (!range) return route.fulfill({ contentType: "audio/wav", body: wav });
  const start = Number(range[1]);
  const end = Math.min(range[2] ? Number(range[2]) : wav.length - 1, wav.length - 1);
  if (start > end)
    return route.fulfill({ status: 416, headers: { "Content-Range": `bytes */${wav.length}` } });
  return route.fulfill({
    status: 206,
    contentType: "audio/wav",
    headers: { "Content-Range": `bytes ${start}-${end}/${wav.length}`, "Accept-Ranges": "bytes" },
    body: wav.subarray(start, end + 1),
  });
}
