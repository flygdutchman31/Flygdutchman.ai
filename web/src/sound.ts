// Synthesised sound effects (Web Audio). Nothing to download, so the site still opens instantly.
// Browsers only allow audio after a user gesture; the intro's "Enter" tap is that gesture.

type A = BaseAudioContext;

const KEY = "fd.sound";

/** Brownish noise: soft and low, closer to wind and water than white noise. */
export function brown(a: A, seconds: number) {
  const b = a.createBuffer(1, Math.floor(a.sampleRate * seconds), a.sampleRate);
  const d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    d[i] = last * 3.5;
  }
  return b;
}

function env(a: A, out: AudioNode, t: number, peak: number, attack: number, decay: number) {
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  g.connect(out);
  return g;
}

function tone(a: A, out: AudioNode, t: number, type: OscillatorType, f0: number, f1: number, glide: number, peak: number, attack: number, decay: number) {
  const o = a.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + glide);
  o.connect(env(a, out, t, peak, attack, decay));
  o.start(t);
  o.stop(t + attack + decay + 0.05);
}

function boom(a: A, out: AudioNode, t: number) {
  tone(a, out, t, "sine", 72, 30, 1.1, 0.75, 0.02, 1.5);
  const n = a.createBufferSource();
  n.buffer = brown(a, 1.2);
  const lp = a.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 220;
  n.connect(lp).connect(env(a, out, t, 0.6, 0.01, 0.9));
  n.start(t);
  n.stop(t + 1.2);
}

/** Gold sparkle: a quick rising arpeggio of bell-like notes. */
export function shimmer(a: A, out: AudioNode, t: number) {
  [1318.5, 1760, 2093, 2637, 3136].forEach((f, i) => tone(a, out, t + i * 0.065, "triangle", f, f, 0, 0.045, 0.005, 1.3));
}

/** Falling through the event horizon: rising wind, a sinking tone, an impact, then a sparkle. */
export function dive(a: A, out: AudioNode, t: number) {
  const n = a.createBufferSource();
  n.buffer = brown(a, 2.3);
  const bp = a.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 0.9;
  bp.frequency.setValueAtTime(160, t);
  bp.frequency.exponentialRampToValueAtTime(2800, t + 1.7);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(1.1, t + 1.55);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.95);
  n.connect(bp).connect(g).connect(out);
  n.start(t);
  n.stop(t + 2.2);
  tone(a, out, t, "sine", 150, 28, 1.9, 0.4, 0.45, 1.5);
  boom(a, out, t + 1.3);
  shimmer(a, out, t + 1.5);
}

export function click(a: A, out: AudioNode, t: number) {
  tone(a, out, t, "sine", 1250, 720, 0.05, 0.06, 0.003, 0.06);
}

export function open(a: A, out: AudioNode, t: number) {
  const n = a.createBufferSource();
  n.buffer = brown(a, 0.35);
  const bp = a.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(500, t);
  bp.frequency.exponentialRampToValueAtTime(2200, t + 0.22);
  n.connect(bp).connect(env(a, out, t, 0.35, 0.06, 0.22));
  n.start(t);
  n.stop(t + 0.35);
}

export function success(a: A, out: AudioNode, t: number) {
  tone(a, out, t, "triangle", 659.25, 659.25, 0, 0.1, 0.005, 0.9);
  tone(a, out, t + 0.12, "triangle", 987.77, 987.77, 0, 0.1, 0.005, 1.1);
  tone(a, out, t + 0.12, "sine", 1975.5, 1975.5, 0, 0.025, 0.005, 1.1);
}

export function error(a: A, out: AudioNode, t: number) {
  tone(a, out, t, "sine", 330, 330, 0, 0.09, 0.01, 0.35);
  tone(a, out, t + 0.15, "sine", 247, 247, 0, 0.09, 0.01, 0.5);
}

/** Soft waves on the pool plus a low drone; returns its bus so callers can fade it. */
export function ambient(a: A, out: AudioNode, t: number) {
  const bus = a.createGain();
  bus.gain.setValueAtTime(0.0001, t);
  bus.gain.exponentialRampToValueAtTime(1, t + 4);
  bus.connect(out);

  const n = a.createBufferSource();
  n.buffer = brown(a, 6);
  n.loop = true;
  const lp = a.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 520;
  lp.Q.value = 0.4;
  const waves = a.createGain();
  waves.gain.value = 0.16;
  n.connect(lp).connect(waves).connect(bus);
  // Swell: slow volume and brightness changes, like waves rolling in.
  const lfo = a.createOscillator();
  lfo.frequency.value = 0.085;
  const depth = a.createGain();
  depth.gain.value = 0.12;
  lfo.connect(depth).connect(waves.gain);
  const lfo2 = a.createOscillator();
  lfo2.frequency.value = 0.05;
  const depth2 = a.createGain();
  depth2.gain.value = 220;
  lfo2.connect(depth2).connect(lp.frequency);

  const droneLp = a.createBiquadFilter();
  droneLp.type = "lowpass";
  droneLp.frequency.value = 320;
  const drone = a.createGain();
  drone.gain.value = 0.05;
  droneLp.connect(drone).connect(bus);
  const oscs = [55, 82.6, 110.3].map((f) => {
    const o = a.createOscillator();
    o.frequency.value = f;
    o.connect(droneLp);
    return o;
  });

  for (const s of [n, lfo, lfo2, ...oscs]) s.start(t);
  return bus;
}

// ---- Live controller -------------------------------------------------------------------

let ac: AudioContext | undefined;
let master: GainNode | undefined;
let scrollGain: GainNode | undefined;
let on = localStorage.getItem(KEY) !== "off";
let ambStarted = false;

function live() {
  if (!ac) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = on ? 0.9 : 0;
    master.connect(ac.destination);
    scrollGain = ac.createGain();
    scrollGain.connect(master);
  }
  if (ac.state === "suspended") void ac.resume();
  return ac;
}

function play(fn: (a: A, out: AudioNode, t: number) => void) {
  const a = live();
  if (a && on) fn(a, master!, a.currentTime + 0.01);
}

function startAmbient(delay: number) {
  const a = live();
  if (!a || ambStarted) return;
  ambStarted = true;
  ambient(a, scrollGain!, a.currentTime + delay);
}

export const sfx = {
  dive() {
    play(dive);
    startAmbient(1.4);
  },
  start: () => startAmbient(0),
  click: () => play(click),
  open: () => play(open),
  success: () => play(success),
  error: () => play(error),
};

export function initSound() {
  const btn = document.getElementById("sound");
  const render = () => {
    btn?.classList.toggle("off", !on);
    btn?.setAttribute("aria-pressed", String(on));
    btn?.setAttribute("aria-label", on ? "Mute sound" : "Turn sound on");
  };
  render();
  btn?.addEventListener("click", (e) => {
    e.stopPropagation();
    on = !on;
    localStorage.setItem(KEY, on ? "on" : "off");
    const a = live();
    if (a && master) master.gain.setTargetAtTime(on ? 0.9 : 0, a.currentTime, 0.08);
    startAmbient(0);
    if (on) play(click);
    render();
  });

  // When the intro was skipped (deep link), the first gesture anywhere starts the ambience.
  const unlock = () => {
    if (document.getElementById("intro")) return;
    startAmbient(0);
    document.removeEventListener("click", unlock);
    document.removeEventListener("keydown", unlock);
  };
  document.addEventListener("click", unlock);
  document.addEventListener("keydown", unlock);

  document.addEventListener("click", (e) => {
    const el = (e.target as Element | null)?.closest?.("button, .btn, .top-nav a");
    if (!el || el.id === "sound" || el.closest("#intro")) return;
    play(click);
  });

  document.addEventListener("visibilitychange", () => {
    if (!ac) return;
    if (document.hidden) void ac.suspend();
    else if (ambStarted) void ac.resume();
  });

  // Ambience sits back as you scroll from the scene into the board.
  window.addEventListener(
    "scroll",
    () => {
      if (!ac || !scrollGain) return;
      const k = Math.min(1, window.scrollY / (window.innerHeight * 0.7));
      scrollGain.gain.setTargetAtTime(1 - 0.55 * k, ac.currentTime, 0.3);
    },
    { passive: true },
  );
}
