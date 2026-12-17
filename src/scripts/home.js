// The home page in the browser: the "Pick a note" box shows a note at random on every visit, and the pixel die
// rolls for another (its face flickers for half a second first, unless the computer asked for less motion).
import { pickHtml } from "../lib/scene.js";

export function start() {
  const data = document.getElementById("h-notes"), box = document.getElementById("h-picked"), roll = document.getElementById("h-roll");
  if (!data || !box || !roll || roll.dataset.ready) return;
  roll.dataset.ready = "1";
  let notes;
  try { notes = JSON.parse(data.textContent); } catch (e) { return; }
  if (!notes.length) return;
  const die = roll.querySelector("svg");
  const still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let last = -1;
  const pick = () => { let i; do { i = Math.floor(Math.random() * notes.length); } while (notes.length > 1 && i === last); last = i; return notes[i]; };
  const face = () => { if (die) die.setAttribute("data-face", String(1 + Math.floor(Math.random() * 6))); };
  roll.addEventListener("click", () => {
    if (roll.classList.contains("rolling")) return;
    if (still) { face(); box.innerHTML = pickHtml(pick()); return; }
    roll.classList.add("rolling");
    let k = 0;
    const t = setInterval(() => {
      face();
      if (++k >= 7) { clearInterval(t); roll.classList.remove("rolling"); box.innerHTML = pickHtml(pick()); }
    }, 70);
  });
  face();
  box.innerHTML = pickHtml(pick());
}
