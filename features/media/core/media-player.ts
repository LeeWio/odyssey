import { readSession, saveSession, savedTracks } from "./player-storage";
import type { MediaItem, PlayerState } from "../types";

export type StateChangeHandler = (state: PlayerState) => void;

function isArticleTap(event: MouseEvent) {
  const target = event.target;
  return (
    event.isTrusted &&
    !event.defaultPrevented &&
    target instanceof Element &&
    !!target.closest("[data-article-body]") &&
    !target.closest(
      'a, button, input, textarea, select, label, summary, [role="button"], [role="link"], [contenteditable="true"], audio, video, [data-article-audio]'
    ) &&
    window.getSelection()?.isCollapsed !== false
  );
}

export class MediaPlayer {
  private audio: HTMLAudioElement | null = null;
  private pendingPlay = false;
  private articleAutoplayPending = false;
  private request = 0;
  private failed = new Set<number>();
  private interruptedBy: HTMLAudioElement | null = null;
  private article: { media: MediaItem; previous?: PlayerState } | null = null;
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
      repeatOne: false,
      autoplay: true,
      recent: [],
    };
  }

  // HeroUI owns the single audio element, including Media Session and exclusive playback.
  attach = (audio: HTMLAudioElement | null) => {
    if (!audio) return;
    this.audio = audio;
    const listeners = new AbortController();
    const { signal } = listeners;
    const saved = readSession();
    if (saved && !this.state.queue.length) {
      this.restoreTime = saved.time;
      this.updateState({
        currentMedia: {
          id: saved.id,
          title: saved.title,
          type: "playlist",
          loop: saved.loop,
          tracks: saved.tracks,
        },
        queue: saved.tracks,
        currentIndex: saved.index,
        currentTime: saved.time,
        duration: saved.tracks[saved.index].duration ?? 0,
      });
    }
    window.addEventListener("pagehide", () => saveSession(this.state), { signal });
    try {
      const stored = localStorage.getItem("odyssey_music_volume");
      if (stored !== null && Number.isFinite(+stored)) this.setVolume(+stored);
      this.updateState({ autoplay: localStorage.getItem("odyssey_article_music") !== "off" });
      this.updateState({
        recent: savedTracks
          .parse(JSON.parse(localStorage.getItem("odyssey_music_recent") ?? "[]"))
          .slice(0, 30),
      });
    } catch {
      /* Storage is optional. */
    }
    const channel =
      typeof window !== "undefined" && window.BroadcastChannel
        ? new BroadcastChannel("odyssey-music")
        : null;
    if (channel)
      channel.onmessage = () => {
        if (
          this.state.playing ||
          this.state.buffering ||
          this.interruptedBy ||
          this.articleAutoplayPending
        )
          this.pause();
      };
    const canRetryArticle = () =>
      this.articleAutoplayPending &&
      this.article?.media === this.state.currentMedia &&
      this.state.autoplay &&
      this.state.playbackError === "blocked" &&
      audio.paused &&
      !document.hidden;
    // Some WeChat webviews permit playback once their bridge becomes ready.
    // If it is still blocked, keep the reader's first tap available.
    document.addEventListener(
      "WeixinJSBridgeReady",
      () => {
        if ("WeixinJSBridge" in window && canRetryArticle()) this.startPlayback();
      },
      { once: true, signal }
    );
    document.addEventListener(
      "click",
      (event) => {
        // The browser needs play() in the same activation as the tap.
        if (canRetryArticle() && isArticleTap(event)) this.resume();
      },
      { signal }
    );
    document.addEventListener(
      "play",
      (event) => {
        const target = event.target;
        if (!(target instanceof HTMLAudioElement) || target.paused) return;
        for (const preview of document.querySelectorAll<HTMLAudioElement>(
          "audio[data-music-preview]"
        )) {
          if (preview !== target && !preview.paused) preview.pause();
        }
        this.articleAutoplayPending = false;
        if (target === audio) return;
        if (!this.state.playing && !this.state.buffering && !this.interruptedBy) return;
        this.pause();
        if (target.closest("[data-article-audio]")) this.interruptedBy = target;
      },
      { capture: true, signal }
    );
    document.addEventListener(
      "ended",
      (event) => {
        if (event.target === this.interruptedBy) this.resume();
      },
      { capture: true, signal }
    );
    const listen = (event: keyof HTMLMediaElementEventMap, handler: () => void) =>
      audio.addEventListener(event, handler, { signal: listeners.signal });

    listen("timeupdate", () => this.updateState({ currentTime: audio.currentTime }));
    listen("durationchange", () => {
      if (Number.isFinite(audio.duration)) this.updateState({ duration: audio.duration });
    });
    listen("play", () => {
      this.interruptedBy = null;
      if (audio.paused) return;
      channel?.postMessage("play");
      this.updateState({ buffering: audio.readyState < 3, playbackError: false });
    });
    listen("playing", () => {
      this.failed.clear();
      const track = this.state.queue[this.state.currentIndex];
      const recent = track
        ? [track, ...this.state.recent.filter((item) => item.id !== track.id)].slice(0, 30)
        : this.state.recent;
      this.updateState({ playing: true, buffering: false, playbackError: false, recent });
      try {
        localStorage.setItem("odyssey_music_recent", JSON.stringify(recent));
      } catch {
        /* Storage is optional. */
      }
    });
    listen("waiting", () => {
      if (!audio.paused) this.updateState({ buffering: true });
    });
    listen("pause", () => {
      if (audio.paused) this.updateState({ playing: false, buffering: false });
    });
    listen("ended", () =>
      this.state.repeatOne ? this.playAt(this.state.currentIndex) : this.next()
    );
    listen("error", () => {
      if (audio.error && !this.pendingPlay) this.fail();
    });
    return () => {
      this.request++;
      this.articleAutoplayPending = false;
      channel?.close();
      listeners.abort();
      audio.pause();
      this.audio = null;
    };
  };

  private fail(blocked = false) {
    this.request++;
    if (!blocked) this.articleAutoplayPending = false;
    if (!blocked && this.state.queue.length) {
      const { currentIndex, queue, currentMedia } = this.state;
      this.failed.add(currentIndex);
      for (let step = 1; step < queue.length; step++) {
        if (!currentMedia?.loop && currentIndex + step >= queue.length) break;
        const index = (currentIndex + step) % queue.length;
        if (!this.failed.has(index)) {
          this.playAt(index);
          return;
        }
      }
    }
    this.updateState({
      playing: false,
      buffering: false,
      playbackError: blocked ? "blocked" : "unavailable",
    });
  }

  enterArticle(media: MediaItem, autoplay: boolean) {
    if (!this.audio || !media.tracks.length) return () => {};
    const article = { media };
    this.article = article;
    this.updateState({ articleMedia: media });
    // An already playing queue keeps priority until the reader explicitly switches.
    if (!this.state.playing && !this.state.buffering && !this.interruptedBy?.isConnected) {
      this.rememberQueue();
      this.interruptedBy = null;
      this.restoreTime = 0;
      this.failed.clear();
      this.updateState({
        currentMedia: media,
        queue: media.tracks,
        currentIndex: 0,
        currentTime: 0,
        duration: media.tracks[0].duration ?? 0,
        playbackError: false,
        shuffle: false,
        repeatOne: false,
      });
      if (autoplay && this.state.autoplay) {
        this.playAt(0);
        this.articleAutoplayPending = true;
      }
    }
    return () => {
      if (this.article !== article) return;
      const previous = this.article.previous;
      this.article = null;
      if (!previous || this.state.currentMedia !== media) {
        this.updateState({ articleMedia: undefined });
        return;
      }
      this.failed.clear();
      this.stop();
      this.updateState({
        ...previous,
        articleMedia: undefined,
        currentMedia: previous.currentMedia,
        volume: this.state.volume,
        autoplay: this.state.autoplay,
        recent: this.state.recent,
      });
      this.restoreTime = previous.currentTime;
    };
  }

  private rememberQueue() {
    if (!this.article) return;
    this.article.previous = { ...this.state, playing: false, buffering: false };
    saveSession(this.state);
  }

  private restoreTime = 0;

  setAutoplay(autoplay: boolean) {
    this.updateState({ autoplay });
    if (!autoplay && this.article && this.article.media === this.state.currentMedia) this.pause();
    try {
      localStorage.setItem("odyssey_article_music", autoplay ? "on" : "off");
    } catch {
      /* Private mode. */
    }
  }

  toggleRepeat() {
    this.updateState({ repeatOne: !this.state.repeatOne, shuffle: false });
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
    if (this.article?.media === media && this.state.currentMedia !== media) this.rememberQueue();
    this.failed.clear();
    this.updateState({
      currentMedia: media,
      queue: media.tracks,
      shuffle: false,
      repeatOne: false,
    });
    this.playAt(index);
  }

  playAt(index: number) {
    const track = this.state.queue[index];
    if (!this.audio || !Number.isInteger(index) || !track) return;
    this.request++;
    this.restoreTime = 0;
    this.interruptedBy = null;
    this.articleAutoplayPending = false;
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
    if (this.restoreTime && this.audio?.getAttribute("src")) {
      this.audio.currentTime = this.restoreTime;
      this.restoreTime = 0;
    }
    if (!this.pendingPlay || !this.audio) return;
    this.pendingPlay = false;
    this.audio.currentTime = 0;
    this.startPlayback();
  }

  pause() {
    this.articleAutoplayPending = false;
    this.interruptedBy = null;
    this.pendingPlay = false;
    this.request++;
    this.audio?.pause();
    this.updateState({ playing: false, buffering: false });
  }

  resume() {
    this.articleAutoplayPending = false;
    this.startPlayback();
  }

  private startPlayback() {
    this.interruptedBy = null;
    if (!this.audio || !this.audio.src) return;
    if (this.audio.error) this.audio.load();
    const request = ++this.request;
    this.updateState({ buffering: true, playbackError: false });
    this.audio.play().catch((error) => {
      // Replacing a track or cancelling a pending play rejects the old promise.
      if (request !== this.request) return;
      if (error?.name === "AbortError") this.pause();
      else this.fail(error?.name === "NotAllowedError");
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
    this.updateState({ shuffle: !this.state.shuffle, repeatOne: false });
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
    } else if (this.state.currentMedia?.loop) {
      this.playAt(0);
    } else {
      this.stop();
    }
  }

  previous() {
    if (this.state.currentIndex > 0) {
      this.playAt(this.state.currentIndex - 1);
    } else if (this.state.currentMedia?.loop && this.state.queue.length > 1) {
      this.playAt(this.state.queue.length - 1);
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
    if (!Number.isFinite(volume)) return;
    volume = Math.max(0, Math.min(1, volume));
    this.audio.volume = volume;
    try {
      localStorage.setItem("odyssey_music_volume", String(volume));
    } catch {
      /* Private mode. */
    }
    this.updateState({ volume });
  }

  getState(): PlayerState {
    return this.state;
  }
}
