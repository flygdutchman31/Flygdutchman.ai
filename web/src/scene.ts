// Shared mapping from points in the background painting to screen pixels.
// The painting is drawn with `background: center / cover`, so the same maths places
// canvas effects (black hole on the sunset, ship on the reflecting pool) on top of it.

export const IMG_W = 1161;
export const IMG_H = 653;

/** Screen position of painting point (u, v) in 0..1, and the cover scale. */
export function cover(u: number, v: number, w: number, h: number) {
  const s = Math.max(w / IMG_W, h / IMG_H);
  const dw = IMG_W * s;
  const dh = IMG_H * s;
  return { x: (w - dw) / 2 + u * dw, y: (h - dh) / 2 + v * dh, s };
}

/** Where things sit in the painting. */
export const SUN = { u: 0.55, v: 0.405 };
export const POOL = { u: 0.5, v: 0.8 };
