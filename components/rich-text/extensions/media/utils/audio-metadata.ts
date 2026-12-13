import { AUDIO_PEAK_COUNT, audioDuration } from "./audio-attributes";

interface AudioMetadata {
  duration: number | null;
  waveformPeaks: number[] | null;
}

const MAX_WAVEFORM_BYTES = 12 * 1024 * 1024;
const MAX_WAVEFORM_SECONDS = 180;
const METADATA_BUDGET_MS = 1500;

function readDuration(file: File, signal: AbortSignal): Promise<number | null> {
  if (signal.aborted) return Promise.resolve(null);
  const src = URL.createObjectURL(file);
  const audio = document.createElement("audio");

  return new Promise((resolve) => {
    function finish() {
      const duration = audioDuration(audio.duration);
      signal.removeEventListener("abort", finish);
      audio.onloadedmetadata = null;
      audio.onerror = null;
      audio.removeAttribute("src");
      audio.load();
      URL.revokeObjectURL(src);
      resolve(duration);
    }

    signal.addEventListener("abort", finish, { once: true });
    audio.preload = "metadata";
    audio.onloadedmetadata = finish;
    audio.onerror = finish;
    audio.src = src;
  });
}

function measurePeaks(buffer: AudioBuffer): number[] {
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) =>
    buffer.getChannelData(index)
  );
  const peaks = Array.from({ length: AUDIO_PEAK_COUNT }, (_, index) => {
    const start = Math.floor((index * buffer.length) / AUDIO_PEAK_COUNT);
    const end = Math.floor(((index + 1) * buffer.length) / AUDIO_PEAK_COUNT);
    let peak = 0;
    for (const samples of channels) {
      for (let sample = start; sample < end; sample++) {
        peak = Math.max(peak, Math.abs(samples[sample]));
      }
    }
    return peak;
  });
  const maximum = Math.max(...peaks);
  return maximum > 0 ? peaks.map((peak) => Math.round((peak / maximum) * 100) / 100) : peaks;
}

/** Best effort on the author's local file. Playback never needs a separate waveform fetch. */
export async function inspectAudioFile(file: File, signal: AbortSignal): Promise<AudioMetadata> {
  const budget = AbortSignal.any([signal, AbortSignal.timeout(METADATA_BUDGET_MS)]);
  const metadata: AudioMetadata = { duration: null, waveformPeaks: null };

  try {
    metadata.duration = await readDuration(file, budget);
    if (
      budget.aborted ||
      !metadata.duration ||
      metadata.duration > MAX_WAVEFORM_SECONDS ||
      file.size > MAX_WAVEFORM_BYTES ||
      typeof OfflineAudioContext === "undefined"
    ) {
      return metadata;
    }

    const bytes = await file.arrayBuffer();
    if (budget.aborted) return metadata;

    // Decode at a lower sample rate. Playback continues to use the original file.
    const context = new OfflineAudioContext(1, 1, 8000);
    return await new Promise<AudioMetadata>((resolve) => {
      const finish = (waveformPeaks: number[] | null) => {
        budget.removeEventListener("abort", abort);
        resolve({ ...metadata, waveformPeaks });
      };
      const abort = () => finish(null);
      budget.addEventListener("abort", abort, { once: true });
      void context.decodeAudioData(bytes).then(
        (buffer) => finish(budget.aborted ? null : measurePeaks(buffer)),
        () => finish(null)
      );
    });
  } catch {
    return metadata;
  }
}
