// The picture at the top of the home page: her desk, in pixels. A laptop shows code in the Catppuccin colours of the site,
// with a cursor that blinks; a mug of tea steams; a plant, books and sticky notes; a shelf with a little trophy; a window.
// With the lights on the window shows a sun and a cloud, with the lights off a moon and stars that twinkle.
// It is drawn on a grid of 160 by 56 squares; each square's colour is a class, named in styles/plain.css (.d-...).
// Everything that moves stands still for anyone who asked their computer for less motion.
import { esc, attr } from "./html.js";

export function deskScene() {
  const out = [];
  const px = (x, y, w, h, c) => out.push('<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" class="d-' + c + '"/>');
  const group = (cls, f) => { out.push('<g class="' + cls + '">'); f(); out.push("</g>"); };

  px(0, 0, 160, 56, "wall");

  // the window, with its two skies
  px(8, 5, 42, 30, "wood");
  group("d-day", () => {
    px(10, 7, 38, 26, "skyd");
    group("d-cloud", () => { px(14, 13, 9, 3, "cloud"); px(16, 11, 4, 2, "cloud"); px(20, 12, 3, 1, "cloud"); px(31, 24, 7, 2, "cloud"); px(33, 23, 3, 1, "cloud"); });
    px(39, 9, 5, 5, "sun"); px(41, 7, 1, 1, "sun"); px(41, 15, 1, 1, "sun"); px(37, 11, 1, 1, "sun"); px(45, 11, 1, 1, "sun");
  });
  group("d-night", () => {
    px(10, 7, 38, 26, "skyn");
    px(38, 9, 4, 1, "moon"); px(37, 10, 2, 5, "moon"); px(38, 15, 4, 1, "moon"); px(39, 10, 1, 1, "moon"); px(39, 14, 1, 1, "moon");
    [[14, 10], [22, 9], [30, 12], [17, 18], [26, 22], [43, 20], [13, 27], [35, 28], [21, 29]].forEach((s, i) => px(s[0], s[1], 1, 1, "star d-tw" + (i % 3)));
  });
  px(28, 7, 2, 26, "wood"); px(10, 19, 38, 2, "wood");          // the window's cross
  px(6, 35, 46, 2, "wood"); px(6, 37, 46, 1, "woodk");            // the sill

  // three sticky notes above the laptop
  [[57, 9, "noty"], [66, 11, "notp"], [75, 8, "notb"]].forEach(n => { px(n[0], n[1], 7, 7, n[2]); px(n[0] + 1, n[1] + 2, 5, 1, "notl"); px(n[0] + 1, n[1] + 4, 3, 1, "notl"); });

  // the shelf: books, a trophy and a small plant
  px(110, 20, 46, 2, "wood"); px(110, 22, 46, 1, "woodk");
  px(113, 9, 4, 11, "bk1"); px(117, 11, 3, 9, "bk2"); px(120, 8, 4, 12, "bk3"); px(124, 12, 3, 8, "bk4");
  px(114, 11, 2, 1, "bkl"); px(121, 10, 2, 1, "bkl");
  px(131, 12, 6, 3, "gold"); px(130, 12, 1, 2, "gold"); px(137, 12, 1, 2, "gold"); px(133, 15, 2, 2, "gold"); px(132, 17, 4, 1, "gold"); px(131, 18, 6, 2, "goldk");
  px(145, 16, 6, 4, "pot"); px(144, 15, 8, 1, "rim"); px(147, 11, 1, 4, "leaf"); px(145, 12, 2, 2, "leaf"); px(148, 10, 2, 2, "leaf"); px(149, 13, 2, 1, "leafk");

  // the desk
  px(0, 44, 160, 3, "desk"); px(0, 47, 160, 9, "deskk");

  // a plant in a pot on the desk
  px(24, 38, 9, 6, "pot"); px(23, 37, 11, 1, "rim"); px(25, 42, 7, 2, "potk");
  px(28, 27, 1, 10, "leafk"); px(24, 29, 4, 3, "leaf"); px(29, 26, 4, 3, "leaf"); px(23, 33, 5, 2, "leaf"); px(29, 31, 5, 3, "leaf"); px(26, 24, 3, 2, "leaf"); px(25, 30, 2, 1, "leafk"); px(31, 27, 2, 1, "leafk");

  // two books lying on the desk, and a pencil
  px(37, 41, 17, 3, "bk2"); px(38, 42, 15, 1, "bkl"); px(36, 38, 16, 3, "bk1"); px(37, 39, 14, 1, "bkl");
  px(40, 36, 10, 1, "pencil"); px(50, 36, 1, 1, "pencilt"); px(39, 36, 1, 1, "eraser");

  // the laptop: a screen of code in Catppuccin colours, and a cursor that blinks
  px(62, 20, 42, 23, "bezel"); px(64, 22, 38, 18, "screen");
  const code = [[[66, 4, "mauve"], [71, 6, "blue"], [78, 2, "text"]], [[69, 3, "mauve"], [73, 8, "blue"], [82, 4, "text"]], [[72, 5, "text"], [78, 2, "text"], [81, 4, "peach"]],
    [[72, 3, "mauve"], [76, 4, "text"], [81, 2, "mauve"], [84, 6, "green"]], [[75, 6, "mauve"], [82, 5, "text"]]];
  code.forEach((line, i) => line.forEach(seg => px(seg[0], 24 + i * 3, seg[1], 1, seg[2])));
  px(88, 36, 2, 2, "cursor d-cur");
  px(58, 43, 50, 1, "base"); px(80, 42, 6, 1, "base");

  // a mug of tea, steaming
  px(116, 36, 8, 8, "mug"); px(124, 37, 2, 1, "mug"); px(125, 38, 1, 3, "mug"); px(124, 41, 2, 1, "mug"); px(117, 36, 6, 1, "tea");
  group("d-steam d-s0", () => { px(118, 32, 1, 2, "steam"); px(119, 30, 1, 2, "steam"); px(118, 28, 1, 2, "steam"); });
  group("d-steam d-s1", () => { px(121, 31, 1, 2, "steam"); px(120, 29, 1, 2, "steam"); px(121, 27, 1, 2, "steam"); });

  return '<svg class="h-desk" viewBox="0 0 160 56" shape-rendering="crispEdges" role="img" aria-label="A pixel picture of my desk: a laptop with code on its screen, a mug of tea, a plant, books, sticky notes and a window">' + out.join("") + "</svg>";
}

// a pixel die, for rolling a note at random: a white face, and nine places for pips; scripts/home.js shows a face by data-face
export function pixelDie() {
  const pip = (x, y, cls) => '<rect x="' + x + '" y="' + y + '" width="2" height="2" class="h-pip ' + cls + '"/>';
  return '<svg class="h-die-svg" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true" data-face="5">' +
    '<rect x="1" y="0" width="10" height="12" class="h-die-edge"/><rect x="0" y="1" width="12" height="10" class="h-die-edge"/>' +
    '<rect x="1" y="1" width="10" height="10" class="h-die-face"/>' +
    pip(2, 2, "tl") + pip(8, 2, "tr") + pip(2, 5, "ml") + pip(5, 5, "c") + pip(8, 5, "mr") + pip(2, 8, "bl") + pip(8, 8, "br") + "</svg>";
}

// one picked note, as the "Pick a note" box on the home page shows it: its title, its first lines (of prose, or of code) and its topic
export const pickHtml = n => n ? '<a class="h-pt" href="' + attr(n.h) + '">' + esc(n.t) + "</a>" + (n.l ? '<p class="h-pl">' + esc(n.l) + "</p>" : "") +
  (n.c ? '<pre class="h-pc"><code>' + esc(n.c) + "</code></pre>" : "") + (n.k ? '<small class="h-pk">in ' + esc(n.k) + "</small>" : "") : "";
