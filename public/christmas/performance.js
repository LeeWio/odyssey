function ease(start, end, time) {
  const fraction = Math.max(0, Math.min(1, (time - start) / (end - start)));
  return fraction * fraction * (3 - 2 * fraction);
}

// Integral of smoothstep. Slowing the snow and curtains must not jump their positions.
function rampDistance(start, end, t) {
  if (t <= start) return 0;
  if (t >= end) return t - (start + end) / 2;
  const u = (t - start) / (end - start);
  return (end - start) * u * u * u * (1 - u / 2);
}
function driftDistance(t) {
  return (
    t -
    0.72 * (rampDistance(1, 4, t) - rampDistance(9.3, 12.4, t)) -
    0.96 * (rampDistance(23.5, 29, t) - rampDistance(32.8, 35, t))
  );
}

// Once the comet finishes building the tree, the same particles perform a
// repeating 35-second passage. Sound may be unlocked later on mobile.
export function performanceAt(time, still) {
  const beat = still ? 32 : time < 9.8 ? -1 : (time - 9.8) % 35;
  const flower = ease(4.6, 7, beat) * (1 - ease(8.7, 11, beat));
  const year = ease(12.0, 13.8, beat);
  const heart = ease(17.1, 20.7, beat);
  const arrival = ease(23.05, 24.45, beat);
  const writing = ease(24.45, 29.35, beat);
  const ink = ease(23.65, 24.1, beat) * (1 - ease(33.6, 35, beat));
  return {
    beat,
    flower,
    year,
    heart,
    writing,
    ink,
    arrival,
    penLight: ease(23.05, 23.45, beat) * (1 - ease(29.28, 29.9, beat)),
    drift:
      beat < 0
        ? time
        : 9.8 + Math.floor(Math.max(0, time - 9.8) / 35) * driftDistance(35) + driftDistance(beat),
    yearFade: 1 - ease(16.1, 17.3, beat),
    heartReturn: ease(22.0, 24.2, beat),
    signature: ease(29.27, 30.12, beat) * ink,
    // Pan gently while the tree is the subject. Hold the camera for reading.
    yaw:
      still || beat < 0
        ? 0
        : 0.24 * Math.sin(beat * 0.37) * (1 - ease(10.5, 13, beat)) +
          0.34 * Math.sin(Math.PI * ease(13, 34, beat)) * (1 - ease(22, 25, beat)),
  };
}
