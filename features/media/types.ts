export interface MediaTrack {
  id: string;
  title: string;
  artist?: string;
  cover?: string;
  coverFallbacks?: string[];
  src: string;
  duration?: number;
  peaks?: number[];
  lyricsKey?: string;
}

export type MediaItemType = "track" | "album" | "playlist";

export interface MediaItem {
  id: string;
  title: string;
  description?: string;
  cover?: string;
  type: MediaItemType;
  tracks: MediaTrack[];
  loop?: boolean;
}

export interface PlayerState {
  currentMedia?: MediaItem;
  articleMedia?: MediaItem;
  queue: MediaTrack[];
  currentIndex: number;
  playing: boolean;
  buffering: boolean;
  playbackError: false | "blocked" | "unavailable";
  repeatOne: boolean;
  autoplay: boolean;
  recent: MediaTrack[];
  currentTime: number;
  duration: number;
  volume: number;
  shuffle: boolean;
}

export interface MediaPlayerAPI {
  enterArticle: (media: MediaItem, autoplay: boolean) => () => void;
  setAutoplay: (allowed: boolean) => void;
  toggleRepeat: () => void;
  prepare: (media: MediaItem) => void;
  play: (media: MediaItem, index?: number) => void;
  playAt: (index: number) => void;
  pause: () => void;
  resume: () => void;
  toggle: () => void;
  toggleShuffle: () => void;
  stop: () => void;
  next: () => void;
  previous: () => void;
  seek: (seconds: number) => void;
  setVolume: (volume: number) => void;
}
