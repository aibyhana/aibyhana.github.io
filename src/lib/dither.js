// The warm pixel palette of the theme called Enterprise AI, from yellow to deep violet, and ordered dithering:
// a block takes one of the two nearest colours of the palette, by its place in a 4 by 4 pattern, so a gradient becomes a field of pixels.
// Used at build time (her mark in the masthead) and in the browser (Figure 1 and the topics' strips on the home page).
export const PAL = ["#ffd23f", "#ff9a1f", "#ff5a1f", "#e8175d", "#b3127a", "#7b2ff7", "#2b1055"];
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
export const dither = (t, x, y) => { t = Math.max(0, Math.min(0.999, t)) * (PAL.length - 1); const i = Math.floor(t); return PAL[t - i > (BAYER[y % 4][x % 4] + 0.5) / 16 ? i + 1 : i]; };
