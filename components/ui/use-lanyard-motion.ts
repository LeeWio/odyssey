// Lanyard Team physics adapted from El Mehdi Sekrare (MIT).
import * as React from "react";
import { useReducedMotionPreference } from "@/hooks/use-reduced-motion-preference";
import type { LanyardMember } from "./lanyard-team";

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function hashString(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// ---------- physics constants ----------
const GRAVITY = 2600; // px/s², tuned for a ~1.4 s swing on a 150 px strap
const SWING_DAMP = 0.85;
const HINGE_K = 95;
const HINGE_DAMP = 7;
const STRETCH_K = 260;
const STRETCH_DAMP = 16;
const FLIP_K = 170;
const FLIP_DAMP = 2 * Math.sqrt(FLIP_K) * 0.72;
const DROP_K = 110;
const DROP_DAMP = 2 * Math.sqrt(DROP_K) * 0.5;
const MAX_ANGLE = 1.25;
export const RAIL_Y = 18;

type Sim = {
  th: number[];
  om: number[];
  acc: number[];
  ph: number[];
  pv: number[];
  s: number[];
  sv: number[];
  f: number[];
  fv: number[];
  ft: number[];
  dy: number[];
  dv: number[];
  delay: number[];
  drag: number;
  t0: number;
  raf: number;
  last: number;
  visible: boolean;
  entered: boolean;
};

const emptySim = (): Sim => ({
  th: [],
  om: [],
  acc: [],
  ph: [],
  pv: [],
  s: [],
  sv: [],
  f: [],
  fv: [],
  ft: [],
  dy: [],
  dv: [],
  delay: [],
  drag: -1,
  t0: 0,
  raf: 0,
  last: 0,
  visible: false,
  entered: false,
});

export function useLanyardMotion(members: LanyardMember[], breeze: boolean, entrance: boolean) {
  const count = members.length;
  const stageRef = React.useRef<HTMLDivElement>(null);
  const colEls = React.useRef<Array<HTMLDivElement | null>>([]);
  const groupEls = React.useRef<Array<HTMLDivElement | null>>([]);
  const strapEls = React.useRef<Array<HTMLDivElement | null>>([]);
  const cardEls = React.useRef<Array<HTMLDivElement | null>>([]);
  const innerEls = React.useRef<Array<HTMLDivElement | null>>([]);
  const sheenEls = React.useRef<Array<HTMLDivElement | null>>([]);
  const sim = React.useRef<Sim>(emptySim());
  const pointer = React.useRef({ id: -1, index: -1, x: 0, y: 0, grab: 1, moved: false, lastT: 0 });

  const [layout, setLayout] = React.useState({
    colW: 228,
    cardW: 194,
    scroll: true,
    ready: false,
  });
  const [flipped, setFlipped] = React.useState<boolean[]>(() => members.map(() => false));
  const reduced = useReducedMotionPreference();
  const cardH = Math.round(layout.cardW * 1.5);
  const strapW = clamp(Math.round(layout.cardW * 0.085), 10, 16);
  const lengths = React.useMemo(
    () =>
      members.map((m, i) => {
        const h = hashString((m.id ?? m.name) + i);
        return Math.round(layout.cardW * (0.42 + (h % 4) * 0.09));
      }),
    [members, layout.cardW]
  );
  const maxLen = lengths.length ? Math.max(...lengths) : 0;
  const stageH = RAIL_Y + maxLen + cardH + 48;

  // keep latest values for the animation loop
  const live = React.useRef({ lengths, cardH, reduced, breeze, count });
  React.useLayoutEffect(() => {
    live.current = { lengths, cardH, reduced, breeze, count };
  }, [lengths, cardH, reduced, breeze, count]);

  // measure
  React.useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = (width: number) => {
      // Leave room for HeroUI's native padding, chip rows, and touch targets.
      const minCol = 228;
      const scroll = count * minCol > width;
      const colW = scroll ? minCol : width / Math.max(1, count);
      const cardW = Math.round(clamp(colW * 0.85, 194, 212));
      setLayout((p) =>
        p.ready && Math.abs(p.colW - colW) < 0.5 && p.cardW === cardW && p.scroll === scroll
          ? p
          : { colW, cardW, scroll, ready: true }
      );
    };
    measure(el.clientWidth);
    const ro = new ResizeObserver((e) => e[0] && measure(e[0].contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [count]);

  // ---- render one badge from the sim ----
  const paint = React.useCallback((i: number) => {
    const S = sim.current;
    const L = live.current.lengths[i] ?? 0;
    const g = groupEls.current[i];
    const st = strapEls.current[i];
    const c = cardEls.current[i];
    const inner = innerEls.current[i];
    const sheen = sheenEls.current[i];
    const th = S.th[i] ?? 0,
      ph = S.ph[i] ?? 0,
      s = S.s[i] ?? 1,
      f = S.f[i] ?? 0,
      dy = S.dy[i] ?? 0,
      om = S.om[i] ?? 0;
    // CSS rotate() is clockwise; the physics angle is positive when the badge swings right
    if (g) g.style.transform = `translate3d(0,${dy.toFixed(2)}px,0) rotate(${(-th).toFixed(4)}rad)`;
    if (st) st.style.transform = `scaleY(${s.toFixed(4)})`;
    if (c)
      c.style.transform = `translate3d(-50%,${((s - 1) * L).toFixed(2)}px,0) rotate(${(-ph).toFixed(4)}rad)`;
    if (inner)
      inner.style.transform = `perspective(900px) rotateY(${(f * 180 + clamp(-om * 7, -22, 22)).toFixed(2)}deg)`;
    if (sheen) sheen.style.transform = `translate3d(${(-(th + ph) * 140).toFixed(1)}%,0,0)`;
  }, []);

  const step = React.useCallback(
    function step(now: number) {
      const S = sim.current;
      const { lengths: Ls, reduced: red, breeze: br, count: n } = live.current;
      const dt = S.last ? Math.min(1 / 30, (now - S.last) / 1000) : 1 / 60;
      S.last = now;
      const sub = 2;
      const h = dt / sub;
      const t = now / 1000;
      let busy = false;

      for (let k = 0; k < sub; k++) {
        for (let i = 0; i < n; i++) {
          const L = Math.max(40, Ls[i] ?? 120);
          // swing (pendulum around the hook)
          if (i !== S.drag) {
            const wind = br
              ? 0.55 * Math.sin(t * 0.9 + i * 1.31) + 0.35 * Math.sin(t * 0.37 + i * 2.07)
              : 0;
            const a = -(GRAVITY / L) * Math.sin(S.th[i]) - SWING_DAMP * S.om[i] + wind;
            S.acc[i] = a;
            S.om[i] += a * h;
            S.th[i] = clamp(S.th[i] + S.om[i] * h, -MAX_ANGLE, MAX_ANGLE);
          }
          // card hinge at the clip lags behind the strap
          const pa = -HINGE_K * S.ph[i] - HINGE_DAMP * S.pv[i] - S.acc[i] * 0.5;
          S.pv[i] += pa * h;
          S.ph[i] = clamp(S.ph[i] + S.pv[i] * h, -0.7, 0.7);
          // strap stretch springs back
          if (i !== S.drag) {
            const sa = -STRETCH_K * (S.s[i] - 1) - STRETCH_DAMP * S.sv[i];
            S.sv[i] += sa * h;
            S.s[i] += S.sv[i] * h;
          }
          // flip
          const fa = -FLIP_K * (S.f[i] - S.ft[i]) - FLIP_DAMP * S.fv[i];
          S.fv[i] += fa * h;
          S.f[i] += S.fv[i] * h;
          // entrance drop
          if (now - S.t0 > S.delay[i]) {
            const da = -DROP_K * S.dy[i] - DROP_DAMP * S.dv[i];
            S.dv[i] += da * h;
            S.dy[i] += S.dv[i] * h;
          }
        }
      }

      for (let i = 0; i < n; i++) {
        paint(i);
        if (
          Math.abs(S.om[i]) > 0.01 ||
          Math.abs(S.th[i]) > 0.002 ||
          Math.abs(S.pv[i]) > 0.01 ||
          Math.abs(S.s[i] - 1) > 0.001 ||
          Math.abs(S.f[i] - S.ft[i]) > 0.002 ||
          Math.abs(S.fv[i]) > 0.01 ||
          Math.abs(S.dy[i]) > 0.3 ||
          Math.abs(S.dv[i]) > 0.3
        )
          busy = true;
      }
      if (S.drag >= 0) busy = true;
      if (br && S.visible) busy = true;

      if (busy && !red && S.visible) S.raf = requestAnimationFrame(step);
      else S.raf = 0;
    },
    [paint]
  );

  const kick = React.useCallback(() => {
    const S = sim.current;
    if (live.current.reduced || S.raf || !S.visible) return;
    S.last = 0;
    S.raf = requestAnimationFrame(step);
  }, [step]);

  // (re)size sim arrays when members change
  React.useEffect(() => {
    const S = sim.current;
    for (let i = 0; i < count; i++) {
      S.th[i] ??= 0;
      S.om[i] ??= 0;
      S.acc[i] ??= 0;
      S.ph[i] ??= 0;
      S.pv[i] ??= 0;
      S.s[i] ??= 1;
      S.sv[i] ??= 0;
      S.f[i] ??= 0;
      S.fv[i] ??= 0;
      S.ft[i] ??= 0;
      S.dy[i] ??= 0;
      S.dv[i] ??= 0;
      S.delay[i] ??= 0;
    }
    for (const k of [
      "th",
      "om",
      "acc",
      "ph",
      "pv",
      "s",
      "sv",
      "f",
      "fv",
      "ft",
      "dy",
      "dv",
      "delay",
    ] as const)
      S[k].length = count;
    for (let i = 0; i < count; i++) paint(i);
  }, [count, paint]);

  // visibility + entrance
  React.useEffect(() => {
    const el = stageRef.current;
    if (!el || !layout.ready) return;
    const S = sim.current;
    const io = new IntersectionObserver(
      ([e]) => {
        S.visible = !!e?.isIntersecting;
        if (!S.visible) {
          cancelAnimationFrame(S.raf);
          S.raf = 0;
          return;
        }
        if (!S.entered) {
          S.entered = true;
          el.style.opacity = "1";
          if (entrance && !live.current.reduced) {
            S.t0 = performance.now();
            for (let i = 0; i < count; i++) {
              S.dy[i] = -(RAIL_Y + (live.current.lengths[i] ?? 0) + live.current.cardH + 80);
              S.dv[i] = 0;
              S.delay[i] = 90 * i + (hashString(String(i)) % 60);
              S.om[i] = (i % 2 ? 1 : -1) * (0.6 + (i % 3) * 0.25);
              paint(i);
            }
          }
        }
        kick();
      },
      { threshold: 0.15 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(S.raf);
      S.raf = 0;
    };
  }, [layout.ready, count, entrance, kick, paint]);

  // repaint on layout / reduced changes
  React.useEffect(() => {
    const S = sim.current;
    if (reduced) {
      cancelAnimationFrame(S.raf);
      S.raf = 0;
      S.drag = -1;
      for (let i = 0; i < count; i++) {
        S.th[i] = 0;
        S.om[i] = 0;
        S.acc[i] = 0;
        S.ph[i] = 0;
        S.pv[i] = 0;
        S.s[i] = 1;
        S.sv[i] = 0;
        S.f[i] = S.ft[i];
        S.fv[i] = 0;
        S.dy[i] = 0;
        S.dv[i] = 0;
      }
    }
    for (let i = 0; i < count; i++) paint(i);
    kick();
  }, [layout, reduced, breeze, count, paint, kick]);

  const toggleFlip = (i: number) => {
    const S = sim.current;
    S.ft[i] = S.ft[i] ? 0 : 1;
    setFlipped(S.ft.map(Boolean));
    if (live.current.reduced) {
      S.f[i] = S.ft[i];
      paint(i);
    } else {
      S.om[i] += (i % 2 ? -1 : 1) * 1.4;
      kick();
    }
  };
  const nudge = React.useCallback(
    (i: number, dir: number) => {
      if (live.current.reduced) return;
      sim.current.om[i] += dir * 2.2;
      kick();
    },
    [kick]
  );

  // ---- pointer: drag, fling, brush ----
  const anchorOf = (i: number) => {
    const col = colEls.current[i];
    if (!col) return null;
    const r = col.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + RAIL_Y };
  };

  const onCardPointerDown = (i: number) => (e: React.PointerEvent<HTMLDivElement>) => {
    if (
      pointer.current.id !== -1 ||
      e.button !== 0 ||
      (e.target as HTMLElement).closest('a,button,[role="listbox"],[data-seek]')
    )
      return;
    const a = anchorOf(i);
    if (!a) return;
    const p = pointer.current;
    p.id = e.pointerId;
    p.index = i;
    p.x = e.clientX;
    p.y = e.clientY;
    p.lastT = performance.now();
    p.moved = false;
    p.grab = Math.max(40, Math.hypot(e.clientX - a.x, e.clientY - a.y));
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onCardPointerMove = (i: number) => (e: React.PointerEvent<HTMLDivElement>) => {
    const p = pointer.current;
    if (p.id !== e.pointerId || p.index !== i) return;
    const S = sim.current;
    if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 5) {
      p.moved = true;
      if (!live.current.reduced) S.drag = i;
    }
    if (!p.moved || live.current.reduced) return;
    const a = anchorOf(i);
    if (!a) return;
    const now = performance.now();
    const dt = Math.max(8, now - p.lastT) / 1000;
    const dx = e.clientX - a.x;
    const dy = Math.max(8, e.clientY - a.y);
    const th = clamp(Math.atan2(dx, dy), -MAX_ANGLE, MAX_ANGLE);
    const prev = S.th[i];
    S.th[i] = th;
    S.om[i] = S.om[i] * 0.4 + ((th - prev) / dt) * 0.6;
    S.s[i] = clamp(Math.hypot(dx, dy) / p.grab, 0.9, 1.22);
    S.sv[i] = 0;
    p.lastT = now;
    kick();
  };

  const onCardPointerUp = (i: number) => (e: React.PointerEvent<HTMLDivElement>) => {
    const p = pointer.current;
    if (p.id !== e.pointerId) return;
    const S = sim.current;
    p.id = -1;
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId);
    if (S.drag === i) {
      S.drag = -1;
      S.om[i] = clamp(S.om[i], -9, 9);
      kick();
    } else if (!p.moved && e.type === "pointerup") {
      toggleFlip(i);
    }
  };

  // brushing past a badge with the mouse pushes it
  const brush = React.useRef({ x: 0, t: 0 });
  const onStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || pointer.current.id >= 0 || live.current.reduced) return;
    if ((e.target as Element).closest('button,[role="listbox"],[data-seek]')) return;
    const now = performance.now();
    const b = brush.current;
    const vx = b.t ? (e.clientX - b.x) / Math.max(8, now - b.t) : 0; // px/ms
    b.x = e.clientX;
    b.t = now;
    if (Math.abs(vx) < 0.05) return;
    for (let i = 0; i < count; i++) {
      const c = cardEls.current[i];
      if (!c) continue;
      const r = c.getBoundingClientRect();
      if (
        e.clientX >= r.left &&
        e.clientX <= r.right &&
        e.clientY >= r.top &&
        e.clientY <= r.bottom
      ) {
        const L = live.current.lengths[i] ?? 120;
        sim.current.om[i] = clamp(sim.current.om[i] + vx * 0.9 * (150 / L), -6, 6);
        kick();
      }
    }
  };

  return {
    layout,
    cardH,
    strapW,
    lengths,
    stageH,
    flipped,
    reduced,
    stageRef,
    colEls,
    groupEls,
    strapEls,
    cardEls,
    innerEls,
    sheenEls,
    onStagePointerMove,
    onCardPointerDown,
    onCardPointerMove,
    onCardPointerUp,
    toggleFlip,
    nudge,
  };
}
