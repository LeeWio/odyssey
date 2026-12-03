import { remainingPerformanceTime, stillTime } from "./performance.js";
import { createChristmasScene } from "./scene.js";
import { createCountdown } from "./countdown.js";

const canvas = document.querySelector("#sky");
const film = document.querySelector("#film");
const [portraitSource, landscapeSource] = film.querySelectorAll("source");
const portraitFilm = matchMedia(portraitSource.media);
const greeting = document.querySelector("#greeting");
const countdown = createCountdown(
  document.querySelector("#countdown"),
  document.querySelector("#countdown-label")
);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let scene;
let usingFilm = false;
let elapsed = 0;
let previous = null;
let frame = 0;
let filmTime = 0;
let orbit = 0;
let drag = null;

canvas.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.button !== 0 || drag || usingFilm) return;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, orbit, horizontal: null };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener("pointermove", (event) => {
  if (event.pointerId !== drag?.id) return;
  const distance = event.clientX - drag.x;
  if (drag.horizontal === null) {
    const vertical = Math.abs(event.clientY - drag.y);
    if (Math.max(Math.abs(distance), vertical) < 8) return;
    drag.horizontal = Math.abs(distance) > vertical;
  }
  if (!drag.horizontal) return;
  const radians = distance * (2.7 / Math.min(canvas.clientWidth, 740));
  orbit = Math.max(-1.16, Math.min(1.16, drag.orbit + radians));
  schedule();
});
canvas.addEventListener("lostpointercapture", (event) => {
  if (event.pointerId === drag?.id) drag = null;
});

function draw(now) {
  frame = 0;
  if (!scene || usingFilm || document.hidden) return;
  if (previous !== null && !reduced.matches) elapsed += (now - previous) / 1000;
  previous = now;
  const time = reduced.matches ? stillTime : elapsed;
  const signature = scene.draw(time, reduced.matches, orbit);
  countdown.draw(reduced.matches ? 0 : remainingPerformanceTime(time), time, reduced.matches);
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
function selectFilm() {
  if (!usingFilm) return;
  const source = portraitFilm.matches ? portraitSource : landscapeSource;
  if (film.src === source.src) return;
  if (film.readyState >= HTMLMediaElement.HAVE_METADATA) filmTime = film.currentTime;
  film.src = source.src;
}
film.addEventListener("loadedmetadata", () => {
  film.currentTime = reduced.matches ? stillTime : Math.min(filmTime, film.duration);
  syncFilm();
  drawFilmCountdown();
});
function drawFilmCountdown() {
  if (usingFilm && Number.isFinite(film.duration)) {
    countdown.draw(
      reduced.matches ? 0 : film.duration - film.currentTime,
      film.currentTime,
      reduced.matches
    );
  }
}
film.addEventListener("timeupdate", drawFilmCountdown);
portraitFilm.addEventListener("change", selectFilm);

function fallback() {
  if (usingFilm) return;
  usingFilm = true;
  cancelAnimationFrame(frame);
  canvas.hidden = greeting.hidden = true;
  film.hidden = false;
  film.preload = "metadata";
  selectFilm();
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
new ResizeObserver(() => {
  schedule();
  drawFilmCountdown();
}).observe(canvas.parentElement);
reduced.addEventListener("change", () => {
  previous = null;
  syncFilm();
  drawFilmCountdown();
  schedule();
});
try {
  scene = createChristmasScene(canvas, fallback, schedule);
  schedule();
} catch {
  fallback();
}
