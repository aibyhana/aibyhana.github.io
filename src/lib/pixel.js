// Small pixel pictures: the robot of the footer and its plants. Each # is one square.
export const PX = {
  dot: ["#"],
  star: [".#.", "###", ".#."], star_b: ["...", ".#.", "..."],
  bigstar: ["..#..", "..#..", "#####", "..#..", "..#.."], bigstar_b: [".....", "..#..", ".###.", "..#..", "....."],
  research: ["..###....", ".#...#...", "#.....#..", "#.....#..", "#.....#..", ".#...#...", "..###.#..", ".......##", "........#"],
  books: [".###.###.", "#...#...#", "#...#...#", "#...#...#", "#...#...#", "#...#...#", "####.####", "....#...."],
  programs: [".#.......", ".######..", ".#######.", ".######..", ".#.......", ".#.......", ".#.......", ".#.......", "###......"],
  blog: [".......#.", "......###", ".....###.", "....###..", "...###...", "..###....", ".###.....", "##.......", "#........"],
  postings: [".........", "##.######", "##.######", ".........", "##.######", "##.######", ".........", "##.######", "##.######"],
  cv: [".#####...", ".#....#..", ".#.....#.", ".#.###.#.", ".#.....#.", ".#.###.#.", ".#.....#.", ".#.###.#.", ".#######."],
  now: ["..#####..", ".#..#..#.", "#...#...#", "#...#...#", "#...###.#", "#.......#", "#.......#", ".#.....#.", "..#####.."],
  hello: [".#######.", "#.......#", "#.#.#.#.#", "#.......#", "#.......#", ".#######.", "..##.....", "..#......"],
  cactus: ["....#....", "...###...", "...###...", ".#.###...", ".#.###.#.", ".#####.#.", "...#####.", "...###...", "...###...", ".#######.", "..#####..", "..#####.."],
  sprout: ["###...###", "####.####", ".###.###.", "..#####..", "....#....", "....#....", "....#....", ".#######.", "..#####..", "..#####.."],
  blades: ["....#....", "....#..#.", ".#..#..#.", ".#..#..#.", ".#..#.##.", ".##.#.#..", "..#.#.#..", "..#.#.#..", "..#.#.#..", ".#######.", "..#####..", "..#####.."],
  shoot: ["....#....", "..#.#....", "...##.#..", "....##...", "....#....", ".#######.", "..#####..", "..#####.."],
  bloom: ["...###...", "..#####..", ".###.###.", "..#####..", "...###...", "....#....", ".##.#.##.", "..#####..", "....#....", "....#....", ".#######.", "..#####..", "..#####.."],
  bot: ["....#....", "....#....", ".#######.", ".##.#.##.", ".#######.", "...###...", "#.#####.#", "#.#####.#", "..#####..", "..#...#..", ".##...##."],
  bot_b: ["....#....", "....#....", ".#######.", ".##.#.##.", ".#######.", "...###...", "#.#####.#", "#.#####.#", "..#####..", "..#...#..", "..##..##."],
  botOff: ["...#.....", "....#....", ".#######.", ".#######.", ".#######.", "...###...", "#.#####.#", "#.#####.#", "..#####..", "..#...#..", ".##...##."]
};
// a second frame for the ones that move: leaves sway, the robot walks
PX.sprout_b = PX.sprout.map((r, i) => i === 0 ? ".###...##" : r);
PX.bloom_b = PX.bloom.map((r, i) => i === 6 ? "##..#..##" : r);
PX.blades_b = PX.blades.map((r, i) => i === 0 ? ".....#..." : i === 1 ? ".....#..#" : r);
const TEMPO = { sprout: 2.3, blades: 2.9, bloom: 3.7, bot: 0.34, star: 4.4, bigstar: 5.8 };
export function pathOf(rows) {
  const w = rows[0].length;
  let d = "";
  rows.forEach((r, y) => {
    let x = 0;
    while (x < w) {
      if (r[x] !== "#") { x++; continue; }
      const x0 = x; while (x < w && r[x] === "#") x++;
      d += "M" + x0 + " " + y + "h" + (x - x0) + "v1h-" + (x - x0) + "z";
    }
  });
  return d;
}
export function px(name, size) {
  const rows = PX[name], w = rows[0].length, h = rows.length, two = PX[name + "_b"];
  const moving = two ? ' style="--t:' + (TEMPO[name] || 1.6) + "s;--d:-" + (Math.random() * 3).toFixed(2) + 's"' : "";
  return '<svg class="px' + (two ? " ani" : "") + '" viewBox="0 0 ' + w + " " + h + '" width="' + w * size + '" height="' + h * size + '" aria-hidden="true"' + moving + ">" +
    (two ? '<path class="f1" d="' + pathOf(rows) + '"/><path class="f2" d="' + pathOf(two) + '"/>' : '<path d="' + pathOf(rows) + '"/>') + "</svg>";
}

// Coloured pictures for the garden. Each letter is one square of a colour, named in pages/garden.css (.p-G, .p-P and so on):
// G leaf, g dark leaf, S stem, r pot rim, P pot, p pot shadow, F petal, f petal shade, C heart of a flower,
// K cactus, k cactus shade, Y sun, M moon, B wing, b body. The petals and wings take their colours from --petal, --petal2,
// --heart and --wing on the picture, so each flower can be its own colour.
const POT = [".rrrrrrr.", "..PPPPP..", "..pPPPp.."];
export const PXC = {
  shoot: ["....G....", "..G.S....", "...GS.G..", "....SG...", "....S....", ...POT],
  sprout: ["GGG...GGG", "gGGG.GGGg", ".gGG.GGg.", "..gGSGg..", "....S....", "....S....", "....S....", ...POT],
  bloom: ["...FFF...", "..FFFFF..", ".FFFCFFF.", "..FFFFF..", "...fFf...", "....S....", ".GG.S.GG.", "..GGSGG..", "....S....", "....S....", ...POT],
  cactus: ["....F....", "...KKK...", "...KkK...", ".K.KKK...", ".K.KkK.K.", ".KKKKK.K.", "...KKKKK.", "...KkK...", "...KKK...", ...POT],
  blades: ["....G....", "....G..g.", ".g..G..g.", ".g..G..g.", ".g..G.gg.", ".gg.G.g..", "..g.G.g..", "..g.G.g..", "..g.G.g..", ...POT],
  sun: ["....Y....", ".Y.....Y.", "...YYY...", "..YYYYY..", "Y.YYYYY.Y", "..YYYYY..", "...YYY...", ".Y.....Y.", "....Y...."],
  moon: ["..MMMM...", ".MMM.....", "MMM......", "MMM......", "MMM......", "MMM......", "MMM......", ".MMM.....", "..MMMM..."],
  fly: ["BB.b.BB", "BBBbBBB", ".BBbBB.", ".B.b.B."]
};
// second frames: leaves and grass sway, petals tip, the butterfly folds its wings
PXC.sprout_b = [".GGG...GG", ".gGGG.GGg", "..gGG.GGg", "..gGSGg..", ...PXC.sprout.slice(4)];
PXC.bloom_b = [...PXC.bloom.slice(0, 6), "GG..S..GG", "..GGSGG..", ...PXC.bloom.slice(8)];
PXC.blades_b = [".....G...", ".....G..g", ".g...G..g", ".g..G..g.", ...PXC.blades.slice(4)];
PXC.fly_b = ["...b...", ".BBbBB.", ".BBbBB.", "...b..."];
const TEMPO_C = { sprout: 2.3, blades: 2.9, bloom: 3.7, fly: 0.22 };
function pathsOf(rows) {
  return Array.from(new Set(rows.join("").replace(/\./g, ""))).map(ch =>
    '<path class="p-' + ch + '" d="' + pathOf(rows.map(r => r.replace(new RegExp("[^" + ch + "]", "g"), ".").replace(new RegExp(ch, "g"), "#"))) + '"/>').join("");
}
export function pxc(name, size, vars) {
  const two = PXC[name + "_b"];
  return pxcRows(PXC[name], two, size, (vars || "") + (two ? "--t:" + (TEMPO_C[name] || 1.6) + "s;--d:-" + (Math.random() * 3).toFixed(2) + "s" : ""));
}
// any coloured picture from its rows (and a second frame, if it moves); used for pictures put together on the fly,
// like the mage on the profile, whose gear depends on the level
export function pxcRows(rows, two, size, style) {
  const w = rows[0].length, h = rows.length;
  return '<svg class="px pxc' + (two ? " ani" : "") + '" viewBox="0 0 ' + w + " " + h + '" width="' + w * size + '" height="' + h * size + '" aria-hidden="true"' + (style ? ' style="' + style + '"' : "") + ">" +
    (two ? '<g class="f1">' + pathsOf(rows) + '</g><g class="f2">' + pathsOf(two) + "</g>" : pathsOf(rows)) + "</svg>";
}
