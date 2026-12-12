// A small plant in a pot, in letters, at the foot of the column. It grows with the garden:
// a sprout for the first notes, then more leaves, and flowers once there are forty.
const POT = [" .-------. ", " \\       / ", "  \\_____/  "];
const STAGES = [
  ["           ", "           ", "           ", "    \\ /    ", "     |     "],
  ["           ", "           ", "    \\ /    ", "  \\_\\|/_/  ", "     |     "],
  ["           ", "    \\|/    ", "  \\_\\|/_/  ", " \\_\\ | /_/ ", "     |     "],
  ["  *  |  *  ", "   \\ | /   ", "  \\_\\|/_/  ", " \\_\\ | /_/ ", "     |     "],
];
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export function plantHtml(notes) {
  const n = Number(notes) || 0, stage = n >= 40 ? 3 : n >= 15 ? 2 : n >= 5 ? 1 : 0;
  // the empty rows on top are left out, so a small plant does not leave a gap over it
  const leaves = STAGES[stage].filter(r => r.trim()).join("\n");
  return '<figure class="sb-plant" title="' + n + (n === 1 ? " note" : " notes") + '" aria-hidden="true">' +
    '<pre class="sb-leaves">' + esc(leaves) + '</pre><pre class="sb-pot">' + esc(POT.join("\n")) + "</pre></figure>";
}
