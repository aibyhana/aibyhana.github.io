// The garden in the browser. Pointing at a plant tells you what it is, under the garden.
// Now and then a butterfly flutters in, rests on a flower (which gives a little hop) and flies off.
// At night, by the clock of the site, the moon is out instead of the sun and the butterfly stays away.
const $ = s => document.querySelector(s);
const STILL = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

// is it night where she lives? The clock of the site says where that is.
function isNight() {
  let zone = "UTC";
  try { zone = JSON.parse(document.getElementById("site-data").textContent).clock.zone || "UTC"; } catch (e) { /* the clock is optional */ }
  try {
    const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", hour12: false }).format(new Date()));
    return hour >= 23 || hour < 6;
  } catch (e) { return false; }
}

let started = false;
export function start() {
  const scene = $("#gd-scene"), line = $("#gd-line"), fly = $("#gd-fly");
  if (!scene || started) return;
  started = true;

  // pointing at a plant, or reaching it with the keyboard, says what it is under the garden
  const rest = line ? line.dataset.rest : "";
  Array.from(document.querySelectorAll(".gd-shelf a")).forEach(a => {
    const tell = () => { if (line) line.textContent = a.dataset.says; }, back = () => { if (line) line.textContent = rest; };
    a.addEventListener("pointerenter", tell); a.addEventListener("pointerleave", back);
    a.addEventListener("focus", tell); a.addEventListener("blur", back);
  });

  const night = isNight();
  if (night) scene.classList.add("night");

  // the butterfly: in from the left with a wobble, a rest on a flower (its wings now slow), then off to the right and up.
  // It waits while the tab is hidden, and never comes at night or for anyone who asked for less motion.
  const WINGS = ["#ff9ad5", "#7ec8ff", "#ffd25e", "#c3a6ff"];
  function flutter() {
    if (!fly || night || STILL || !fly.isConnected || !fly.animate) return;
    if (document.hidden) { setTimeout(flutter, 4000); return; }
    const flowers = Array.from(document.querySelectorAll('.gd-shelf li[data-kind="bloom"], .gd-shelf li[data-kind="cactus"]'));
    const pick = flowers.length ? flowers : Array.from(document.querySelectorAll(".gd-shelf li"));
    if (!pick.length) return;
    const li = pick[Math.floor(Math.random() * pick.length)], svg = li.querySelector("svg");
    if (!svg) return;
    const s = scene.getBoundingClientRect(), f = svg.getBoundingClientRect();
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
      li.classList.add("glad"); setTimeout(() => li.classList.remove("glad"), 600);   // the flower is pleased
      setTimeout(() => {
        fly.classList.remove("rest");
        const ex = s.width + 40, ey = Math.max(-30, y - 120);
        const go = fly.animate([
          { transform: at(x, y), opacity: 1 },
          { transform: at(x + (ex - x) * 0.4, y - 40), opacity: 1, offset: 0.4 },
          { transform: at(x + (ex - x) * 0.7, ey + 30), opacity: 1, offset: 0.7 },
          { transform: at(ex, ey), opacity: 1 }
        ], { duration: 3600, easing: "ease-in", fill: "forwards" });
        go.onfinish = () => { come.cancel(); go.cancel(); setTimeout(flutter, 6000 + Math.random() * 8000); };
      }, 2200 + Math.random() * 1600);
    };
  }
  if (!night && !STILL) setTimeout(flutter, 1500);
}
