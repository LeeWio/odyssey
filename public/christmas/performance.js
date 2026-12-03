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

// Each shape takes over the same particles before the previous shape recedes.
const introduction = 9.8;
const transformations = 21;
const cycleLength = transformations + 35;
const yearImpact = 12;
const heartHold = 19.6;
const heartRelease = 23.4;
export const stillTime = introduction + transformations + 32;
export function remainingPerformanceTime(time) {
  if (time < introduction) return introduction + cycleLength - time;
  return cycleLength - ((time - introduction) % cycleLength);
}

export function performanceAt(time, still) {
  const elapsed = Math.max(0, time - introduction);
  const phase = still ? transformations + 32 : time < introduction ? -1 : elapsed % cycleLength;
  const beat = phase - transformations;
  const spread = ease(0.2, 2.7, phase) * (1 - ease(4.5, 6.5, phase));
  const spiral = ease(2.8, 5.2, phase) * (1 - ease(9.2, 10.4, phase));
  const helix = ease(7.2, 10.1, phase) * (1 - ease(13.7, 16.2, phase));
  const globe = ease(11.2, 15.7, phase) * (1 - ease(6.8, 8.6, beat));
  const flower = ease(3.4, 7, beat) * (1 - ease(8.7, 11.8, beat));
  const sinceImpact = beat - yearImpact;
  const year = ease(0, 1.8, sinceImpact);
  const finale = ease(11.7, 13.5, beat) * (1 - ease(33.6, 35, beat));
  const heart = ease(16.4, heartHold, beat);
  const heartPulseTime = beat - heartHold;
  const pulsePhase = heartPulseTime % 1.18;
  const heartPulse =
    still || heartPulseTime < 0 || heartPulseTime >= 3 * 1.18
      ? 0
      : ease(0.01, 0.12, pulsePhase) * (1 - ease(0.12, 0.33, pulsePhase)) +
        0.57 * ease(0.3, 0.42, pulsePhase) * (1 - ease(0.42, 0.7, pulsePhase));
  const heartPresence = ease(18.6, heartHold, beat) * (1 - ease(heartRelease, 24.55, beat));
  const writing = ease(24.55, 29.35, beat);
  const ink = ease(23.65, 24.1, beat) * (1 - ease(33.6, 35, beat));
  return {
    beat,
    flower,
    spread,
    spiral,
    helix,
    globe,
    phase,
    year,
    sinceImpact,
    heart,
    heartPresence,
    heartPulse,
    finale,
    writing,
    ink,
    drift:
      phase < 0
        ? time
        : introduction +
          Math.floor(elapsed / cycleLength) * (transformations + driftDistance(35)) +
          Math.min(phase, transformations) +
          driftDistance(Math.max(0, beat)),
    heartReturn: ease(heartRelease, 24.55, beat),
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
