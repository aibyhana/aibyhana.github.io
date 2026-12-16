// The garden: a page where every note, post and project is a plant in a pot on a wooden shelf, and the robot of the site
// looks after them from the grass below. A note starts as a shoot, gets leaves while it grows and flowers when it has
// settled, each flower in its own colour. A post is grass, a project a cactus. A sun shines by day and a moon by night.
// This file only puts the page together. What the robot and the butterfly do is in scripts/garden.js.
import { esc, attr, niceDate } from "./html.js";
import { px, pxc } from "./pixel.js";

// the colours a flower can be: petal, the shade under it, its heart. Each note always gets the same one, from its title.
const PETALS = [["#ff7eb6", "#e0559a", "#ffe066"], ["#ffd23f", "#e0a91a", "#b5651d"], ["#b48cff", "#8f62e8", "#ffe066"],
  ["#5fb3ff", "#3b8fe0", "#ffe066"], ["#ff6b6b", "#e04848", "#ffe066"], ["#ffa24c", "#e5822a", "#7a3e1d"]];
const petal = title => { let h = 0; for (const c of title) h = (h * 31 + c.charCodeAt(0)) >>> 0; const p = PETALS[h % PETALS.length]; return "--petal:" + p[0] + ";--petal2:" + p[1] + ";--heart:" + p[2] + ";"; };

const NOTE = { seed: ["shoot", "A first thought"], growing: ["sprout", "A note, still growing"], settled: ["bloom", "A settled note"] };
const SIZE = 4;          // how many pixels of the screen one square of a drawing takes

// every plant there is, the oldest first, so the garden grows to the right and downwards
export function plantsOf(SITE, B) {
  const list = B.notes.map(n => { const k = NOTE[n.status] || ["sprout", "A note"]; return { draw: k[0], what: k[1], title: n.title, href: n.href, date: n.date }; })
    .concat(SITE.postings.filter(p => p.kind === "blog").map(p => ({ draw: "blades", what: "A blog post", title: p.title, href: p.href, date: p.date || "" })))
    .concat(SITE.postings.filter(p => p.kind === "research").map(p => ({ draw: "cactus", what: "A research project", title: p.title, href: p.href, date: p.date || "" })));
  return list.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.title.localeCompare(b.title)));
}

export function gardenPage(SITE, B) {
  const plants = plantsOf(SITE, B), name = SITE.words.garden || "Garden";
  const newest = plants.filter(p => p.date).slice(-1)[0];
  const count = plants.length === 1 ? "1 plant." : plants.length + " plants.";
  const line = plants.length ? count + (newest ? " The newest was planted on " + niceDate(newest.date) + "." : "") : "Nothing is planted yet.";
  const key = [["shoot", "A first thought"], ["sprout", "A note that is growing"], ["bloom", "A note that has settled"], ["blades", "A blog post"], ["cactus", "A research project"]];
  return {
    path: "/garden/", title: name, section: "garden",
    description: "Every note, post and project on this site, as a plant in a pot.",
    html: '<section id="z-list" class="gd" data-garden><h1 tabindex="-1">' + esc(name) + "</h1>" +
      '<p class="z-lede">Every note, post and project is a plant here. A note starts as a shoot and grows as I come back to it. The robot looks after them.</p>' +
      // the sky: a sun by day, a moon and a few stars by night (scripts/garden.js says which), and a butterfly that visits
      '<div class="gd-scene" id="gd-scene"><div class="gd-sky" aria-hidden="true"><span class="gd-sun">' + pxc("sun", SIZE) + '</span><span class="gd-moon">' + pxc("moon", SIZE) + '</span>' +
      '<i class="gd-star" style="left:14%;top:14px"></i><i class="gd-star" style="left:41%;top:30px"></i><i class="gd-star" style="left:66%;top:10px"></i></div>' +
      '<span class="gd-fly" id="gd-fly" aria-hidden="true">' + pxc("fly", 3) + "</span>" +
      '<ol class="gd-shelf">' +
      plants.map(p => { const says = p.title + ". " + p.what + (p.date ? ", " + niceDate(p.date) : "") + "."; return '<li data-kind="' + p.draw + '"><a href="' + attr(p.href) + '" title="' + attr(says) + '" data-says="' + attr(says) + '">' + pxc(p.draw, SIZE, p.draw === "bloom" || p.draw === "cactus" ? petal(p.title) : "") + '<span class="s-sr">' + esc(says) + "</span></a></li>"; }).join("") +
      '</ol><div class="gd-floor" id="gd-floor"><button type="button" class="gd-bot" id="gd-bot" aria-label="The robot. Click it and it says something."><span class="gd-says" id="gd-says" aria-hidden="true"></span><span id="gd-body">' + px("bot", SIZE) + "</span></button></div></div>" +
      '<p class="gd-line" id="gd-line" data-rest="' + attr(line) + '" aria-live="polite">' + esc(line) + "</p>" +
      '<ul class="gd-key">' + key.map(k => "<li>" + pxc(k[0], 2, k[0] === "bloom" || k[0] === "cactus" ? petal("key") : "") + "<span>" + esc(k[1]) + "</span></li>").join("") + "</ul></section>",
  };
}
