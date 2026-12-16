// Turns the galaxy at the top of the home page: a new frame of letters ten times a second.
// It holds still for anyone who asked their computer for less motion, and rests while the tab is hidden
// or the galaxy is scrolled out of sight, so it costs nothing when nobody is looking at it.
import { galaxyFrame } from "../lib/galaxy.js";

const pre = document.getElementById("galaxy");
if (pre) {
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let t = 0, seen = true, timer = 0;
  const tick = () => {
    if (document.hidden || !seen) return;
    t += 0.1;
    pre.textContent = galaxyFrame(t);
  };
  const run = () => {
    clearInterval(timer);
    timer = still.matches ? 0 : setInterval(tick, 100);
  };
  if ("IntersectionObserver" in window) new IntersectionObserver(es => { seen = es[0].isIntersecting; }).observe(pre);
  if (still.addEventListener) still.addEventListener("change", run);
  run();
}
