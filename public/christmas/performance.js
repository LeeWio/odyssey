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

// The opening comet plays once. Each encore begins with the original expansion,
// then turns the same branches into a double helix and an orbiting star globe.
const introduction = 9.8;
const transformations = 21;
const cycleLength = transformations + 35;
export const stillTime = introduction + transformations + 32;
export function performanceAt(time, still) {
  const elapsed = Math.max(0, time - introduction);
  const phase = still ? transformations + 32 : time < introduction ? -1 : elapsed % cycleLength;
  const beat = phase - transformations;
  const spread = ease(0.2, 3.2, phase) * (1 - ease(4.4, 7.1, phase));
  const helix = ease(5.8, 8.4, phase) * (1 - ease(11.5, 14.6, phase));
  const globe = ease(12.3, 15.1, phase) * (1 - ease(17.7, 20.9, phase));
  const flower = ease(4.6, 7, beat) * (1 - ease(8.7, 11, beat));
  const year = ease(12.0, 13.8, beat);
  const heart = ease(17.1, 20.7, beat);
  const arrival = ease(23.05, 24.45, beat);
  const writing = ease(24.45, 29.35, beat);
  const ink = ease(23.65, 24.1, beat) * (1 - ease(33.6, 35, beat));
  return {
    beat,
    flower,
    spread,
    helix,
    globe,
    phase,
    year,
    heart,
    writing,
    ink,
    arrival,
    penLight: ease(23.05, 23.45, beat) * (1 - ease(29.28, 29.9, beat)),
    drift:
      phase < 0
        ? time
        : introduction +
          Math.floor(elapsed / cycleLength) * (transformations + driftDistance(35)) +
          Math.min(phase, transformations) +
          driftDistance(Math.max(0, beat)),
    yearFade: 1 - ease(16.1, 17.3, beat),
    heartReturn: ease(22.0, 24.2, beat),
    signature: ease(28.9, 31.2, beat),
    // Pan gently while the tree is the subject. Hold the camera for reading.
    yaw:
      still || phase < 0
        ? 0
        : beat < 0
          ? 0.52 * Math.sin((Math.PI * phase) / transformations)
          : 0.24 * Math.sin(beat * 0.37) * (1 - ease(10.5, 13, beat)) +
            0.34 * Math.sin(Math.PI * ease(13, 34, beat)) * (1 - ease(22, 25, beat)),
  };
}
