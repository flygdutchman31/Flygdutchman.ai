// Dotted, extruded Flygdutchman ship + perspective dot floor on a plain 2D canvas.
// No WebGL or 3D library, so it paints on the first frame with nothing to load.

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

export function startHero() {
  const canvas = document.getElementById("bnb3d") as HTMLCanvasElement | null;
  const hero = document.getElementById("hero");
  const top = document.getElementById("top");
  if (!canvas || !hero) return;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;

  const { pts, edge } = buildLogo();
  const stars = Array.from({ length: 90 }, () => [Math.random(), Math.random() * 0.62, Math.random() * 1.2 + 0.3, Math.random() * 6.28]);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let w = 0, h = 0, dpr = 1;
  let px = 0, py = 0, tx = 0, ty = 0;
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
    c.fillStyle = "#000";
    c.fillRect(0, 0, w, h);

    const cx = w / 2;
    const horizon = h * 0.6;
    const mobile = w < 640;

    // Stars
    for (const [sx, sy, r, ph] of stars) {
      c.globalAlpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.3 + ph));
      c.fillStyle = "#cfd6ff";
      c.fillRect(sx * w, sy * h, r, r);
    }

    // Floor: dot grid on a plane with major grid lines, drifting toward the viewer.
    const f = h * 0.9;
    const K = 3.2;
    const camH = 1.6;
    const cell = 0.5;
    const drift = (t * 0.5) % (cell * 8);
    const proj = (x: number, z: number): [number, number] => [cx + ((x + px * 0.6) * f) / (z * K), horizon + (camH * f) / (z * K)];
    c.lineWidth = 1;
    for (let zi = 0; zi < 64; zi++) {
      const z = 0.9 + zi * cell - (drift % cell);
      const [, sy] = proj(0, z);
      if (sy > h + 4) continue;
      const fade = Math.pow(Math.max(0, 1 - z / 32), 1.3);
      const size = Math.max(0.8, 3.4 / z);
      const xs = 1 + Math.ceil(((w / 2 + 40) * (z * K)) / f / cell);
      for (let xi = -xs; xi <= xs; xi++) {
        const [sx] = proj(xi * cell, z);
        if (sx < -4 || sx > w + 4) continue;
        c.globalAlpha = fade * 0.5;
        c.fillStyle = "#a9a6c4";
        c.fillRect(sx, sy, size, size * 0.55);
      }
      // Moving cross lines every 8 rows
      const row = Math.round((z + drift - 0.9) / cell);
      if (row % 8 === 0) {
        c.globalAlpha = fade * 0.35;
        c.strokeStyle = "#8b86b8";
        c.beginPath();
        c.moveTo(0, sy);
        c.lineTo(w, sy);
        c.stroke();
      }
    }
    // Converging lines every 8 columns, gold toward the centre
    for (let xi = -64; xi <= 64; xi += 8) {
      const [x0, y0] = proj(xi * cell, 0.9);
      const [x1, y1] = proj(xi * cell, 30);
      const grad = c.createLinearGradient(x0, y0, x1, y1);
      const col = xi === 0 ? "240,185,11" : "139,134,184";
      grad.addColorStop(0, `rgba(${col},${xi === 0 ? 0.55 : 0.35})`);
      grad.addColorStop(1, `rgba(${col},0)`);
      c.globalAlpha = 1;
      c.strokeStyle = grad;
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
    }
    // Fade the horizon into black
    const hz = c.createLinearGradient(0, horizon - 10, 0, horizon + h * 0.08);
    hz.addColorStop(0, "rgba(0,0,0,1)");
    hz.addColorStop(1, "rgba(0,0,0,0)");
    c.globalAlpha = 1;
    c.fillStyle = hz;
    c.fillRect(0, horizon - 10, w, h * 0.08 + 10);

    // Glow under the logo
    const gy = h * (mobile ? 0.42 : 0.44);
    const g = c.createRadialGradient(cx, gy, 0, cx, gy, Math.min(w, h) * 0.45);
    g.addColorStop(0, "rgba(240,185,11,0.16)");
    g.addColorStop(1, "rgba(240,185,11,0)");
    c.globalAlpha = 1;
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);

    // Logo
    // Sway instead of a full spin so the ship never turns edge-on and stays recognisable.
    const ry = -0.35 + (reduce ? 0 : 0.5 * Math.sin(t * 0.45)) + px * 0.4;
    const rx = 0.18 * Math.sin(t * 0.6) + py * 0.3;
    const cosY = Math.cos(ry), sinY = Math.sin(ry), cosX = Math.cos(rx), sinX = Math.sin(rx);
    const scale = Math.min(w, h) * (mobile ? 0.0105 : 0.0082);
    const bob = Math.sin(t * 1.1) * 4;
    const camZ = 70;
    for (let i = 0; i < pts.length; i++) {
      const [x, y, z] = pts[i];
      const x1 = x * cosY + z * sinY;
      const z1 = -x * sinY + z * cosY;
      const y1 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;
      const p = camZ / (camZ + z2);
      const sx = cx + x1 * scale * p * 1.0 * (camZ / 70);
      const sy = gy + bob + y1 * scale * p;
      const front = 0.5 - z2 / 8;
      c.globalAlpha = Math.max(0.12, Math.min(1, (edge[i] ? 0.75 : 0.5) + front * 0.5));
      c.fillStyle = edge[i] ? "#FFD34D" : "#F0B90B";
      const s = (edge[i] ? 1.6 : 1.35) * p * (mobile ? 1 : 1.15);
      c.fillRect(sx - s / 2, sy - s / 2, s, s);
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

  // Pause when the hero is off screen or the tab is hidden.
  const setRunning = (on: boolean) => {
    if (on === running) return;
    running = on;
    cancelAnimationFrame(raf);
    if (on && !reduce) raf = requestAnimationFrame(frame);
  };
  let visible = true;
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    setRunning(visible && !document.hidden);
  }).observe(hero);
  document.addEventListener("visibilitychange", () => setRunning(visible && !document.hidden));

  raf = requestAnimationFrame(frame);

  // Header turns solid once the page scrolls past the top.
  const onScroll = () => top?.classList.toggle("solid", window.scrollY > 24);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // "Press space" enters the board, like the hold-to-enter on the reference site but instant.
  window.addEventListener("keydown", (e) => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (e.code !== "Space" || /INPUT|TEXTAREA|BUTTON|SELECT|A/.test(tag) || window.scrollY > window.innerHeight * 0.5) return;
    if (document.body.classList.contains("wm-lock")) return;
    e.preventDefault();
    document.getElementById("board")?.scrollIntoView({ behavior: "smooth" });
  });

  const session = document.getElementById("session");
  const board = import.meta.env.VITE_BOARD_ADDRESS as string | undefined;
  if (session && board) session.textContent = `SESSION ${board.slice(0, 6).toUpperCase()}-${board.slice(-4).toUpperCase()} · BSC 56`;
}
