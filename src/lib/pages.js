// The pages of the site, as HTML. Every function here takes the site object from model.js and returns text.
// Nothing here touches files or the browser, so the same code builds the site and draws previews.
import { esc, attr, niceDate, stop, safeUrl, hostOf, playerOf, longDate } from "./html.js";
import { FIG } from "./figures.js";
import { PX, px } from "./pixel.js";
import { md, setup } from "./markdown.js";
import { link, imgSrc } from "./model.js";
import { tagPills, HOME, firstWords } from "./brain-core.js";
import { pixelDie, pickHtml } from "./scene.js";
import { dither } from "./dither.js";

const MAILTO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const nice = t => String(t || "").replace(/'/g, "’");
// [words](link) inside a sentence becomes a link
const rich = s => esc(s).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, words, href) => '<a href="' + link(href) + '">' + words + "</a>");
const linkHtml = l => '<a href="' + attr(link(l.href)) + '">' + esc(l.label) + "</a>";
const shown = (SITE, k) => SITE.home.some(h => h.key === k && h.show !== false);
const of = (SITE, k) => SITE.postings.filter(p => p.kind === k);
const PATH = { research: "/research/", blog: "/blog/", brain: "/brain/", garden: "/garden/", bookmarks: "/bookmarks/", about: "/about/", cv: "/cv/", contact: "/contact/" };

// the formatter needs to know where pictures and links lead, and the word on the copy button
export function prepare(SITE) { setup({ img: imgSrc, link: link, copy: SITE.words.copy || "Copy" }); }

/* ---------- pieces that several pages share ---------- */
const sTitle = t => '<b class="s-t"><span>' + esc(t) + "</span></b>";
// the picture on a project: its drawing, or a small pixel mark when it has none
const plateArt = p => { const it = p.item || {}; return FIG[it.fig] ? FIG[it.fig]() : (PX.research ? px("research", 5) : ""); };
// research: a plate for each project
const sCards = list => { const n = list.length; return '<ol class="s-index s-grid m' + n % 3 + (n % 2 ? " odd" : "") + '">' + list.map(p => '<li><a class="s-card" href="' + attr(p.href) + '"><span class="s-fig fig">' + plateArt(p) + "</span>" + sTitle(p.title) + (p.line ? '<span class="s-l">' + esc(p.line) + "</span>" : "") + (p.meta ? '<span class="s-m">' + esc(p.meta) + "</span>" : "") + "</a></li>").join("") + "</ol>"; };
// a post in a list: the date, with the topic under it
// newest first; on the same day, by title
const newestFirst = list => list.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.title.localeCompare(b.title)));
const sLog = list => '<ol class="s-index s-log">' + list.map(p => '<li data-kind="' + attr(p.topic || "") + '"><a href="' + attr(p.href) + '"><span class="s-when"><time>' + (p.date ? niceDate(p.date) : "") + "</time>" + (p.topic ? '<span class="s-k">' + esc(p.topic) + "</span>" : "") + "</span><span>" + sTitle(p.title) + (p.line ? '<span class="s-l">' + esc(p.line) + "</span>" : "") + "</span></a></li>").join("") + "</ol>";
// the line that stays on top of a text: back to its list on the left, home on the right
const backStrip = (SITE, to, text) => '<p class="z-crumb back-to"><a href="' + attr(to) + '">' + esc(text) + '</a><a class="s-home" href="/">' + esc(SITE.words.brand || SITE.name) + "</a></p>";
const lede = (SITE, key) => SITE.sections[key] ? '<p class="z-lede">' + esc(nice(SITE.sections[key])) + "</p>" : "";
// a row of buttons that filters the list right after it
const chips = (SITE, kinds) => '<p class="b-kinds">' + [""].concat(kinds).map((k, i) => '<button type="button" data-zdo="kind" data-kind="' + attr(k) + '" aria-pressed="' + (i ? "false" : "true") + '"' + (i ? "" : ' class="on"') + ">" + esc(k || SITE.words.allKinds || "All") + "</button>").join("") + "</p>";

/* ---------- the name, the links, the footer ---------- */
// sub is what a part of the site adds under the links while you are in it. The second brain puts its search box and its topics there.
export function navHtml(SITE, section, sub) {
  const W = SITE.words;
  const pages = SITE.home.filter(h => h.show !== false && ["research", "blog", "brain", "garden", "bookmarks", "about", "cv"].indexOf(h.key) >= 0 && (h.key !== "bookmarks" || SITE.bookmarks.length > 0));
  const one = (key, href, label, small) => "<a" + (small || key === section ? ' class="' + [small ? "s2" : "", key === section ? "on" : ""].filter(Boolean).join(" ") + '"' : "") + ' href="' + href + '" data-z="' + key + '"' + (key === section ? ' aria-current="page"' : "") + ">" + esc(label || "") + "</a>";
  // her work first, then the pages about her. The small line between the two only stands when there is something on both sides.
  const work = pages.filter(h => ["about", "cv"].indexOf(h.key) < 0).map(h => one(h.key, PATH[h.key], W[h.key])).join("");
  const her = pages.filter(h => ["about", "cv"].indexOf(h.key) >= 0).map(h => one(h.key, PATH[h.key], W[h.key], true)).join("") +
    (shown(SITE, "hello") && W.contact ? one("contact", PATH.contact, W.contact, true) : "");
  // the row of pages under the name can be switched off in Settings, Appearance (look.nav)
  const row = SITE.look.nav === false ? "" : "<nav>" + work + (work && her ? '<i class="s-gap"></i>' : "") + her + "</nav>";
  return '<a class="s-name" href="/">' + esc(W.brand || SITE.name) + "</a>" + row + (sub || "");
}
export function footHtml(SITE, year, day, extra) {
  const W = SITE.words, x = extra || {};
  // the note ring: like a webring, it goes round the notes, newest to oldest and back to the start; under a note it names the one before and after
  const ring = x.ring ? '<nav class="w-ring" aria-label="' + attr(W.ringLabel || "The notes before and after this one") + '"><a href="' + attr(x.ring.prev.href) + '" rel="prev"><small>' + esc(W.ringPrev || "« Previous") + "</small>" + esc(x.ring.prev.title) + '</a><a href="' + attr(x.ring.next.href) + '" rel="next"><small>' + esc(W.ringNext || "Next »") + "</small>" + esc(x.ring.next.title) + "</a></nav>" : "";
  const fun = ring ? '<div class="w-foot">' + ring + "</div>" : "";
  return '<div class="perch" id="sill" aria-hidden="true"></div>' + fun +
    '<button class="bot" id="bot" type="button" title="This one lets you switch it off" aria-label="A small robot. Click it to switch it off or on."><span class="bot-says" id="bot-says" aria-hidden="true"></span><span id="bot-body"></span></button>' +
    // a link back to the top of the page, in brackets, as old pages ended
    '<p class="f-top">[ <a href="#top">' + esc(W.backToTop || "Back to top") + "</a> ]</p>" +
    '<div class="f-row"><div class="f-made"><p id="colophon">' + esc(String(W.copyright || "").replace("{year}", year).replace("{name}", SITE.name)) + "</p>" +
    (day && W.lastUpdated ? '<p id="z-updated">' + esc(String(W.lastUpdated).replace("{date}", longDate(day))) + "</p>" : "") + "</div>" +
    '<div class="inks" id="inks" role="group" aria-label="Ink colour"></div>' +
    // the key that turns the page dark says what it will do: "Dark mode" on the light page, "Light mode" on the dark one
    '<div id="z-foot">' + (SITE.look.inkPicker === false ? "" : (SITE.inks.length > 1 ? "<label>" + esc(W.colour || "Colour") + ' <select id="z-ink">' + SITE.inks.map((k, i) => '<option value="' + i + '">' + esc(k.name) + "</option>").join("") + "</select></label>" : "") +
      '<button type="button" data-zdo="flip" data-dark="' + attr(W.flipDark || "Dark mode") + '" data-light="' + attr(W.flipLight || "Light mode") + '">' + esc(W.flipDark || "Dark mode") + "</button>") + "</div></div>";
}
/* ---------- the pages ---------- */
// The home page: her line about the site, how many notes there are and when they last changed,
// the newest notes, and the topics with how many notes each holds. Posts come after, if the blog is shown.
/* ---------- the theme called Enterprise AI: a lab's journal, with pixel figures and a terminal for searching ---------- */
// her mark: six by six pixels of the palette, running from the top left to the bottom right
const pixelMark = () => { let r = ""; for (let x = 0; x < 6; x++) for (let y = 0; y < 6; y++) r += '<rect x="' + x + '" y="' + y + '" width="1" height="1" fill="' + dither((x + y) / 10, x, y) + '"/>'; return '<svg class="j-mark" viewBox="0 0 6 6" shape-rendering="crispEdges" aria-hidden="true">' + r + "</svg>"; };
// a search that answers as you type, drawn as a terminal: scripts/ask.js fills its list
const askBox = (SITE, id, cls, prompt) => '<form class="j-ask ' + cls + '" role="search" action="' + attr(HOME + "search/") + '" data-ask><label class="vh" for="' + id + '">' + esc(SITE.words.searchNotes || "Search the notes") + "</label>" +
  '<span class="j-p" aria-hidden="true">' + esc(prompt) + '</span><span class="j-in"><input id="' + id + '" name="q" type="search" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="' + id + '-found" aria-autocomplete="list" placeholder=" " data-src="' + attr(HOME + "search.json") + '"><i class="j-cur" aria-hidden="true"></i></span>' +
  '<button type="submit" class="vh">' + esc(SITE.words.search || "Search") + '</button><ul class="j-found" id="' + id + '-found" role="listbox" hidden></ul></form>';

// the masthead of every page in this theme: her mark and name, the four ways in, the search and the lights
export function aiBar(SITE, page) {
  const W = SITE.words, path = page.path || "";
  const ways = [[HOME + "notes/", W.notesLink || "Notes"], [HOME + "topics/", W.topicsLink || "Topics"], [HOME + "about/", W.aboutLink || "About"]];
  return '<header class="j-mast"><a class="j-brand" href="/">' + pixelMark() + "<span>" + esc(nice(SITE.name)) + '</span></a><nav class="j-links" aria-label="' + attr(W.mainNav || "Main") + '">' +
    ways.map(w => '<a href="' + attr(w[0]) + '"' + (path.startsWith(w[0]) ? ' aria-current="page"' : "") + ">" + esc(w[1]) + "</a>").join("") + "</nav>" +
    (page.home ? "" : askBox(SITE, "m-q", "j-ask-s", "search>")) +
    '<button type="button" class="j-flip" data-zdo="flip" aria-label="' + attr(W.lights || "Lights off") + '"><svg viewBox="0 0 20 20" aria-hidden="true"><path class="j-moon" d="M15.5 12.5A6.5 6.5 0 0 1 7.5 4.5a6.5 6.5 0 1 0 8 8z"/><g class="j-sun"><circle cx="10" cy="10" r="3.5"/><path d="M10 1.5v2M10 16.5v2M1.5 10h2M16.5 10h2M4 4l1.4 1.4M14.6 14.6L16 16M4 16l1.4-1.4M14.6 5.4L16 4"/></g></svg></button></header>';
}

/* ---------- the theme called Mono: one monospace font, black and white, a page like a well-made README ---------- */
// the bar on top of every page: her name, the ways in, search, and the lights as a word
export function monoBar(SITE, page) {
  const W = SITE.words, path = page.path || "";
  const ways = [[HOME + "notes/", W.notesLink || "notes"], [HOME + "topics/", W.topicsLink || "topics"], [HOME + "about/", W.aboutLink || "about"], [HOME + "search/", W.searchLink || "search"]];
  return '<header class="m-bar"><a class="m-name" href="/">' + esc(nice(SITE.name)) + '</a><nav class="m-links" aria-label="' + attr(W.mainNav || "Main") + '">' +
    ways.map(w => '<a href="' + attr(w[0]) + '"' + (path.startsWith(w[0]) ? ' aria-current="page"' : "") + ">" + esc(w[1]) + "</a>").join("") +
    '<button type="button" class="m-flip" data-zdo="flip" data-dark="' + attr(W.monoDark || "dark") + '" data-light="' + attr(W.monoLight || "light") + '">' + esc(W.monoDark || "dark") + "</button></nav></header>";
}
// the home page: her name and her line, a search that answers as you type, the newest notes, the topics with dotted leaders, a note at random
function monoHome(SITE, brain) {
  const W = SITE.words, has = shown(SITE, "brain") && brain && brain.byDate.length;
  let html = '<h1 class="m-title" tabindex="-1">' + esc(nice(SITE.what || SITE.name)) + "</h1>" + (has && brain.intro ? '<p class="m-intro">' + esc(nice(brain.intro)) + "</p>" : "");
  if (!has) return html;
  html += '<form class="m-ask" role="search" action="' + attr(HOME + "search/") + '" data-ask><label class="m-p" for="e-q">' + esc(W.searchWord || "search") + "</label>" +
    '<span class="j-in"><input id="e-q" name="q" type="search" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="e-q-found" aria-autocomplete="list" placeholder="' + attr(W.typeWord || "type a word") + '" data-src="' + attr(HOME + "search.json") + '"></span>' +
    '<button type="submit" class="vh">' + esc(W.search || "Search") + '</button><ul class="j-found" id="e-q-found" role="listbox" hidden></ul></form>';
  html += '<section class="m-sec"><h2>' + esc(W.recent || "Recent") + ' <a href="' + attr(HOME + "notes/") + '">' + esc(W.allNotesShort || "all") + '</a></h2><ol class="m-recent">' +
    brain.byDate.slice(0, 6).map(n => '<li><time datetime="' + attr(n.date) + '">' + esc(n.date) + '</time><a href="' + attr(n.href) + '">' + esc(n.title) + "</a><span>" + (n.topics && n.topics[0] ? esc(n.topics[0].name) : "") + "</span></li>").join("") + "</ol></section>";
  if (brain.top.length) html += '<section class="m-sec"><h2>' + esc(W.topicsHead || "Topics") + '</h2><ul class="m-topics">' +
    brain.top.map(e => '<li><a href="' + attr(e.href) + '">' + esc(e.name) + '</a><i aria-hidden="true"></i><span>' + e.notes.length + "</span></li>").join("") + "</ul></section>";
  return html + pickBox(SITE, brain, "mono");
}

/* ---------- the theme called Margins: a calm academic page for researchers ---------- */
// her description (Settings, About me) in two parts: what goes in the text (the first lines, Currently, Interests)
// and what goes in the margin beside it (the other parts, such as Why this site exists, each with its heading in bold)
const INTRO_HEADS = ["Why this site exists", "Outside Work", "Outside work", "Currently", "Interests", "Research", "About"];
// one part of the description: "## Currently Currently, I build ..." is the heading "Currently" and the text after it.
// A line that starts with ## but names no known heading keeps its words as text.
function introPart(raw) {
  let t = String(raw || "").replace(/\s*\{blue\}/, "").trim();
  if (!t) return null;
  const m = /^##\s+/.exec(t);
  if (!m) return { head: "", text: t, marked: false };
  t = t.slice(m[0].length);
  const head = INTRO_HEADS.find(k => t === k || t.startsWith(k + " ")) || "";
  return { head, text: head ? t.slice(head.length).trim() : t, marked: true };
}
function introParts(SITE) {
  const main = [], side = [];
  (SITE.intro || []).map(introPart).filter(Boolean).forEach(p => {
    if (!p.marked) { main.push(p); return; }
    (!p.head || /^(Currently|Interests|Research|About)$/.test(p.head) ? main : side).push(p);
  });
  return { main, side };
}
// her research, as a list of papers: the title, the line on what it is, and where it was done. On the Margins home page and its Research page
const workList = list => '<ul class="mg-list mg-work">' + list.map(p => '<li><a href="' + attr(p.href) + '">' + esc(p.title) + "</a>" + (p.line ? '<span class="mg-what">' + esc(nice(p.line)) + "</span>" : "") + (p.meta ? "<span>" + esc(nice(p.meta)) + "</span>" : "") + "</li>").join("") + "</ul>";
// the home page: her name and description beside her photo, her research as framed drawings side by side,
// then the notes of her research topic and the newest notes (code puzzles stay under All notes)
function marginsHome(SITE, brain) {
  const W = SITE.words, has = shown(SITE, "brain") && brain && brain.byDate.length, parts = introParts(SITE);
  const lead = parts.main.filter(p => p.head !== "Interests").map(p => p.text).join(" "), interests = parts.main.filter(p => p.head === "Interests").map(p => p.text).join(" ");
  // her links (Settings, About me), leaving out any that still point at the example address
  const links = SITE.links.filter(l => l && l.href && !/(^|\.)example\.(com|org)$/i.test(hostOf(l.href) || "")).map(linkHtml).join("");
  // her name on top; the line about the site (Settings, About me) under it, as Settings says it stands on the home page
  const title = W.authorName || SITE.what || SITE.name, sub = W.authorName && SITE.what ? SITE.what : "";
  const top = '<h1 class="mg-title" tabindex="-1">' + esc(nice(title)) + "</h1>" + (sub ? '<p class="mg-sub">' + esc(nice(sub)) + "</p>" : "") +
    (lead ? '<p class="mg-lead">' + rich(nice(lead)) + "</p>" : "") + (interests ? "<p>" + rich(nice(interests)) + "</p>" : "") + (links ? '<p class="mg-links">' + links + "</p>" : "");
  const photo = SITE.photo && (SITE.look || {}).side !== "none" ? '<img class="mg-photo" src="' + attr(imgSrc(safeUrl(SITE.photo))) + '" alt="' + attr(String(W.photo || "").replace("{name}", SITE.name)) + '">' : "";
  const side = parts.side.map(p => "<p>" + (p.head ? "<b>" + esc(p.head) + ".</b> " : "") + rich(nice(p.text)) + "</p>").join("");
  // with her photo in the margin, the other parts of her description (such as Outside Work) move to the end of the page
  let html = '<div class="mg-grid mg-top"><div class="mg-main">' + top + "</div>" + (photo || side ? '<aside class="mg-side' + (photo ? " has-photo" : "") + '">' + (photo || side) + "</aside>" : "") + "</div>";
  if (SITE.research.length) html += '<section class="mg-sec mg-wide"><h2><a href="' + PATH.research + '">' + esc(W.research || "Research") + "</a></h2>" + plates(SITE, of(SITE, "research")) + "</section>";
  if (has) {
    const entry = n => '<li><a href="' + attr(n.href) + '">' + esc(n.title) + "</a><span>" + esc(niceDate(n.date)) + (n.topics && n.topics[0] ? ", " + esc(n.topics[0].name) : "") + "</span></li>";
    const newest = list => list.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.title.localeCompare(b.title)));
    // her research topic first: the topic whose name speaks of safety, alignment, interpretability or papers
    const topic = brain.top.find(e => /safety|alignment|interpretab|research|paper/i.test(e.name));
    const puzzles = brain.top.filter(e => /puzzle|leetcode|neetcode|advent of code/i.test(e.name)).reduce((a, e) => a.concat(e.notes), []);
    const rest = brain.byDate.filter(n => (!topic || !topic.notes.includes(n)) && !puzzles.includes(n)).slice(0, 5);
    const col = (href, title, list) => '<section class="mg-sec"><h2><a href="' + attr(href) + '">' + esc(title) + '</a></h2><ul class="mg-list">' + list.map(entry).join("") + "</ul></section>";
    const cols = (topic ? col(topic.href, (W.notesOn || "Notes on {topic}").replace("{topic}", topic.name), newest(topic.notes).slice(0, 5)) : "") + (rest.length ? col(HOME + "notes/", W.recentNotes || "Recent notes", rest) : "");
    if (cols) html += '<div class="mg-cols">' + cols + "</div>";
  }
  if (photo && side) html += '<div class="mg-end">' + side + "</div>";
  return html;
}
// a project's links (any fact whose value is a [link](...)), named after the fact, and its status
function factBits(it) {
  const facts = it.facts || [], st = facts.find(f => /^status$/i.test(String(f[0] || "")));
  const links = facts.map(f => { const m = /\]\(([^)\s]+)\)/.exec(String(f[1] || "")); return m ? '<a href="' + attr(link(m[1])) + '">' + esc(String(f[0]).toLowerCase()) + "</a>" : ""; }).filter(Boolean).join(" ");
  return { links, status: st ? String(st[1]) : "" };
}
// her projects as plates: the drawing in a frame with its caption, then the title, the authors (her name in bold),
// where it was done, and the links and status from its facts
function plates(SITE, list) {
  const me = SITE.words.authorName || "Hana Ibrahim";
  const fact = (it, re) => (it.facts || []).find(f => re.test(String(f[0] || "")));
  return '<ul class="mg-plates">' + list.map(p => {
    const it = p.item || {}, art = FIG[it.fig] ? FIG[it.fig]() : "", au = fact(it, /^authors?$/i), bits = factBits(it), links = bits.links, st = bits.status ? [0, bits.status] : null;
    // four parts in every plate, empty or not, so the titles line up across the row
    return "<li>" + (art ? '<a class="mg-plate fig" href="' + attr(p.href) + '" tabindex="-1" aria-hidden="true">' + art + "</a>" : "<span></span>") + '<p class="mg-cap">' + (art && it.caption ? esc(nice(it.caption)) : "") + "</p>" +
      '<a class="mg-pt" href="' + attr(p.href) + '">' + esc(p.title) + "</a><div>" +
      (au ? '<span class="mg-au">' + esc(au[1]).replace(esc(me), "<b>" + esc(me) + "</b>") + "</span>" : "") +
      (p.meta ? '<span class="mg-ve">' + esc(nice(p.meta)) + "</span>" : "") +
      (links || st ? '<span class="mg-lk">' + links + (st ? "<i>" + esc(st[1]) + "</i>" : "") + "</span>" : "") + "</div></li>";
  }).join("") + "</ul>";
}

// figure 1 on the home page: the notes written on each of the last 30 days of writing, one block per note, by topic
function figOf(brain) {
  const dates = brain.notes.map(n => n.date).filter(Boolean).sort();
  if (!dates.length) return null;
  const DAY = 86400000, last = Date.parse(dates[dates.length - 1]), first = Math.max(Date.parse(dates[0]), last - 29 * DAY), days = [];
  for (let t = first; t <= last; t += DAY) {
    const iso = new Date(t).toISOString().slice(0, 10);
    days.push(brain.notes.filter(n => n.date === iso).map(n => Math.max(0, brain.top.findIndex(e => e.notes.includes(n)))).sort());
  }
  return { from: new Date(first).toISOString().slice(0, 10), to: dates[dates.length - 1], days };
}

// pick a note: the pool the die (or, in the enterprise theme, "Another note") picks from, and the note for the day the site was built.
// Each note shows its first lines of prose, or, for a note that is only a solution, the first lines of its code
function pickBox(SITE, brain, ent) {
  const W = SITE.words;
  const codeOf = body => { const m = String(body || "").match(/(```|~~~)[^\n]*\n([\s\S]*?)\1/); return m ? m[2].split("\n").filter(l => l.trim() && !/^\s*(#|\/\/)/.test(l)).slice(0, 4).map(l => l.replace(/\s+$/, "").slice(0, 64)).join("\n") : ""; };
  const pool = brain.notes.map(n => { const l = n.summary && firstWords(n.body) ? n.summary : ""; return { t: n.title, h: n.href, l, c: l ? "" : codeOf(n.body), k: n.topics && n.topics[0] ? n.topics[0].name : "" }; });
  const today = pool[Math.floor(Date.now() / 86400000) % pool.length];
  const data = '<script type="application/json" id="h-notes">' + JSON.stringify(pool).replace(/</g, "\\u003c") + "</script>";
  if (ent === "modern") return '<section class="s-sec h-pick"><div class="s-head"><h2>' + esc(W.atRandom || "A note at random") + "</h2></div>" +
    '<div class="h-pickbox"><div class="h-picked" id="h-picked" aria-live="polite">' + pickHtml(today) + '</div><button class="h-roll" id="h-roll" type="button">' + esc(W.another || "Another") + "</button></div>" + data + "</section>";
  if (ent === "mono") return '<section class="m-sec h-pick"><h2>' + esc(W.atRandomShort || "At random") + '</h2><div class="h-pickbox"><div class="h-picked" id="h-picked" aria-live="polite">' + pickHtml(today) + "</div></div>" +
    '<button class="h-roll" id="h-roll" type="button">' + esc(W.anotherShort || "another") + "</button>" + data + "</section>";
  if (ent) return '<section class="j-sec h-pick"><h2>' + esc(W.fromNotes || "From the notes") + "<small>" + esc(W.atRandom || "A note at random") + "</small></h2>" +
    '<div class="h-pickbox"><div class="h-picked" id="h-picked" aria-live="polite">' + pickHtml(today) + '</div><button class="h-roll" id="h-roll" type="button">' + esc(W.anotherNote || "Another note") + "</button></div>" + data + "</section>";
  return '<section class="s-sec h-pick"><div class="s-head"><h2>' + esc(W.pickNote || "Pick a note") + "</h2></div>" +
    '<div class="h-pickbox"><button class="h-roll" id="h-roll" type="button" title="Roll for another note">' + pixelDie() + "<span>Roll</span></button>" +
    '<div class="h-picked" id="h-picked" aria-live="polite">' + pickHtml(today) + "</div></div>" + data + "</section>";
}

// brain is the second brain, as brain.js reads it. Without it, in a preview, those parts are left out.
// The theme (Settings, Appearance) decides the page: 90s HTML has her desk in pixels, a bulleted list and pixel folders;
// Enterprise AI is a lab's journal: her line as the headline, a terminal to search, a pixel figure of the notes, and the notes as an index.
export function homePage(SITE, brain) {
  const W = SITE.words, LATEST = 5, ent = SITE.look.theme === "enterprise", mono = SITE.look.theme === "mono", modern = SITE.look.theme === "modern", margins = SITE.look.theme === "margins";
  const many = (k, one, more) => k + " " + (k === 1 ? one : more);
  const hasBrain = shown(SITE, "brain") && brain && brain.byDate.length;
  let html;
  if (mono) html = monoHome(SITE, brain);
  else if (margins) html = marginsHome(SITE, brain);
  else if (ent) {
    // the headline: the first sentence of the line on her About page (Settings, Second brain), the words after its first comma set
    // in italics up to " so "; the rest of the line under it. Without that line, her name.
    const intro = hasBrain && brain.intro ? nice(brain.intro) : "", cut = intro.search(/[.!?](\s|$)/), first = cut > 0 ? intro.slice(0, cut + 1) : intro, rest = cut > 0 ? intro.slice(cut + 1).trim() : "";
    let head = esc(first || nice(SITE.what || SITE.name));
    const c = first.indexOf(", ");
    if (c > 0) { const tail = first.slice(c + 2), so = tail.indexOf(" so "), it = so > 0 ? tail.slice(0, so) : tail.replace(/[.!?]$/, ""); head = esc(first.slice(0, c + 2)) + "<em>" + esc(it) + "</em>" + esc(tail.slice(it.length)); }
    const fig = hasBrain ? figOf(brain) : null;
    html = '<div class="j-lead"><div><h1 class="j-title" tabindex="-1">' + head + "</h1>" + (rest ? '<p class="j-intro">' + esc(rest) + "</p>" : "") +
      (hasBrain ? askBox(SITE, "e-q", "j-ask-l", "search>") : "") + "</div>" +
      (fig ? '<figure class="j-fig"><canvas id="j-fig" aria-hidden="true"></canvas><div class="j-legend">' + brain.top.map((e, i) => '<span style="--k:var(--t' + (i % 6 + 1) + ')"><i></i>' + esc(e.name) + "</span>").join("") + "</div>" +
        "<figcaption><b>" + esc(W.figure || "Figure 1.") + "</b> " + esc((W.figCaption || "Notes written each day, {from} to {to}. One block is one note, in the colour of its topic.").replace("{from}", niceDate(fig.from)).replace("{to}", niceDate(fig.to))) + "</figcaption>" +
        '<script type="application/json" id="j-fig-data">' + JSON.stringify(fig) + "</script></figure>" : "") + "</div>";
  } else if (modern) {
    // Modern HTML: her name, and under it the line from her About page (Settings, Second brain)
    html = '<h1 class="mo-title" tabindex="-1">' + esc(nice(SITE.what || SITE.name)) + "</h1>" + (hasBrain && brain.intro ? '<p class="mo-intro">' + esc(nice(brain.intro)) + "</p>" : "");
  } else {
    // her line from Settings, if she has one (without one the heading is only there for screen readers), then who she is:
    // the parts of her description without a heading of their own (the rest is on the About page)
    const bio = introParts(SITE).main.filter(p => !p.head || /^(Currently|Research|About)$/.test(p.head)).map(p => p.text).join(" ");
    // a plain academic page: her name (Settings, Margins theme), her line, who she is, and the ways in, since this page has no column
    const myLinks = SITE.links.filter(l => l && l.href && !/(^|\.)example\.(com|org)$/i.test(hostOf(l.href) || "")).map(linkHtml).join("");
    html = '<h1 class="h-name" tabindex="-1">' + esc(nice(W.authorName || SITE.name)) + "</h1>" +
      (SITE.what ? '<p class="h-what">' + esc(nice(SITE.what)) + "</p>" : "") +
      (bio ? '<p class="h-bio">' + rich(nice(bio)) + "</p>" : "") +
      '<p class="h-links"><a href="' + HOME + 'notes/">' + esc(W.allNotes || "All notes") + '</a><a href="' + HOME + 'topics/">' + esc(W.allTopics || "Topics") + '</a><a href="' + HOME + 'about/">' + esc(W.aboutLink || "About") + '</a><a href="' + HOME + 'search/">' + esc(W.searchLink || "Search") + "</a>" + myLinks + "</p>";
  }
  if (hasBrain && !mono && !margins) {
    const home = HOME;
    const latest = brain.byDate.slice(0, LATEST).map(n => ({ href: n.href, date: n.date, title: n.title, line: n.summary, topic: n.topics && n.topics[0] ? n.topics[0].name : "" }));
    const head = (h, href, more) => '<div class="s-head"><h2>' + esc(h) + "</h2>" + (href ? '<a href="' + attr(href) + '">' + esc(more) + "</a>" : "") + "</div>";
    if (ent) {
      // each note's colour is the colour of its topic in the figure
      const kOf = n => { const i = brain.top.findIndex(e => e.notes.includes(n)); return "var(--t" + ((i < 0 ? 0 : i) % 6 + 1) + ")"; };
      const jhead = (h, small, href, more) => "<h2>" + esc(h) + (small ? "<small>" + esc(small) + "</small>" : "") + (href ? '<a href="' + attr(href) + '">' + esc(more) + "</a>" : "") + "</h2>";
      // recent notes: the topic's colour, the day, the title and its first line, the topic
      html += '<section class="j-sec">' + jhead(W.recentNotes || "Recent notes", W.newestFirst || "Newest first", home + "notes/", W.allNotes || "All notes") +
        '<ol class="j-recent">' + brain.byDate.slice(0, LATEST).map(n => '<li style="--k:' + kOf(n) + '"><i aria-hidden="true"></i><time>' + esc(niceDate(n.date)) + "</time>" +
          '<div><h3><a href="' + attr(n.href) + '">' + esc(n.title) + "</a></h3>" + (n.summary && firstWords(n.body) ? "<p>" + esc(n.summary) + "</p>" : "") + "</div>" +
          '<span class="j-k">' + (n.topics && n.topics[0] ? esc(n.topics[0].name) : "") + "</span></li>").join("") + "</ol></section>";
      // the topics: a strip of pixels in each one's colour, its name, how many notes and what is inside
      if (brain.top.length) html += '<section class="j-sec">' + jhead(W.topicsHead || "Topics", "", home + "topics/", W.allTopics || "All topics") +
        '<ul class="j-topics">' + brain.top.map((e, i) => '<li><a href="' + attr(e.href) + '" style="--k:var(--t' + (i % 6 + 1) + ')"><canvas data-strip="' + i + '" aria-hidden="true"></canvas><b>' + esc(e.name) + "</b><span>" +
          esc(many(e.notes.length, "note", "notes") + (e.topics && e.topics.length ? ", in " + e.topics.map(t => t.name).join(" and ") : "")) + "</span></a></li>").join("") + "</ul></section>";
      html += pickBox(SITE, brain, true);
    } else if (modern) {
      // the newest notes and a note at random; the topics are in the column on the left
      html += '<section class="s-sec">' + head(W.latestNotes || "What's new", home + "notes/", W.allNotes || "All notes") + sLog(latest) + "</section>";
      html += pickBox(SITE, brain, "modern");
    } else {
      // three short sections, each with its newest few and a link to the rest: code practice (the topics about code),
      // reading papers (the topics about papers and AI safety) and her research. The topics are in the column on the left.
      const CODE = /puzzle|leetcode|neetcode|advent|cod(e|ing)|programming|python|kata/i, READ = /paper|reading|safety|alignment|interpretab/i;
      const code = brain.top.filter(e => CODE.test(e.name)), read = brain.top.filter(e => !code.includes(e) && READ.test(e.name));
      const notesOf = es => newestFirst([...new Set(es.reduce((a, e) => a.concat(e.notes), []))]).slice(0, 3)
        .map(n => ({ href: n.href, date: n.date, title: n.title }));
      const more = es => (es.length === 1 ? es[0].href : home + "topics/"), count = es => new Set(es.reduce((a, e) => a.concat(e.notes), [])).size;
      // research first, as a list of papers: the title, then where it was done, its links and its status (no drawings)
      const work = of(SITE, "research");
      if (work.length) html += '<section class="s-sec h-research">' + head(W.research || "Research", PATH.research, many(work.length, "project", "projects")) + '<ul class="h-work">' +
        work.map(p => { const b = factBits(p.item || {}); return '<li><a href="' + attr(p.href) + '">' + esc(p.title) + "</a><span>" + esc(nice(p.meta || "")) + (p.meta ? "." : "") + (b.links ? " " + b.links + "." : "") + (b.status ? " <i>" + esc(b.status) + ".</i>" : "") + "</span></li>"; }).join("") + "</ul></section>";
      // then her notes: reading papers and code practice, the newest three of each
      const col = (title, es) => '<section class="s-sec">' + head(title, more(es), many(count(es), "note", "notes")) + sLog(notesOf(es)) + "</section>";
      if (read.length) html += col(W.readingPapers || "Reading papers", read);
      if (code.length) html += col(W.codePractice || "Code practice", code);
    }
  }
  if (shown(SITE, "blog")) {
    const posts = of(SITE, "blog");
    if (posts.length) html += '<section class="s-sec"><div class="s-head"><h2>' + esc(W.blog || "Blog") + '</h2><a href="' + attr(PATH.blog) + '">' + esc(W.allPosts || "All posts") + "</a></div>" + sLog(posts.slice(0, LATEST)) + "</section>";
  }
  if (!html.includes("s-log") && !html.includes("j-recent") && !html.includes("m-recent") && !html.includes("mg-grid")) html += "<p>" + esc(W.nothingYet || "Nothing here yet.") + "</p>";
  return { path: "/", title: SITE.title || SITE.name, section: "", home: true, html: '<section id="z-home"' + (ent ? ' class="j-home"' : mono ? ' class="m-home"' : modern ? ' class="mo-home"' : margins ? ' class="mg-home"' : "") + ">" + html + "</section>" };
}

// a page that lists things: Research, Blog
export function listPage(SITE, kind) {
  const W = SITE.words, list = of(SITE, kind), none = "<p>" + esc(W.nothingYet) + "</p>";
  let body;
  // in Margins the projects are a plain list of papers; their drawings stay on their own pages
  if (kind === "research") body = list.length ? (SITE.look.theme === "margins" ? workList(list) : sCards(list)) : none;
  else {
    // the topics that have a post, hers first and in her order
    const have = [], pub = SITE.published;
    SITE.topics.forEach(t => { if (pub.some(p => p.topic === t) && have.indexOf(t) < 0) have.push(t); });
    pub.forEach(p => { if (p.topic && have.indexOf(p.topic) < 0) have.push(p.topic); });
    body = (have.length > 1 || (have.length === 1 && pub.some(p => p.topic !== have[0])) ? chips(SITE, have) : "") + (list.length ? sLog(list) : none) +
      (SITE.drafts.length ? "<h2>" + esc(W.halfWritten) + '</h2><ul class="z-drafts">' + SITE.drafts.map(p => "<li><strong>" + esc(stop(p.title)) + "</strong> " + esc(p.teaser) + "</li>").join("") + "</ul>" : "");
  }
  return { path: PATH[kind], title: W[kind + "Title"] || W[kind], section: kind,
    html: '<section id="z-list"><h1 tabindex="-1">' + esc(W[kind + "Title"]) + "</h1>" + lede(SITE, kind) + body + "</section>" };
}

// one project, alone on its page
export function postingPage(SITE, it) {
  const W = SITE.words, kind = it.kind, p = it.item || {};
  const same = of(SITE, kind), i = same.indexOf(it), a = same[i - 1], b = same[i + 1];
  const body = (FIG[p.fig] ? '<figure class="z-fig fig">' + FIG[p.fig]() + (p.caption ? "<figcaption>" + esc(p.caption) + "</figcaption>" : "") + "</figure>" : "") + '<div class="s-body">' + md((p.text || []).join("\n\n")) + "</div>" +
    ((p.facts || []).length ? '<dl class="z-facts">' + p.facts.map(f => "<div><dt>" + esc(f[0]) + "</dt><dd>" + rich(f[1]) + "</dd></div>").join("") + "</dl>" : "");
  const meta = [it.meta, it.date ? niceDate(it.date) : ""].filter(x => x && String(x).trim()).map(x => "<span>" + esc(String(x).trim()) + "</span>").join("");
  return { path: it.href, title: it.title, section: kind, reading: true, description: it.line,
    html: '<section id="z-list">' + backStrip(SITE, PATH[kind], W[kind]) + '<article class="z-art"><h1 tabindex="-1">' + esc(it.title) + "</h1>" + (it.line ? '<p class="s-lede">' + esc(it.line) + "</p>" : "") + '<p class="z-meta">' + meta + "</p>" + body + "</article>" +
      (a || b ? '<nav class="z-next">' + (a ? '<a href="' + attr(a.href) + '"><em>' + esc(W.prevPost) + "</em>" + esc(a.title) + "</a>" : "<span></span>") + (b ? '<a href="' + attr(b.href) + '"><em>' + esc(W.nextPost) + "</em>" + esc(b.title) + "</a>" : "") + "</nav>" : "") + "</section>" };
}

// one post, alone on its page
export function postPage(SITE, post) {
  const W = SITE.words, pub = SITE.published, k = pub.indexOf(post), newer = pub[k - 1], older = pub[k + 1];
  return { path: "/blog/" + post.id + "/", title: post.title, section: "blog", reading: true, view: true, description: post.teaser || "",
    html: '<section class="view" id="view-blog"><div id="blog-root"><article class="reader">' + backStrip(SITE, PATH.blog, W.back) + '<h1 tabindex="-1">' + esc(post.title) + '</h1><p class="meta"><span>' + niceDate(post.date) + "</span>" + (post.topic ? '<span class="s-topic">' + esc(post.topic) + "</span>" : "") + '</p><div class="body" id="post-body">' + md(post.body) + "</div>" +
      (older || newer ? '<p class="pager">' + (older ? '<a href="/blog/' + attr(older.id) + '/">' + esc(W.older) + " " + esc(older.title) + "</a>" : "<span></span>") + (newer ? '<a href="/blog/' + attr(newer.id) + '/">' + esc(W.newer) + " " + esc(newer.title) + "</a>" : "") + "</p>" : "") + "</article></div></section>" };
}

// about me: her description, her photo and her links, and what she is doing these days
export function aboutPage(SITE) {
  const W = SITE.words, top = '<h1 tabindex="-1">' + esc(W.aboutTitle || W.about || "") + "</h1>" + lede(SITE, "about");
  const src = SITE.photo && (SITE.look || {}).side !== "none" ? imgSrc(safeUrl(SITE.photo)) : "", nick = SITE.blueLine && SITE.blueLine.plain ? String(SITE.blueLine.plain) : "";
  const bio = SITE.intro.map(introPart).filter(Boolean);
  const links = SITE.links.map(linkHtml).join("") + (shown(SITE, "cv") ? '<a href="/cv/">' + esc(W.cv) + "</a>" : "") + (shown(SITE, "hello") && W.contact ? '<a href="/contact/">' + esc(W.contact) + "</a>" : "");
  const nowOn = shown(SITE, "now") && (SITE.now.length > 0 || !!W.rightNow);
  const now = nowOn ? '<section class="a-now" id="now"><h2 class="a-h" tabindex="-1">' + esc(W.now || "Now") + '</h2><dl class="n-list">' + SITE.now.map(n => "<div><dt>" + esc(n[0]) + "</dt><dd>" + rich(nice(n[1])) + "</dd></div>").join("") +
    (W.rightNow ? "<div><dt>" + esc(W.rightNow) + "</dt><dd data-clock>" + esc(SITE.clock.place) + "</dd></div>" : "") + "</dl>" +
    (SITE.updated ? '<p class="n-updated">' + esc(String(W.updated).replace("{month}", SITE.updated)) + "</p>" : "") + "</section>" : "";
  return { path: "/about/", title: W.aboutTitle || W.about, section: "about",
    html: '<section id="z-list">' + top + '<div class="a-page' + (src ? "" : " solo") + '"><div class="a-text">' + (SITE.what ? '<p class="a-role">' + esc(SITE.what) + "</p>" : "") +
      '<div class="s-bio">' + bio.map(p => p.marked ? '<h2 class="a-h">' + esc(p.head || p.text) + "</h2>" + (p.head && p.text ? "<p>" + rich(p.text) + "</p>" : "") : "<p>" + rich(p.text) + "</p>").join("") + "</div>" + (links ? '<p class="a-links">' + links + "</p>" : "") + now + "</div>" +
      (src ? '<figure class="s-photo"><span class="s-print"><span class="s-sheet"><canvas data-photo aria-hidden="true"></canvas><img src="' + attr(src) + '" alt="' + attr(String(W.photo).replace("{name}", SITE.name)) + '"></span></span>' + (nick ? '<figcaption><button type="button" class="s-nick" data-zdo="pop"><span id="blue-line">' + esc(nick) + "</span></button></figcaption>" : "") + "</figure>" : "") + "</div></section>" };
}

// bookmarks: a plain list. The title leads to the page. A video on YouTube or Vimeo can also play here, after a click.
const bLink = v => /^https?:\/\//i.test(String(v.href || "")) ? String(v.href) : "/bookmarks/";
export const bookmarkKind = (SITE, v) => String(v.kind || "").trim() || (playerOf(v.href) ? String(SITE.words.videoKind || "Video") : "");
export function bookmarksPage(SITE) {
  const W = SITE.words, kindOf = v => bookmarkKind(SITE, v);
  const list = SITE.bookmarks.map((v, i) => [v, i]).sort((a, b) => String(b[0].date || "").localeCompare(String(a[0].date || "")) || a[1] - b[1]).map(x => x[0]), kinds = [];
  list.forEach(v => { const k = kindOf(v); if (k && kinds.indexOf(k) < 0) kinds.push(k); });
  return { path: "/bookmarks/", title: W.bookmarksTitle || W.bookmarks, section: "bookmarks",
    html: '<section id="z-list"><h1 tabindex="-1">' + esc(W.bookmarksTitle || W.bookmarks || "") + "</h1>" + lede(SITE, "bookmarks") + (kinds.length > 1 ? chips(SITE, kinds) : "") +
      '<ol class="s-index b-list">' + list.map(v => {
        const play = playerOf(v.href), where = hostOf(v.href), meta = [kindOf(v), v.by, v.length].filter(Boolean).join(", ");
        return '<li class="b-card" data-kind="' + attr(kindOf(v)) + '"><div class="b-main"><a class="b-t" href="' + attr(bLink(v)) + '" target="_blank" rel="noopener">' + sTitle(v.title || "") + "</a>" + (meta ? '<p class="b-by">' + esc(meta) + "</p>" : "") + (v.why ? '<p class="b-why">' + rich(nice(v.why)) + "</p>" : "") + "</div>" +
          (play ? '<button type="button" class="b-go" data-zdo="play" data-src="' + attr(play) + '" data-title="' + attr(v.title || "") + '"><i></i><span>' + esc(W.play || "Play here") + "</span></button>"
            : where ? '<a class="b-go" href="' + attr(bLink(v)) + '" target="_blank" rel="noopener"><span>' + esc(where) + "</span></a>" : "") + "</li>";
      }).join("") + "</ol></section>" };
}

// contact: her line, her links, and a small form when she has said where it sends
export function contactPage(SITE, preview) {
  const W = SITE.words, to = String(SITE.contactTo || "").trim(), form = MAILTO.test(to) || /^https:\/\/\S+$/i.test(to) || !!preview;
  const box = (k, more) => "<label" + (k === "Text" ? ' class="s-wide"' : "") + "><span>" + esc(W["contact" + k] || "") + "</span>" + more + "</label>";
  return { path: "/contact/", title: W.contactTitle || W.contact, section: "contact",
    html: '<section id="z-list"><h1 tabindex="-1">' + esc(W.contactTitle || W.contact || "") + "</h1>" + lede(SITE, "contact") +
      '<section class="s-hi"><div class="s-hi-top' + (form ? "" : " solo") + '"><div>' + (SITE.hello ? "<p>" + esc(nice(SITE.hello)) + "</p>" : "") + (SITE.links.length ? '<p class="s-links">' + SITE.links.map(linkHtml).join("") + "</p>" : "") + "</div>" +
      (form ? '<form class="s-form" novalidate>' + box("Name", '<input name="name" autocomplete="name">') + box("Email", '<input name="email" type="email" autocomplete="email">') + box("Text", '<textarea name="message" rows="3"></textarea>') +
        '<input class="s-trap" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><p class="s-send"><button type="submit">' + esc(W.contactSend || "Send") + '</button><span class="s-form-msg" role="status"></span></p></form>' : "") + "</div></section></section>" };
}

// the CV. The programs stand in it, after Research. A part with nothing in it is left out.
export function cvPage(SITE) {
  const W = SITE.words, C = SITE.cv || {};
  const job = j => '<div class="job"><p><b>' + esc(j.title) + "</b>" + (j.sub ? ", " + esc(j.sub) : "") + "</p>" + (j.when ? '<p class="meta">' + esc(j.when) + "</p>" : "") + ((j.points || []).length ? '<ul class="dash">' + j.points.map(p => "<li>" + esc(p) + "</li>").join("") + "</ul>" : "") + "</div>";
  const sec = (title, inner, id) => '<section class="cv-sec"' + (id ? ' id="' + id + '"' : "") + "><h2>" + title + "</h2><div>" + inner + "</div></section>";
  const bullets = a => '<ul class="dash">' + a.map(s => "<li>" + s + "</li>").join("") + "</ul>";
  const prog = p => '<div class="job"><p><b>' + esc(p.name) + "</b>" + (p.host ? ", " + esc(p.host) : "") + "</p>" + (p.when ? '<p class="meta">' + esc(p.when) + "</p>" : "") + (p.text ? "<p>" + esc(p.text) + "</p>" : "") +
    (p.led && p.led[0] ? '<p class="led">' + esc(W.project) + ' <a href="' + attr(link(p.led[1])) + '">' + esc(p.led[0]) + "</a></p>" : "") + "</div>";
  const has = a => Array.isArray(a) && a.length > 0;
  return { path: "/cv/", title: W.cvTitle || W.cv, section: "cv", view: true,
    html: '<section class="view" id="view-cv"><h1 tabindex="-1">' + esc(W.cvTitle) + '</h1><div id="cv-root">' + (C.line ? '<p class="cv-id">' + esc(C.line) + "</p>" : "") + '<div class="shelf">' +
      (has(C.experience) ? sec(esc(W.experience), C.experience.map(job).join("")) : "") +
      (has(C.education) ? sec(esc(W.education), C.education.map(job).join("")) : "") +
      (has(SITE.research) ? sec(esc(W.cvResearch), bullets(SITE.research.map(p => '<a href="/research/' + attr(p.id) + '/">' + esc(p.title) + "</a>" + (/[.?!]$/.test(p.title) ? " " : ". ") + esc(stop(p.where || ""))))) : "") +
      (shown(SITE, "programs") ? SITE.programs.filter(g => has(g.items)).map((g, i) => sec(esc(g.group), g.items.map(prog).join(""), i ? "" : "programs")).join("") : "") +
      (has(C.service) ? sec(esc(W.service), bullets(C.service.map(esc))) : "") +
      (has(C.training) ? sec(esc(W.training), bullets(C.training.map(esc))) : "") +
      (has(C.skills) ? sec(esc(W.skills), C.skills.map(s => '<div class="job"><p><b>' + esc(s[0]) + "</b></p><p>" + esc(s[1]) + "</p></div>").join("")) : "") +
      (has(C.languages) ? sec(esc(W.languages), '<dl class="kv">' + C.languages.map(l => "<dt>" + esc(l[0]) + "</dt><dd>" + esc(l[1]) + "</dd>").join("") + "</dl>") : "") +
      "</div></div></section>" };
}

// a page that is not there
export function missingPage(SITE) {
  return { path: "/404.html", title: "Not found", section: "", html: '<section id="z-list"><h1 tabindex="-1">This page is not here.</h1><p class="z-lede">The link may be old, or the page may have moved. Try the search box, or start again from <a href="/">the home page</a>.</p></section>' };
}

// Two kinds of page: most stand inside the frame with the links (#z). A post and the CV stand beside it (view: true),
// because their styles were written for that place.
// every page of the site, for the feed and the checks
// Settings: an empty box. The editor fills it in the browser.
export function settingsPage(SITE) {
  return { path: "/settings/", title: SITE.words.write || "Settings", section: "", html: '<section class="view" id="view-write"><div id="write-root"></div></section>', view: true, desk: true };
}
export function allPages(SITE, preview) {
  prepare(SITE);
  const pages = [homePage(SITE)];
  ["research", "blog"].forEach(k => { if (shown(SITE, k)) pages.push(listPage(SITE, k)); });
  if (shown(SITE, "research")) SITE.postings.filter(p => p.kind === "research").forEach(p => pages.push(postingPage(SITE, p)));
  if (shown(SITE, "blog")) SITE.published.forEach(p => pages.push(postPage(SITE, p)));
  if (shown(SITE, "bookmarks") && SITE.bookmarks.length) pages.push(bookmarksPage(SITE));
  if (shown(SITE, "about")) pages.push(aboutPage(SITE));
  if (shown(SITE, "cv")) pages.push(cvPage(SITE));
  if (shown(SITE, "hello")) pages.push(contactPage(SITE, preview));
  pages.push(settingsPage(SITE));
  return pages;
}
