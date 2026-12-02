// Black-hole entrance: rises over the sunset of the background painting, with a dotted
// accretion disk and a lensed halo around the shadow.
// Plain 2D canvas, so it paints on the first frame; the board loads behind it.

import { cover, SUN } from "./scene";
import { sfx } from "./sound";

type P = { r: number; a: number; s: number; size: number; c: number; dy: number };

const TAU = Math.PI * 2;
const TILT = 0.2; // how flat the disk looks from slightly above its plane
const DIVE_MS = 1900;
const COLORS = ["#fff7ec", "#ffe1a3", "#f2c46d", "#c98a2e"];

function disk(n: number, rMin: number, rMax: number, curve: number): P[] {
  return Array.from({ length: n }, () => {
    const r = rMin + Math.pow(Math.random(), curve) * (rMax - rMin);
    const t = (r - rMin) / (rMax - rMin);
    return {
      r,
      a: Math.random() * TAU,
      s: 0.9 / Math.pow(r, 1.5), // Keplerian: inner matter orbits faster
      size: 0.7 + Math.random() * 1.4,
      c: t < 0.18 ? 0 : t < 0.45 ? 1 : t < 0.75 ? 2 : 3,
      dy: (Math.random() - 0.5) * 0.05,
    };
  });
}

export function startIntro(onDone: () => void) {
  const el = document.getElementById("intro");
  const canvas = document.getElementById("bh") as HTMLCanvasElement | null;
  const finish = () => {
    el?.remove();
    document.body.classList.remove("intro-on");
    onDone();
  };
  // Deep links (e.g. #board) and ?skip go straight to the site.
  if (!el || !canvas || location.hash || /[?&]skip\b/.test(location.search)) return finish();
  const ctx = canvas.getContext("2d");
  if (!ctx) return finish();

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch = matchMedia("(hover: none)").matches;
  const hint = document.getElementById("intro-hint");
  const sound = localStorage.getItem("fd.sound") !== "off" ? " · sound on" : "";
  if (hint) hint.textContent = (touch ? "tap anywhere to enter" : "click or press space") + sound;

  let w = 0, h = 0, dpr = 1, mobile = false;
  let ring: P[] = [], halo: P[] = [];
  const stars = Array.from({ length: 220 }, () => [Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 1.3 + 0.3, Math.random() * TAU]);

  // Re-measured every frame: iOS in-app browsers resize the viewport (toolbars) without a
  // reliable resize event, and a stale backing size stretches the drawing.
  function resize() {
    const cw = canvas!.clientWidth, ch = canvas!.clientHeight;
    const d = Math.min(window.devicePixelRatio || 1, 2);
    if (!cw || !ch || (cw === w && ch === h && d === dpr)) return;
    dpr = d;
    w = cw;
    h = ch;
    canvas!.width = Math.round(w * dpr);
    canvas!.height = Math.round(h * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    const m = w < 640;
    if (m !== mobile || ring.length === 0) {
      mobile = m;
      ring = disk(m ? 2200 : 3800, 1.25, m ? 3.4 : 3.9, 1.6);
      halo = disk(m ? 800 : 1300, 1.03, 1.32, 1.2);
    }
  }

  let diveAt = 0;
  let revealed = false;
  let last = performance.now();
  let raf = 0;

  function frame(now: number) {
    resize();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;
    const k = diveAt ? Math.min(1, (now - diveAt) / DIVE_MS) : 0;
    const ease = k * k * (3 - 2 * k);
    const zoom = 1 + 24 * ease * ease * ease;
    const spin = reduce ? 0 : 1 + 9 * ease;
    const c = ctx!;
    // The hole rises where the sun sets in the painting.
    const sun = cover(SUN.u, SUN.v, w, h);
    const cx = sun.x;
    const cy = sun.y;
    const R = Math.min(w, h) * (mobile ? 0.11 : 0.085) * zoom;

    c.globalAlpha = 1;
    c.clearRect(0, 0, w, h);

    // Dust, stretching into warp streaks during the dive
    const half = Math.max(w, h) * 0.6;
    c.strokeStyle = "#ffeccb";
    c.fillStyle = "#ffeccb";
    for (const [sx, sy, sr, ph] of stars) {
      const x = cx + sx * half, y = cy + sy * half;
      c.globalAlpha = (0.12 + 0.2 * (0.5 + 0.5 * Math.sin(t * 1.2 + ph))) * (k > 0.02 ? 1 : 0.6);
      if (k > 0.02) {
        const s1 = 1 + ease * 2.2, s0 = 1 + ease * 1.2;
        c.lineWidth = sr;
        c.beginPath();
        c.moveTo(cx + (x - cx) * s0, cy + (y - cy) * s0);
        c.lineTo(cx + (x - cx) * s1, cy + (y - cy) * s1);
        c.stroke();
      } else c.fillRect(x, y, sr, sr);
    }

    // Warm glow around the hole, like the low sun it replaces
    const g = c.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 5);
    g.addColorStop(0, "rgba(255,214,160,0.34)");
    g.addColorStop(0.35, "rgba(230,170,80,0.12)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.globalAlpha = 1;
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);

    const pull = 1 - 0.35 * ease; // matter spirals inward while we fall
    const grow = 1 + ease * 3;
    const drawDisk = (front: boolean) => {
      for (let b = 0; b < 4; b++) {
        c.fillStyle = COLORS[b];
        for (const p of ring) {
          if (p.c !== b) continue;
          const sin = Math.sin(p.a);
          if (sin > 0 !== front) continue;
          const r = p.r * pull * R;
          const x = cx + Math.cos(p.a) * r;
          const y = cy + (sin * TILT + p.dy) * r;
          if (x < -20 || x > w + 20 || y < -20 || y > h + 20) continue;
          // Doppler beaming: the approaching (left) side is brighter
          c.globalAlpha = Math.min(1, (0.55 + 0.45 * (0.5 - 0.5 * Math.cos(p.a + Math.PI))) * (front ? 1 : 0.85));
          const s = p.size * 1.35 * grow;
          c.fillRect(x - s / 2, y - s / 2, s, s * 0.8);
        }
      }
    };

    drawDisk(false);

    // Lensed image of the far disk: a thin halo hugging the shadow, brightest on top
    for (let b = 0; b < 3; b++) {
      c.fillStyle = COLORS[b];
      for (const p of halo) {
        if (Math.min(p.c, 2) !== b) continue;
        const r = p.r * R;
        const sin = Math.sin(p.a);
        const x = cx + Math.cos(p.a) * r;
        const y = cy + sin * r * 0.96;
        c.globalAlpha = 0.4 + 0.6 * Math.max(0, -sin);
        const s = p.size * 0.9 * grow;
        c.fillRect(x - s / 2, y - s / 2, s, s);
      }
    }

    // Event horizon + photon ring
    c.globalAlpha = 1;
    c.fillStyle = "#000";
    c.beginPath();
    c.arc(cx, cy, R, 0, TAU);
    c.fill();
    c.save();
    c.shadowColor = "rgba(255,214,160,0.95)";
    c.shadowBlur = 14;
    c.strokeStyle = "rgba(255,240,214,0.95)";
    c.lineWidth = Math.max(1.2, 1.4 * grow);
    c.beginPath();
    c.arc(cx, cy, R * 1.015, 0, TAU);
    c.stroke();
    c.restore();

    drawDisk(true);
    c.globalAlpha = 1;

    if (!reduce) for (const p of ring) p.a += p.s * dt * spin;
    if (!reduce) for (const p of halo) p.a += p.s * dt * spin * 1.4;

    // Once the shadow fills the screen, reveal the site underneath.
    if (k >= 0.68 && !revealed) {
      revealed = true;
      onDone();
      el!.classList.add("done");
      setTimeout(cleanup, 700);
    }
    raf = requestAnimationFrame(frame);
  }

  function dive() {
    if (diveAt) return;
    diveAt = performance.now();
    sfx.dive();
    el!.classList.add("go");
    if (reduce) {
      revealed = true;
      onDone();
      el!.classList.add("done");
      setTimeout(cleanup, 700);
    }
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.code === "Space" || e.code === "Enter") {
      e.preventDefault();
      dive();
    }
  };
  const onSkip = (e: Event) => {
    e.stopPropagation();
    sfx.start();
    cancelAnimationFrame(raf);
    cleanupListeners();
    finish();
  };
  function cleanupListeners() {
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("resize", resize);
  }
  function cleanup() {
    cancelAnimationFrame(raf);
    cleanupListeners();
    el!.remove();
    document.body.classList.remove("intro-on");
  }

  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("keydown", onKey);
  el.addEventListener("click", dive);
  document.getElementById("intro-skip")?.addEventListener("click", onSkip);
  raf = requestAnimationFrame(frame);
}
