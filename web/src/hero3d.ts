// Dotted, extruded Flygdutchman ship floating on the reflecting pool of the background painting.
// Plain 2D canvas, no WebGL library, so it paints on the first frame with nothing to load.

import { cover, POOL } from "./scene";

type V3 = [number, number, number];

// Same polygons as SHIP_PATH in walletIcons.tsx (32-unit grid).
const POLYS: [number, number][][] = [
  [[3, 20.5], [29, 20.5], [25.5, 26.5], [7.5, 26.5]],
  [[15.3, 3], [16.7, 3], [16.7, 20.5], [15.3, 20.5]],
  [[17.6, 5.5], [24.5, 7], [25.2, 13], [24, 18.5], [17.6, 18.5]],
  [[14.4, 6], [14.4, 18.5], [6, 18.5]],
  [[16.7, 3], [21, 4.3], [16.7, 5.6]],
];

function inside(poly: [number, number][], x: number, y: number) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

function buildLogo(): { pts: V3[]; edge: boolean[] } {
  const pts: V3[] = [];
  const edge: boolean[] = [];
  const depth = 2.2;
  const step = 0.62;
  for (let y = 0; y <= 32; y += step)
    for (let x = 0; x <= 32; x += step)
      if (POLYS.some((p) => inside(p, x, y))) {
        pts.push([x - 16, y - 16, -depth], [x - 16, y - 16, depth]);
        edge.push(false, false);
      }
  // Side walls: dots along every polygon edge at several depths.
  for (const poly of POLYS)
    for (let i = 0; i < poly.length; i++) {
      const [x1, y1] = poly[i];
      const [x2, y2] = poly[(i + 1) % poly.length];
      const len = Math.hypot(x2 - x1, y2 - y1);
      const n = Math.max(2, Math.round(len / 0.45));
      for (let k = 0; k < n; k++) {
        const t = k / n;
        for (let z = -depth; z <= depth + 0.01; z += depth / 2) {
          pts.push([x1 + (x2 - x1) * t - 16, y1 + (y2 - y1) * t - 16, z]);
          edge.push(true);
        }
      }
    }
  return { pts, edge };
}

// Local ship space: hull spans y 4.5..10.5, so the waterline sits a little below the deck.
const WATERLINE = 7.6;
const WAVE_A = 0.45;
const WAVE_W = 1.2;
function wave(x: number, z: number, t: number) {
  return WAVE_A * (Math.sin(0.32 * x + 0.22 * z - WAVE_W * t) * 0.7 + Math.sin(0.5 * z - 0.18 * x - WAVE_W * 1.35 * t) * 0.3);
}

// Ripple rings spreading from the hull: [x, z, ringIndex].
function buildRipples(): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let ring = 0; ring < 5; ring++) {
    const rx = 17 + ring * 4.2;
    const rz = 6 + ring * 2.4;
    const n = Math.round(70 + ring * 22);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      out.push([Math.cos(a) * rx, Math.sin(a) * rz, ring]);
    }
  }
  return out;
}

export function startHero() {
  const canvas = document.getElementById("bnb3d") as HTMLCanvasElement | null;
  const top = document.getElementById("top");
  const root = document.documentElement;
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const { pts, edge } = buildLogo();
  const ripples = buildRipples();
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let w = 0, h = 0, dpr = 1;
  let px = 0, py = 0, tx = 0, ty = 0;
  let fade = 1;
  let running = true;
  let raf = 0;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas!.clientWidth;
    h = canvas!.clientHeight;
    canvas!.width = Math.round(w * dpr);
    canvas!.height = Math.round(h * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function frame(ms: number) {
    const t = ms / 1000;
    px += (tx - px) * 0.05;
    py += (ty - py) * 0.05;
    const c = ctx!;
    c.clearRect(0, 0, w, h);
    if (fade <= 0.01) {
      if (running && !reduce) raf = requestAnimationFrame(frame);
      return;
    }

    const mobile = w < 640;
    const anchor = cover(POOL.u, POOL.v, w, h);
    const cx = anchor.x + px * 8;
    const gy = anchor.y;
    const scale = Math.min(w, h) * (mobile ? 0.0095 : 0.0078);

    // Sway instead of a full spin so the ship never turns edge-on and stays recognisable.
    const ry = -0.35 + (reduce ? 0 : 0.45 * Math.sin(t * 0.4)) + px * 0.35;
    const rx = 0.3 + 0.05 * Math.sin(t * 0.6) + py * 0.2;
    const cosY = Math.cos(ry), sinY = Math.sin(ry), cosX = Math.cos(rx), sinX = Math.sin(rx);
    const camZ = 70;
    const project = (x: number, y: number, z: number) => {
      const x1 = x * cosY + z * sinY;
      const z1 = -x * sinY + z * cosY;
      const y1 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;
      const p = camZ / (camZ + z2);
      return [cx + x1 * scale * p, gy - WATERLINE * scale + y1 * scale * p, z2, p] as const;
    };

    // Soft moonlight under the hull
    const glow = c.createRadialGradient(cx, gy, 0, cx, gy, scale * 26);
    glow.addColorStop(0, "rgba(255,226,170,0.22)");
    glow.addColorStop(1, "rgba(255,226,170,0)");
    c.globalAlpha = 1;
    c.fillStyle = glow;
    c.fillRect(cx - scale * 30, gy - scale * 14, scale * 60, scale * 28);

    // Ripples on the pool (flat, they drift outward and fade)
    const grow = reduce ? 0 : (t * 0.35) % 1;
    for (const [x0, z0, ring] of ripples) {
      const k = 1 + grow * 0.24;
      const x = x0 * k, z = z0 * k;
      const [sx, sy, , p] = project(x, WATERLINE + wave(x, z, t) * 0.4, z);
      c.globalAlpha = (0.42 - ring * 0.07) * (1 - grow * 0.6);
      c.fillStyle = "#f3e3f6";
      const s = 1.3 * p;
      c.fillRect(sx - s / 2, sy, s * 1.6, s * 0.6);
    }

    const bob = reduce ? 0 : wave(0, 0, t) * 0.8;
    const roll = reduce ? 0 : 0.06 * Math.sin(t * WAVE_W * 0.8 + 0.6);
    const cosR = Math.cos(roll), sinR = Math.sin(roll);

    // Reflection first (mirrored across the waterline, rippled), then the ship.
    for (let pass = 0; pass < 2; pass++) {
      const mirror = pass === 0;
      for (let i = 0; i < pts.length; i++) {
        const [x0, y0, z] = pts[i];
        const x = x0 * cosR - y0 * sinR;
        let y = x0 * sinR + y0 * cosR + bob;
        const under = y > WATERLINE;
        if (mirror) {
          if (under) continue;
          y = 2 * WATERLINE - y;
        }
        const [sx0, sy, z2, p] = project(x, y, z);
        const sx = mirror ? sx0 + Math.sin(sy * 0.09 + t * 3) * 1.6 : sx0;
        const lit = Math.max(0.15, Math.min(1, (edge[i] ? 0.8 : 0.55) + (0.5 - z2 / 8) * 0.45));
        if (mirror) {
          c.globalAlpha = lit * 0.2 * Math.max(0, 1 - (y - WATERLINE) / 16);
          c.fillStyle = "#f6d9a6";
        } else if (under) {
          c.globalAlpha = lit * 0.25;
          c.fillStyle = "#c9a3d4";
        } else {
          c.globalAlpha = lit;
          c.fillStyle = edge[i] ? "#ffe2a6" : "#f2c46d";
        }
        const s = (edge[i] ? 1.6 : 1.35) * p * (mobile ? 1 : 1.1);
        c.fillRect(sx - s / 2, sy - s / 2, s, s);
      }
    }
    c.globalAlpha = 1;

    if (running && !reduce) raf = requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener("resize", () => {
    resize();
    if (reduce) frame(0);
  });
  window.addEventListener(
    "pointermove",
    (e) => {
      tx = (e.clientX / window.innerWidth - 0.5) * 2;
      ty = (e.clientY / window.innerHeight - 0.5) * 2;
    },
    { passive: true },
  );

  const setRunning = (on: boolean) => {
    if (on === running) return;
    running = on;
    cancelAnimationFrame(raf);
    if (on && !reduce) raf = requestAnimationFrame(frame);
  };

  // The ship and the scene dim as the page scrolls into the content.
  const onScroll = () => {
    const y = window.scrollY;
    top?.classList.toggle("solid", y > 24);
    const k = Math.min(1, y / (window.innerHeight * 0.7));
    fade = 1 - k;
    canvas!.style.opacity = fade.toFixed(3);
    root.style.setProperty("--dim", k.toFixed(3));
    setRunning(fade > 0.01 && !document.hidden);
    if (reduce) frame(0);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", () => setRunning(fade > 0.01 && !document.hidden));
  onScroll();

  raf = requestAnimationFrame(frame);
}
