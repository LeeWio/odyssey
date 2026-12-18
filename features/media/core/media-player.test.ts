import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MediaPlayer } from "./media-player";
import type { MediaItem } from "../types";

function playlist(id: string): MediaItem {
  return {
    id,
    title: id,
    type: "playlist",
    loop: true,
    tracks: [{ id, title: id, src: "/" + id + ".wav", duration: 60 }],
  };
}
const home = playlist("home");
const article = playlist("article-1");

describe("article playback ownership", () => {
  let player: MediaPlayer;
  let detach: (() => void) | undefined;
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    player = new MediaPlayer(vi.fn());
    const audio = document.createElement("audio");
    audio.pause = vi.fn();
    detach = player.attach(audio);
  });
  afterEach(() => {
    detach?.();
    sessionStorage.clear();
    localStorage.clear();
  });
  it("leaves the player empty after visiting an article without an existing queue", () => {
    const leave = player.enterArticle(article, true);
    leave();
    expect(player.getState()).toMatchObject({
      queue: [],
      currentMedia: undefined,
      articleMedia: undefined,
      buffering: false,
      currentIndex: -1,
    });
  });
  it("restores the paused queue and keeps new preferences on exit", () => {
    player.prepare(home);
    player.seek(8);
    const leave = player.enterArticle(article, true);
    player.setVolume(0.25);
    player.setAutoplay(false);
    leave();
    expect(player.getState()).toMatchObject({
      currentMedia: home,
      currentTime: 8,
      playing: false,
      volume: 0.25,
      autoplay: false,
    });
  });
  it("does not interrupt user playback or replace a later selection on exit", () => {
    player.play(home);
    const leave = player.enterArticle(article, true);
    expect(player.getState()).toMatchObject({ currentMedia: home, articleMedia: article });
    player.play(article);
    const selected = playlist("favorites");
    player.play(selected);
    leave();
    expect(player.getState().currentMedia).toBe(selected);
    expect(player.getState().articleMedia).toBeUndefined();
  });
  it("scopes explicitly started article music to the current page", () => {
    player.play(home);
    const leave = player.enterArticle(article, true);
    player.play(article);
    leave();
    expect(player.getState()).toMatchObject({
      currentMedia: home,
      playing: false,
      buffering: false,
    });
  });
});
