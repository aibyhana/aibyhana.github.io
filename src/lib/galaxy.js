// A spiral galaxy drawn in letters, for the top of the home page.
// Two arms wind out from a bright core along logarithmic spirals; the disc is tilted away from us and turned a little,
// so it reads as an ellipse. Each frame turns it a bit further, a few faint stars around it twinkle, and now and then
// a shooting star crosses the sky. The same code draws the first frame when the site is built (so the page shows it
// even without JavaScript) and the moving frames in the browser (scripts/galaxy.js).
export const GW = 72, GH = 23;            // columns and rows of letters
const RAMP = " .:-=+*#%@";               // from empty sky to the brightest core
const CELL = 0.6;                         // a letter cell is 0.6 as wide as it is tall (monospace, line height 1)
const TILT = 0.42, TURN = -0.35;          // how far the disc leans back, and how far it is turned on the page
const SPEED = (2 * Math.PI) / 70;         // one full turn every 70 seconds

// a small seeded random, so every build and every visitor sees the same galaxy
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = r => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());

// the stars: each has a distance from the centre (0 to 1), a starting angle and a brightness
const STARS = (() => {
  const r = rng(1996), rad = [], ang = [], lum = [];
  const add = (d, a, l) => { rad.push(d); ang.push(a); lum.push(l); };
  for (let i = 0; i < 1900; i++) {        // the two arms
    const d = 0.07 + 0.93 * Math.pow(r(), 0.85);
    const a = (i % 2) * Math.PI + Math.log(d / 0.07) / 0.36 + gauss(r) * (0.2 - d * 0.06);
    add(d * (1 + gauss(r) * 0.04), a, 0.45 + 0.5 * r());
  }
  for (let i = 0; i < 420; i++) add(Math.abs(gauss(r)) * 0.1, r() * 2 * Math.PI, 1.1);   // the bright core
  for (let i = 0; i < 260; i++) add(Math.sqrt(r()) * 0.95, r() * 2 * Math.PI, 0.12);      // the faint disc between the arms
  return { rad, ang, lum, n: rad.length };
})();

// a few faint stars in the sky around the galaxy, each twinkling at its own pace
const SKY = (() => {
  const r = rng(1999), out = [];
  for (let i = 0; i < 34; i++) out.push({ x: Math.floor(r() * GW), y: Math.floor(r() * GH), rate: 0.4 + r() * 1.2, phase: r() * 6.3 });
  return out;
})();

export function galaxyFrame(t) {
  const buf = new Float32Array(GW * GH), R = (GW / 2 - 1) * CELL;     // the galaxy's radius, in letter heights
  const turn = t * SPEED, cs = Math.cos(TURN), sn = Math.sin(TURN);
  for (let i = 0; i < STARS.n; i++) {
    const d = STARS.rad[i], a = STARS.ang[i] + turn;
    const x = d * R * Math.cos(a), y = d * R * Math.sin(a) * TILT;     // on the tilted disc
    const X = x * cs - y * sn, Y = x * sn + y * cs;                    // turned on the page
    const col = Math.round((GW - 1) / 2 + X / CELL), row = Math.round((GH - 1) / 2 + Y);
    if (col >= 0 && col < GW && row >= 0 && row < GH) buf[row * GW + col] += STARS.lum[i];
  }
  const out = [];
  for (let row = 0; row < GH; row++) {
    let line = "";
    for (let col = 0; col < GW; col++) {
      const v = buf[row * GW + col];
      line += v > 0 ? RAMP[Math.min(RAMP.length - 1, Math.ceil((1 - Math.exp(-v * 0.4)) * (RAMP.length - 1)))] : " ";
    }
    out.push(line.split(""));
  }
  // the sky: where nothing of the galaxy is drawn, a faint star twinkles between . and + and *
  for (const s of SKY) {
    if (out[s.y][s.x] !== " ") continue;
    const w = Math.sin(t * s.rate + s.phase);
    out[s.y][s.x] = w > 0.93 ? "*" : w > 0.55 ? "+" : ".";
  }
  // a shooting star: every 11 seconds one crosses the top of the sky in a second and a half, each time somewhere else
  const s = t + 6, cycle = Math.floor(s / 11), p = (s % 11) / 1.5;
  if (p < 1) {
    const r = rng(cycle + 7), x0 = 2 + r() * 30, y0 = r() * 3, len = 18 + r() * 14;
    const trail = ["*", "+", "-", "-", ".", "."];
    trail.forEach((ch, k) => {
      const q = p - k * 0.035;
      if (q < 0) return;
      const col = Math.round(x0 + q * len), row = Math.round(y0 + q * len * 0.28);
      if (row >= 0 && row < GH && col >= 0 && col < GW && out[row][col] === " ") out[row][col] = ch;
    });
  }
  return out.map(l => l.join("").replace(/\s+$/, "")).join("\n");
}
