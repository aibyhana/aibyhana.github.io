// The garden in the browser: the robot walks along the grass under the shelves, stops under a plant now and then,
// and says a line when you click it. Now and then a butterfly flutters in, rests on a flower and flies off.
// At night, by the clock of the site, the moon is out, the robot is asleep and the butterfly stays away.
// Pointing at a plant tells you what it is.
import { px } from "../lib/pixel.js";

const $ = s => document.querySelector(s);
const STILL = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
const SIZE = 4;
const LINES = [
  "I water whatever was written last.",
  "Nothing here is finished. That is the idea.",
  "The cactus asks for nothing. I respect that.",
  "A shoot is a note with one sentence in it.",
  "Come back when something has grown.",
];

// is it night where she lives? The clock of the site says where that is.
function asleep() {
  let zone = "UTC";
  try { zone = JSON.parse(document.getElementById("site-data").textContent).clock.zone || "UTC"; } catch (e) { /* the clock is optional */ }
  try {
    const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", hour12: false }).format(new Date()));
    return hour >= 23 || hour < 6;
  } catch (e) { return false; }
}

let started = false;
export function start() {
  const floor = $("#gd-floor"), bot = $("#gd-bot"), body = $("#gd-body"), says = $("#gd-says"), line = $("#gd-line");
  if (!floor || !bot || started) return;
  started = true;

  // pointing at a plant, or reaching it with the keyboard, says what it is under the garden
  const rest = line ? line.dataset.rest : "";
  Array.from(document.querySelectorAll(".gd-shelf a")).forEach(a => {
    const tell = () => { if (line) line.textContent = a.dataset.says; }, back = () => { if (line) line.textContent = rest; };
    a.addEventListener("pointerenter", tell); a.addEventListener("pointerleave", back);
    a.addEventListener("focus", tell); a.addEventListener("blur", back);
  });

  const night = asleep();
  if (night) body.innerHTML = px("botOff", SIZE);
  const scene = $("#gd-scene");
  if (night && scene) scene.classList.add("night");
  let x = 24, busy = null, hush = null, turn = 0;
  const limit = () => Math.max(0, floor.clientWidth - bot.offsetWidth);
  const put = v => { x = Math.max(0, Math.min(v, limit())); bot.style.left = x + "px"; };
  put(x);

  function say(text, ms) {
    says.textContent = text;
    // near an edge the words lean inwards, so they stay inside the garden
    says.className = "gd-says on" + (x < 130 ? " from-left" : x > limit() - 130 ? " from-right" : "");
    clearTimeout(hush);
    hush = setTimeout(() => says.classList.remove("on"), ms || 3200);
  }
  function walkTo(to, then) {
    to = Math.max(0, Math.min(to, limit()));
    const ms = Math.abs(to - x) / 34 * 1000;
    bot.classList.toggle("left", to < x); bot.classList.add("walk");
    bot.style.transitionDuration = ms + "ms"; bot.style.left = to + "px"; x = to;
    clearTimeout(busy);
    busy = setTimeout(() => { bot.classList.remove("walk"); if (then) then(); }, ms + 40);
  }
  // it potters: now to a place of its own choosing, now under a plant, which it greets
  function next() {
    if (night || STILL || !bot.isConnected) return;
    const plants = Array.from(document.querySelectorAll(".gd-shelf li"));
    if (plants.length && Math.random() < 0.55) {
      const li = plants[Math.floor(Math.random() * plants.length)], f = floor.getBoundingClientRect(), r = li.getBoundingClientRect();
      walkTo(r.left + r.width / 2 - f.left - bot.offsetWidth / 2, () => {
        li.classList.add("glad"); setTimeout(() => li.classList.remove("glad"), 600);
        busy = setTimeout(next, 2200 + Math.random() * 2500);
      });
    } else walkTo(Math.random() * limit(), () => { busy = setTimeout(next, 1500 + Math.random() * 3000); });
  }

  bot.addEventListener("click", e => {
    e.stopPropagation();
    if (night) { say("Asleep. It is night here.", 2600); return; }
    // it stops where it stands to talk, then goes on
    const here = bot.getBoundingClientRect().left - floor.getBoundingClientRect().left;
    clearTimeout(busy); bot.classList.remove("walk"); bot.style.transitionDuration = "0ms"; put(here);
    say(LINES[turn++ % LINES.length]);
    busy = setTimeout(next, 3600);
  });
  // a click on the floor calls it over
  floor.addEventListener("click", e => {
    if (night || STILL) return;
    walkTo(e.clientX - floor.getBoundingClientRect().left - bot.offsetWidth / 2, () => { busy = setTimeout(next, 2500); });
  });
  window.addEventListener("resize", () => { if (x > limit()) { bot.style.transitionDuration = "0ms"; put(limit()); } });
  if (!night && !STILL) busy = setTimeout(next, 1800);

  // the butterfly: in from the left with a wobble, a rest on a flower (its wings now slow), then off to the right and up.
  // It rests while the tab is hidden, and never comes at night or for anyone who asked for less motion.
  const fly = $("#gd-fly"), WINGS = ["#ff9ad5", "#7ec8ff", "#ffd25e", "#c3a6ff"];
  function flutter() {
    if (!fly || !scene || night || STILL || !fly.isConnected || !fly.animate) return;
    if (document.hidden) { setTimeout(flutter, 4000); return; }
    const flowers = Array.from(document.querySelectorAll('.gd-shelf li[data-kind="bloom"] svg, .gd-shelf li[data-kind="cactus"] svg'));
    const pick = flowers.length ? flowers : Array.from(document.querySelectorAll(".gd-shelf li svg"));
    if (!pick.length) return;
    const s = scene.getBoundingClientRect(), f = pick[Math.floor(Math.random() * pick.length)].getBoundingClientRect();
    const w = fly.offsetWidth, h = fly.offsetHeight;
    const x = f.left - s.left + f.width / 2 - w / 2, y = f.top - s.top - h + 4;
    const sx = -30, sy = Math.max(0, y - 70 - Math.random() * 40);
    const at = (a, b) => "translate(" + Math.round(a) + "px," + Math.round(b) + "px)";
    fly.style.setProperty("--wing", WINGS[Math.floor(Math.random() * WINGS.length)]);
    fly.classList.remove("rest");
    const come = fly.animate([
      { transform: at(sx, sy), opacity: 1 },
      { transform: at(sx + (x - sx) * 0.3, sy - 18), opacity: 1, offset: 0.3 },
      { transform: at(sx + (x - sx) * 0.55, sy + 22), opacity: 1, offset: 0.55 },
      { transform: at(sx + (x - sx) * 0.8, y - 26), opacity: 1, offset: 0.8 },
      { transform: at(x, y), opacity: 1 }
    ], { duration: 4200, easing: "ease-in-out", fill: "forwards" });
    come.onfinish = () => {
      fly.classList.add("rest");
      setTimeout(() => {
        fly.classList.remove("rest");
        const ex = s.width + 40, ey = Math.max(-30, y - 120);
        const go = fly.animate([
          { transform: at(x, y), opacity: 1 },
          { transform: at(x + (ex - x) * 0.4, y - 40), opacity: 1, offset: 0.4 },
          { transform: at(x + (ex - x) * 0.7, ey + 30), opacity: 1, offset: 0.7 },
          { transform: at(ex, ey), opacity: 1 }
        ], { duration: 3600, easing: "ease-in", fill: "forwards" });
        go.onfinish = () => { come.cancel(); go.cancel(); setTimeout(flutter, 7000 + Math.random() * 9000); };
      }, 2200 + Math.random() * 1600);
    };
  }
  if (!night && !STILL) setTimeout(flutter, 2500);
}
