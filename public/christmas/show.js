import { stillTime } from "./performance.js";
import { createChristmasScene } from "./scene.js";

const canvas = document.querySelector("#sky");
const film = document.querySelector("#film");
const greeting = document.querySelector("#greeting");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let scene;
let usingFilm = false;
let elapsed = 0;
let previous = null;
let frame = 0;

function draw(now) {
  frame = 0;
  if (!scene || usingFilm || document.hidden) return;
  if (previous !== null && !reduced.matches) elapsed += (now - previous) / 1000;
  previous = now;
  const time = reduced.matches ? stillTime : elapsed;
  const signature = scene.draw(time, reduced.matches);
  greeting.style.opacity = String(signature ?? 0);
  if (!reduced.matches) frame = requestAnimationFrame(draw);
}
function schedule() {
  if (!frame && !usingFilm && !document.hidden) frame = requestAnimationFrame(draw);
}
function syncFilm() {
  if (!usingFilm) return;
  if (document.hidden || reduced.matches) {
    film.pause();
    if (reduced.matches && film.readyState >= 1) film.currentTime = stillTime;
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
  } else {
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
