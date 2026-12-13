// What the search page of the second brain does in the browser: it looks through the notes as you type.
// It is fetched only on the pages of the second brain. Without it they still read fine.
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* ---------- looking through the notes ----------
   The words of all notes are fetched once. A note is found when every word you typed is in it somewhere.
   A word in the title counts most, then one in the topics, then one in the text. */
let loading = null;
const load = src => loading || (loading = fetch(src).then(r => r.json()).then(list => list.map(n => ({ ...n, lt: n.t.toLowerCase(), lg: n.g.join(" ").toLowerCase(), lx: n.x.toLowerCase() }))));
const wordsOf = text => text.toLowerCase().split(/\s+/).filter(Boolean);
function find(notes, words) {
  const found = [];
  for (const n of notes) {
    let score = 0, ok = true;
    for (const w of words) {
      const inTitle = n.lt.includes(w), inTopics = n.lg.includes(w), inText = n.lx.includes(w);
      if (!inTitle && !inTopics && !inText) { ok = false; break; }
      score += (inTitle ? 10 : 0) + (n.lt.startsWith(w) ? 4 : 0) + (inTopics ? 5 : 0) + (inText ? Math.min(4, n.lx.split(w).length - 1) : 0);
    }
    if (ok) found.push([score, n]);
  }
  return found.sort((a, b) => b[0] - a[0] || a[1].t.localeCompare(b[1].t)).map(f => f[1]);
}
// the words around the first place a word was found, with the found words marked
function around(n, words, length) {
  let first = -1;
  for (const w of words) { const i = n.lx.indexOf(w); if (i >= 0 && (first < 0 || i < first)) first = i; }
  const from = first < 0 ? 0 : Math.max(0, first - 60), piece = n.x.slice(from, from + length);
  const html = esc((from > 0 ? "…" : "") + piece + (from + length < n.x.length ? "…" : ""));
  // all words in one pass, the longest first, so a mark is never put inside another
  const any = [...words].sort((a, b) => b.length - a.length).map(w => esc(w).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  return html.replace(new RegExp("(" + any + ")", "gi"), "<mark>$1</mark>");
}

// the Search page: every note that has the words, with the place where they were found
function searchPage() {
  const box = $("#sb-big"), out = $("#sb-results"), count = $("#sb-count");
  if (!box || !out || box.dataset.ready) return;
  box.dataset.ready = "1";
  const look = notes => {
    const words = wordsOf(box.value);
    if (!words.length) { out.innerHTML = ""; count.textContent = ""; return; }
    const found = find(notes, words);
    count.textContent = found.length === 0 ? "Nothing found." : found.length === 1 ? "1 note." : found.length + " notes.";
    out.innerHTML = found.map(n => '<li><a href="' + esc(n.u) + '"><b>' + esc(n.t) + "</b></a> (" + [esc(n.d)].concat(n.g.map((g, i) => '<a href="' + esc((n.h || [])[i] || "#") + '">' + esc(g) + "</a>")).join(", ") + ")" +
      "<br>" + around(n, words, 190) + "</li>").join("");
    const url = new URL(location.href);
    url.searchParams.set("q", box.value);
    history.replaceState(null, "", url);
  };
  const go = () => load(box.dataset.src).then(look);
  box.addEventListener("input", go);
  const asked = new URLSearchParams(location.search).get("q");
  if (asked) box.value = asked;
  box.focus();
  go();
}

let wired = false;
export function start() {
  searchPage();
  if (wired) return;
  wired = true;
  // "/" goes to the search box
  document.addEventListener("keydown", e => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
    const at = document.activeElement;
    if (at && (at.tagName === "INPUT" || at.tagName === "TEXTAREA" || at.isContentEditable)) return;
    const to = $("#sb-big") || document.querySelector('header input[name="q"]');
    if (!to) return;
    e.preventDefault();
    to.focus();
  });
}
