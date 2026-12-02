import { createChristmasScene } from "./scene.js";

(() => {
  const byId = (id) => document.getElementById(id);
  const stage = byId("stage"),
    canvas = byId("sky"),
    film = byId("film"),
    music = byId("music");
  const invite = byId("invitation"),
    greeting = byId("greeting"),
    light = byId("light");
  const pause = byId("pause"),
    again = byId("again"),
    sound = byId("sound"),
    compare = byId("compare");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let renderer,
    started = false,
    paused = false,
    reference = false,
    audible = false;
  let elapsed = 0,
    clock = 0,
    previous = 0,
    frame = 0,
    toolsTimer,
    orbit = 0,
    zoom = 1,
    tilt = 0;
  let frozenByPreference = false;
  const announce = (text) => {
    byId("notice").textContent = text;
  };
  function label(button, text, shortcut = "") {
    button.setAttribute("aria-label", text);
    button.title = text + shortcut;
  }
  function showTools() {
    stage.dataset.tools = "";
    clearTimeout(toolsTimer);
    toolsTimer = setTimeout(() => delete stage.dataset.tools, 2400);
  }
  function updateControls() {
    invite.hidden = started || reference;
    canvas.hidden = reference || !renderer;
    film.hidden = !reference;
    greeting.hidden = reference || !started;
    greeting.setAttribute("aria-hidden", String(reference || !started || elapsed < 10.7));
    pause.hidden = !(started || reference);
    again.hidden = pause.hidden;
    const stopped = reference ? film.paused : paused;
    label(pause, stopped ? "继续播放" : "暂停", "（空格）");
    pause.querySelector("path").setAttribute("d", stopped ? "m7 4 13 8-13 8z" : "M8 5v14M16 5v14");
    label(sound, audible ? "关闭原声" : "开启原声");
    sound.setAttribute("aria-pressed", String(audible));
    byId("soundIcon").setAttribute(
      "d",
      audible ? "M16 8q4 4 0 8m3-11q7 7 0 14" : "m16 9 6 6m0-6-6 6"
    );
    label(compare, reference ? "返回实时圣诞树" : "观看原片对照");
    compare.setAttribute("aria-pressed", String(reference));
    film.muted = !audible;
    music.muted = !audible;
  }
  function syncSound() {
    if (!started || reference || !audible || paused || document.hidden) {
      music.pause();
      return;
    }
    if (Number.isFinite(music.duration) && elapsed >= music.duration) {
      music.pause();
      return;
    }
    if (Math.abs(music.currentTime - elapsed) > 0.32) music.currentTime = elapsed;
    music.play().catch(() => {});
  }
  function draw() {
    if (!renderer || reference) return;
    renderer.draw(clock, elapsed, started, orbit, zoom, tilt, frozenByPreference);
    const fraction = Math.max(0, Math.min(1, (elapsed - 10.75) / 0.92));
    greeting.style.opacity = String(fraction * fraction * (3 - 2 * fraction));
    greeting.setAttribute("aria-hidden", String(!started || fraction === 0));
  }
  function tick(now) {
    frame = 0;
    if (reference || document.hidden) return;
    const dt = previous ? Math.max(0, (now - previous) / 1000) : 0;
    previous = now;
    if (!paused && (!motion.matches || (started && !frozenByPreference))) {
      clock += dt;
      if (started) elapsed += dt;
    }
    draw();
    if (!paused && (!motion.matches || (started && !frozenByPreference)))
      frame = requestAnimationFrame(tick);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    previous = 0;
    frame = requestAnimationFrame(tick);
  }
  function start() {
    if (!renderer) {
      started = true;
      enterReference(motion.matches ? 12.5 : 0, !motion.matches);
      return;
    }
    if (reference) {
      film.pause();
      reference = false;
    }
    started = true;
    frozenByPreference = motion.matches;
    paused = frozenByPreference;
    elapsed = frozenByPreference ? 15.9 : 0;
    clock = elapsed;
    orbit = 0;
    zoom = 1;
    tilt = 0;
    music.pause();
    if (music.readyState) music.currentTime = 0;
    updateControls();
    syncSound();
    refresh();
    delete stage.dataset.tools;
    announce(frozenByPreference ? "圣诞树已点亮，已按系统设置暂停动态效果" : "圣诞树正在点亮");
    canvas.focus({ preventScroll: true });
  }
  function playFilm() {
    film
      .play()
      .catch(() => {
        showTools();
        announce("使用播放按钮继续观看原片");
      })
      .finally(updateControls);
  }
  function enterReference(at, play) {
    reference = true;
    music.pause();
    cancelAnimationFrame(frame);
    updateControls();
    const seek = () => {
      if (!reference) return;
      film.currentTime = Math.max(0, Math.min(at, film.duration - 0.05));
      if (play) playFilm();
    };
    if (film.readyState >= 1) seek();
    else {
      film.addEventListener("loadedmetadata", seek, { once: true });
      film.load();
      if (play) playFilm();
    }
    showTools();
  }
  function toggleReference() {
    if (!reference) {
      enterReference(started ? Math.max(0, elapsed - 0.72) : 0, !started || !paused);
      return;
    }
    if (!renderer) {
      film.currentTime = 0;
      playFilm();
      return;
    }
    film.pause();
    reference = false;
    updateControls();
    syncSound();
    refresh();
    showTools();
  }
  function togglePause() {
    if (reference) {
      if (film.paused) {
        if (film.ended) film.currentTime = 0;
        playFilm();
      } else film.pause();
    } else if (started) {
      paused = !paused;
      frozenByPreference = false;
      syncSound();
      refresh();
    }
    updateControls();
    showTools();
  }
  function fallback() {
    renderer = null;
    compare.hidden = true;
    if (started) {
      enterReference(Math.max(0, elapsed - 0.72), !paused);
    } else {
      cancelAnimationFrame(frame);
      updateControls();
    }
    announce("当前浏览器已切换到原片模式");
  }
  light.addEventListener("click", start);
  again.addEventListener("click", () => {
    if (reference) {
      film.currentTime = 0;
      playFilm();
    } else start();
  });
  pause.addEventListener("click", togglePause);
  compare.addEventListener("click", toggleReference);
  sound.addEventListener("click", () => {
    audible = !audible;
    updateControls();
    syncSound();
    showTools();
  });
  film.addEventListener("play", updateControls);
  film.addEventListener("pause", updateControls);
  film.addEventListener("ended", () => {
    updateControls();
    showTools();
  });
  film.addEventListener("error", () => {
    announce("原片无法加载，请使用实时圣诞树");
    showTools();
    if (renderer && reference) {
      reference = false;
      updateControls();
      refresh();
      syncSound();
    }
  });
  stage.addEventListener("pointermove", showTools);
  stage.addEventListener("pointerdown", showTools);
  stage.addEventListener("focusin", (e) => {
    if (e.target.closest(".tools")) showTools();
  });
  let drag = null;
  canvas.addEventListener("pointerdown", (e) => {
    if (!started) return;
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    orbit -= (e.clientX - drag.x) * 0.006;
    tilt = Math.max(
      -0.12,
      Math.min(0.12, tilt + ((e.clientY - drag.y) / canvas.clientHeight) * 0.35)
    );
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (paused) draw();
  });
  canvas.addEventListener("lostpointercapture", () => {
    drag = null;
  });
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (!started) return;
      e.preventDefault();
      zoom = Math.max(0.76, Math.min(1.42, zoom * Math.exp(-e.deltaY * 0.0009)));
      if (paused) draw();
    },
    { passive: false }
  );
  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.code === "Escape" && reference) {
      toggleReference();
      return;
    }
    if (e.target.closest("button")) return;
    if (e.code === "Space") {
      e.preventDefault();
      if (!started && !reference) start();
      else togglePause();
    }
    if (!reference && started && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      orbit += e.key === "ArrowLeft" ? -0.15 : 0.15;
      draw();
    }
  });
  let resumeFilm = false;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      previous = 0;
      resumeFilm = reference && !film.paused;
      if (resumeFilm) film.pause();
      music.pause();
    } else {
      if (reference && resumeFilm) playFilm();
      else if (!reference) {
        syncSound();
        refresh();
      }
      resumeFilm = false;
    }
  });
  motion.addEventListener("change", () => {
    if (motion.matches && started && !reference) {
      elapsed = Math.max(15.9, elapsed);
      paused = true;
      frozenByPreference = true;
      syncSound();
    }
    refresh();
    updateControls();
  });
  window.addEventListener("resize", () => {
    if (!reference) refresh();
  });
  try {
    renderer = createChristmasScene(canvas, fallback, refresh);
    updateControls();
    refresh();
  } catch (error) {
    console.warn("实时绘制不可用。", error);
    fallback();
  }
})();
