// The home page in the browser.
// Both themes: the "Pick a note" box ("From the notes" in Enterprise AI) shows a note at random on every visit, and its button picks
// another (in 90s HTML the pixel die's face flickers for half a second first, unless the computer asked for less motion).
// Enterprise AI also has Figure 1, the notes written each day as blocks of pixels, and a strip of pixels for each topic.
import { pickHtml } from "../lib/scene.js";
import { dither } from "../lib/dither.js";

const still = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function start() {
  pick();
  figure();
  strips();
}

/* ---------- a note at random ---------- */
function pick() {
  const data = document.getElementById("h-notes"), box = document.getElementById("h-picked"), roll = document.getElementById("h-roll");
  if (!data || !box || !roll || roll.dataset.ready) return;
  roll.dataset.ready = "1";
  let notes;
  try { notes = JSON.parse(data.textContent); } catch (e) { return; }
  if (!notes.length) return;
  const die = roll.querySelector("svg");
  let last = -1;
  const next = () => { let i; do { i = Math.floor(Math.random() * notes.length); } while (notes.length > 1 && i === last); last = i; return notes[i]; };
  const face = () => { if (die) die.setAttribute("data-face", String(1 + Math.floor(Math.random() * 6))); };
  roll.addEventListener("click", () => {
    if (roll.classList.contains("rolling")) return;
    if (still() || !die) { face(); box.innerHTML = pickHtml(next()); return; }
    roll.classList.add("rolling");
    let k = 0;
    const t = setInterval(() => {
      face();
      if (++k >= 7) { clearInterval(t); roll.classList.remove("rolling"); box.innerHTML = pickHtml(next()); }
    }, 70);
  });
  face();
  box.innerHTML = pickHtml(next());
}

/* ---------- Figure 1: one column of blocks per day, one block per note in its topic's colour, on a dithered dawn ---------- */
const colour = (name, or) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || or;
function figure() {
  const canvas = document.getElementById("j-fig"), src = document.getElementById("j-fig-data");
  if (!canvas || !src) return;
  let F;
  try { F = JSON.parse(src.textContent); } catch (e) { return; }
  const draw = () => {
    const days = F.days, most = Math.max(1, ...days.map(d => d.length)), cw = days.length > 14 ? 4 : 6, W = Math.max(48, days.length * cw), H = Math.max(48, (most + 3) * 4), off = Math.floor((W - days.length * cw) / 2);
    canvas.width = W; canvas.height = H;
    const x = canvas.getContext("2d"), sky = parseFloat(colour("--fig-sky", "0.22")), T = [1, 2, 3, 4, 5, 6].map(i => colour("--t" + i, "#ff5a1f"));
    x.clearRect(0, 0, W, H);
    x.globalAlpha = sky;
    for (let a = 0; a < W; a++) for (let b = 0; b < H; b++) { x.fillStyle = dither(0.05 + (b / H) * 0.55 + (a / W) * 0.25, a, b); x.fillRect(a, b, 1, 1); }
    x.globalAlpha = 1;
    days.forEach((d, i) => d.forEach((c, j) => { x.fillStyle = T[c % 6]; x.fillRect(off + i * cw + 1, H - 2 - (j + 1) * 4, cw - 2, 3); }));
  };
  draw();
  // the lights change the colours
  new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
}
// each topic on the home page: a strip of dithered pixels, from its own place in the palette
function strips() {
  document.querySelectorAll("canvas[data-strip]").forEach(c => {
    const i = +c.dataset.strip, w = 60, h = 8, start = [0.1, 0.62, 0.42, 0.25, 0.8, 0.0][i % 6];
    c.width = w; c.height = h;
    const g = c.getContext("2d");
    for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) { g.fillStyle = dither(start + 0.3 * (a / w) + 0.1 * (b / h), a, b); g.fillRect(a, b, 1, 1); }
  });
}
