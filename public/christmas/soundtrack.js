// Request audible playback as soon as the HTML parser reaches the soundtrack,
// independently of module downloads, WebGL setup and the first animation frame.
(() => {
  const audio = document.getElementById("music");
  function start() {
    if (!document.hidden && audio.paused) audio.play().catch(() => {});
  }
  start();
  // Safari grants activation on touchend; a hardware keyboard or mouse works too.
  for (const event of ["touchend", "pointerup", "click", "keydown", "WeixinJSBridgeReady"]) {
    document.addEventListener(event, start, { passive: true });
  }
  audio.addEventListener("canplay", start, { once: true });
  document.addEventListener("visibilitychange", () => (document.hidden ? audio.pause() : start()));
  window.addEventListener("pageshow", start);
})();
