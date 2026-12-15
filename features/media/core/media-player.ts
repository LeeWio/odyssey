import { MediaItem, PlayerState } from "../types";

export type StateChangeHandler = (state: PlayerState) => void;

export class MediaPlayer {
  private audio: HTMLAudioElement | null = null;
  private pendingPlay = false;
  private request = 0;
  private state: PlayerState;
  private onStateChange: StateChangeHandler;

  constructor(onStateChange: StateChangeHandler) {
    this.onStateChange = onStateChange;
    this.state = {
      queue: [],
      currentIndex: -1,
      playing: false,
      buffering: false,
      playbackError: false,
      currentTime: 0,
      duration: 0,
      volume: 1,
      shuffle: false,
    };
  }

  // HeroUI owns the single audio element, including Media Session and exclusive playback.
  attach = (audio: HTMLAudioElement | null) => {
    if (!audio) return;
    this.audio = audio;
    const listeners = new AbortController();
    const listen = (event: keyof HTMLMediaElementEventMap, handler: () => void) =>
      audio.addEventListener(event, handler, { signal: listeners.signal });

    listen("timeupdate", () => this.updateState({ currentTime: audio.currentTime }));
    listen("durationchange", () => {
      if (Number.isFinite(audio.duration)) this.updateState({ duration: audio.duration });
    });
    listen("play", () => {
      if (!audio.paused)
        this.updateState({ buffering: audio.readyState < 3, playbackError: false });
    });
    listen("playing", () =>
      this.updateState({ playing: true, buffering: false, playbackError: false })
    );
    listen("waiting", () => {
      if (!audio.paused) this.updateState({ buffering: true });
    });
    listen("pause", () => {
      if (audio.paused) this.updateState({ playing: false, buffering: false });
    });
    listen("ended", () => this.next());
    listen("error", () => {
      if (audio.error) this.fail();
    });
    return () => {
      this.request++;
      listeners.abort();
      audio.pause();
      this.audio = null;
    };
  };

  private fail() {
    this.updateState({ playing: false, buffering: false, playbackError: true });
  }

  private updateState(partialState: Partial<PlayerState>) {
    this.state = { ...this.state, ...partialState };
    this.onStateChange(this.state);
  }

  prepare(media: MediaItem) {
    if (this.state.queue.length || !media.tracks.length) return;
    this.updateState({
      currentMedia: media,
      queue: media.tracks,
      currentIndex: 0,
      duration: media.tracks[0].duration ?? 0,
    });
  }

  play(media: MediaItem, index = 0) {
    if (!this.audio || !Number.isInteger(index) || !media.tracks[index]) return;
    this.updateState({ currentMedia: media, queue: media.tracks });
    this.playAt(index);
  }

  playAt(index: number) {
    const track = this.state.queue[index];
    if (!this.audio || !Number.isInteger(index) || !track) return;
    this.request++;
    this.pendingPlay = true;
    this.updateState({
      currentIndex: index,
      playbackError: false,
      buffering: true,
      currentTime: 0,
      duration: track.duration ?? 0,
      playing: false,
    });
  }

  // React commits the new src before the provider calls this, including on automatic advance.
  playPendingTrack() {
    if (!this.pendingPlay || !this.audio) return;
    this.pendingPlay = false;
    this.audio.currentTime = 0;
    this.resume();
  }

  pause() {
    this.pendingPlay = false;
    this.request++;
    this.audio?.pause();
    this.updateState({ playing: false, buffering: false });
  }

  resume() {
    if (!this.audio || !this.audio.src) return;
    if (this.audio.error) this.audio.load();
    const request = ++this.request;
    this.updateState({ buffering: true, playbackError: false });
    this.audio.play().catch(() => {
      // Replacing a track or cancelling a pending play rejects the old promise.
      if (request === this.request) this.fail();
    });
  }

  toggle() {
    if (this.state.playing || this.state.buffering) {
      this.pause();
    } else {
      this.resume();
    }
  }

  toggleShuffle() {
    this.updateState({ shuffle: !this.state.shuffle });
  }

  stop() {
    if (!this.audio) return;
    this.pause();
    this.audio.currentTime = 0;
    this.updateState({ playing: false, currentTime: 0 });
  }

  next() {
    if (this.state.queue.length === 0) return;

    let nextIndex = this.state.currentIndex + 1;

    if (this.state.shuffle && this.state.queue.length > 1) {
      // Pick a random index that isn't the current one
      do {
        nextIndex = Math.floor(Math.random() * this.state.queue.length);
      } while (nextIndex === this.state.currentIndex);
    }

    if (nextIndex < this.state.queue.length) {
      this.playAt(nextIndex);
    } else {
      this.stop();
    }
  }

  previous() {
    if (this.state.currentIndex > 0) {
      this.playAt(this.state.currentIndex - 1);
    } else {
      this.seek(0);
    }
  }

  seek(seconds: number) {
    if (!this.audio || !Number.isFinite(seconds)) return;
    const currentTime = Math.max(0, Math.min(seconds, this.state.duration));
    this.audio.currentTime = currentTime;
    this.updateState({ currentTime });
  }

  setVolume(volume: number) {
    if (!this.audio) return;
    this.audio.volume = volume;
    this.updateState({ volume });
  }

  getState(): PlayerState {
    return this.state;
  }
}
