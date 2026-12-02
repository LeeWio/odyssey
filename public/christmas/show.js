import { createChristmasScene } from "./scene.js";

const canvas = document.querySelector("#sky");
const film = document.querySelector("#film");
const music = document.querySelector("#music");
const greeting = document.querySelector("#greeting");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const stillTime = 15.9;
let scene;
let usingFilm = false;
let elapsed = 0;
let previous = null;
let frame = 0;

// The visuals never wait for sound. On browsers that require user activation,
// the first ordinary tap or keystroke retries playback without introducing UI.
function playMusic() {
  if (document.hidden || !music.paused) return;
  music.play().catch(() => {});
}
// iOS WebKit grants activation on touchend even when the canvas has no click action.
for (const event of ["touchend", "click", "keydown"]) {
  document.addEventListener(event, playMusic, { passive: true });
}

function draw(now) {
  frame = 0;
  if (!scene || usingFilm || document.hidden) return;
  if (previous !== null && !reduced.matches) elapsed += (now - previous) / 1000;
  previous = now;
  const time = reduced.matches ? stillTime : elapsed;
  scene.draw(time, reduced.matches);
  const f = Math.max(0, Math.min(1, (time - 9.5) / 1.35));
  greeting.style.opacity = String(f * f * (3 - 2 * f));
  if (!reduced.matches) frame = requestAnimationFrame(draw);
}
function schedule() {
  if (!frame && !usingFilm && !document.hidden) frame = requestAnimationFrame(draw);
}
function syncFilm() {
  if (!usingFilm) return;
  if (document.hidden || reduced.matches) {
    film.pause();
    if (reduced.matches && film.readyState >= 1) film.currentTime = 12.5;
  } else film.play().catch(() => {});
}
function fallback() {
  if (usingFilm) return;
  usingFilm = true;
  cancelAnimationFrame(frame);
  canvas.hidden = greeting.hidden = true;
  film.hidden = false;
  film.addEventListener("loadedmetadata", syncFilm, { once: true });
  film.load();
  syncFilm();
}
function resume() {
  previous = null;
  if (document.hidden) {
    cancelAnimationFrame(frame);
    frame = 0;
    music.pause();
  } else {
    playMusic();
    schedule();
  }
  syncFilm();
}
document.addEventListener("visibilitychange", resume);
window.addEventListener("pageshow", resume);
window.addEventListener("resize", schedule);
reduced.addEventListener("change", () => {
  previous = null;
  syncFilm();
  schedule();
});
try {
  scene = createChristmasScene(canvas, fallback, schedule);
  schedule();
} catch {
  fallback();
}
playMusic();
