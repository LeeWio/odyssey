const TAU = Math.PI * 2;

export function createCountdown(canvas, label) {
  const ctx = canvas.getContext("2d");
  const mask = document.createElement("canvas");
  const brush = mask.getContext("2d", { willReadFrequently: true });
  let value = "";
  let changedAt = 0;
  let points = [];
  let needsLayout = true;
  new ResizeObserver(() => {
    needsLayout = true;
  }).observe(canvas);

  function draw(seconds, time, still) {
    const remaining = Math.max(0, Math.ceil(seconds));
    const minutes = String(Math.floor(remaining / 60)).padStart(2, "0");
    const nextValue = `${minutes}:${String(remaining % 60).padStart(2, "0")}`;
    if (value !== nextValue) label.textContent = `本轮演出剩余 ${nextValue}`;
    if (!ctx || !brush) {
      value = nextValue;
      return;
    }
    if (needsLayout) {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      mask.width = Math.round(width);
      mask.height = Math.round(height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (value !== nextValue || needsLayout) {
      const { width, height } = mask;
      changedAt = !value || needsLayout ? time - 1 : time;
      value = nextValue;
      needsLayout = false;
      brush.clearRect(0, 0, width, height);
      brush.font = `bold ${Math.round(width * 0.25)}px ui-monospace, monospace`;
      brush.textAlign = "right";
      brush.textBaseline = "middle";
      brush.fillText(value, width - 5, height / 2);
      const pixels = brush.getImageData(0, 0, width, height).data;
      points = [];
      for (let y = 0; y < height; y += 2) {
        for (let x = 0; x < width; x += 2) {
          if (pixels[(y * width + x) * 4 + 3] >= 100) points.push({ x, y });
        }
      }
    }

    ctx.clearRect(0, 0, mask.width, mask.height);
    const scatter = still ? 0 : 4 * (1 - Math.min(1, Math.abs(time - changedAt) / 0.24)) ** 3;
    ctx.shadowColor = "#07142a";
    ctx.shadowBlur = 3;
    for (const { x, y } of points) {
      const seed = x * 9.1 + y * 2.3;
      const shimmer = still ? 0.9 : 0.82 + 0.17 * Math.sin(time * 3 + seed);
      ctx.fillStyle = Math.sin(seed) > 0.78 ? "#ffdba6" : "#d2f6ff";
      ctx.globalAlpha = shimmer;
      ctx.beginPath();
      ctx.arc(x + Math.cos(seed) * scatter, y + Math.sin(seed) * scatter, 0.95, 0, TAU);
      ctx.fill();
    }
  }

  return { draw };
}
