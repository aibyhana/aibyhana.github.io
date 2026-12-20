// The pages of the second brain, as HTML. They use the same frame, lists and text styles as the rest of the site,
// so a note looks like a post and a list of notes like the list of posts.
// Every function takes the site object and the brain from brain.js, and returns a page for the layout.
import { esc, attr, niceDate } from "./html.js";
import { renderNote, renderText, graphOf, slug, tagPills } from "./brain.js";

const HOME = "/brain/";
// How the second brain shows is hers to set, in Settings under Second brain, Options. It is kept in site.json under "brain".
// Every page asks for the options first. The names of the three stages of a note are among them.
let OPT = null;
function options(SITE) {
  const o = SITE.brain || {}, s = o.stages || {};
  // margins: the academic theme puts her research above the notes
  return (OPT = { margins: (SITE.look || {}).theme === "margins", nineties: !(SITE.look || {}).theme || ["nineties", "docs"].includes((SITE.look || {}).theme), research: Array.isArray(SITE.research) && SITE.research.length > 0, intro: o.intro, map: o.map === true, latest: Number(o.latest) > 0 ? Number(o.latest) : 8, edit: o.edit !== false,
    stages: { seed: s.seed || "A first thought", growing: s.growing || "Still growing", settled: s.settled || "Settled" } });
}
const MARK = { seed: "", growing: " reading", settled: " read" };
// how far along a note is: a ring, half a dot, a full dot. The same marks the reading list uses.
const stage = n => (n.status in MARK ? '<i class="s-dot' + MARK[n.status] + '" title="' + attr(OPT.stages[n.status]) + '"></i>' : "");
const nameOf = SITE => SITE.words.brain || "Second brain";
const data = o => JSON.stringify(o).replace(/</g, "\\u003c");

/* ---------- pieces ---------- */
// a list of notes, set like the list of posts: the date, the title, a line about it, and the note's topic under that.
// On a topic's own page the topic is left out, since every note there has it.
const rows = (list, here) => '<ol class="s-index s-log sb-rows">' + list.map(n =>
  '<li><a href="' + attr(n.href) + '"><span class="s-when"><time datetime="' + attr(n.date) + '">' + niceDate(n.date) + "</time>" +
  (n.topics && n.topics[0] && !(here && n.topics[0].href === here.href) ? '<span class="s-k">' + esc(n.topics[0].name) + "</span>" : "") + '</span><span><b class="s-t">' + stage(n) + "<span>" + esc(n.title) + "</span></b>" + (n.summary ? '<span class="s-l">' + esc(n.summary) + "</span>" : "") + "</span></a>" + tagPills(n) + "</li>").join("") + "</ol>";
// the map of notes. The drawing is made in the browser from the list given here.
const graph = (B, size, label, around) => '<figure class="sb-graph ' + size + '" data-graph aria-label="' + attr(label) + '"><script type="application/json">' + data(graphOf(B, around)) + "</script></figure>";
const head = (title, more, href) => '<div class="s-head"><h2>' + esc(title) + "</h2>" + (more ? '<a href="' + attr(href) + '">' + esc(more) + "</a>" : "") + "</div>";
const commas = list => list.map(n => '<a href="' + attr(n.href) + '">' + esc(n.title) + "</a>").join('<span class="sb-dot">, </span>');

// What stands in the column of links while you are in the second brain: a search box, its pages, and every topic with its notes.
// A topic is folded until you are in it: on its page, or on one of its notes.
function sub(B, at) {
  const margins = !!(OPT && OPT.margins);
  const link = (key, href, label, count) => '<li data-k="' + key + '"><a href="' + href + '"' + (at.page === key ? ' class="on" aria-current="page"' : "") + ">" + esc(label) + (count != null ? "<span>" + count + "</span>" : "") + "</a></li>";
  // a topic folds open to its notes; a category folds open to its topics (and any notes tagged with the category alone)
  const list = ns => "<ul>" + ns.map(n => '<li><a href="' + attr(n.href) + '"' + (n.id === at.note ? ' class="on" aria-current="page"' : "") + ">" + esc(n.title) + "</a></li>").join("") + "</ul>";
  // like the column of a documentation site, the folders on the way to the page you are on stand open
  const here = (id, ns) => at.topic === id || ns.some(n => n.id === at.note);
  const fold = (name, count, inner, cls, open) => "<details" + (cls ? ' class="' + cls + '"' : "") + (open ? " open" : "") + "><summary>" + esc(name) + "<span>" + count + "</span></summary>" + inner + "</details>";
  const groups = B.top.map(e => e.kind === "category"
    ? fold(e.name, e.notes.length, '<div class="sb-in">' + e.topics.map(t => fold(t.name, t.notes.length, list(t.notes), "", here(t.id, t.notes))).join("") + (e.own.length ? list(e.own) : "") + "</div>", "sb-cat", here(e.id, e.notes) || e.topics.some(t => at.topic === t.id))
    : fold(e.name, e.notes.length, list(e.notes), "", here(e.id, e.notes))).concat(B.loose.length ? [fold("No topic yet", B.loose.length, list(B.loose), "", B.loose.some(n => n.id === at.note))] : []);
  return '<div class="sb-nav" data-brain-nav>' +
    '<form class="sb-find" role="search" action="' + HOME + 'search/"><label class="s-sr" for="sb-q">Search the notes</label>' +
    '<input id="sb-q" name="q" type="search" autocomplete="off" spellcheck="false" placeholder="Search notes" data-src="' + HOME + 'search.json" data-all="' + HOME + 'search/">' +
    '<button type="button" class="sb-menu" id="sb-menu" aria-expanded="false" aria-controls="sb-links" hidden>Topics</button></form>' +
    '<div class="sb-found" id="sb-found" hidden></div>' +
    '<div class="sb-links" id="sb-links">' + (margins && OPT.research ? '<ul class="sb-work">' + link("research", "/research/", "Research") + "</ul>" : "") + "<ul>" +
    link("home", HOME, "Overview") + link("notes", HOME + "notes/", "All notes", B.notes.length) + link("topics", HOME + "topics/", "Topics", B.topics.length) +
    link("about", HOME + "about/", "About") + "</ul>" +
    groups.join("") +
    "</div></div>";
}
// the same column for pages outside the second brain that list its notes, like the home page
export const brainNav = (B, at, SITE) => { if (SITE) options(SITE); return sub(B, at || {}); };
const page = (B, at, path, title, html, more) => Object.assign({ path, title, section: "brain", brain: true, sub: sub(B, at), html: '<section id="z-list" class="sb" data-brain>' + html + "</section>" }, more || {});
const lede = t => (t ? '<p class="z-lede">' + esc(t) + "</p>" : "");

/* ---------- the pages ---------- */
// the overview: what this is, the map, what changed last, the topics
export function brainHome(SITE, B) {
  options(SITE);
  const name = nameOf(SITE), intro = OPT.intro != null ? OPT.intro : B.intro;
  return page(B, { page: "home" }, HOME, name,
    '<h1 tabindex="-1">' + esc(name) + "</h1>" + lede(intro) +
    (OPT.map && B.notes.length > 1 ? graph(B, "wide", "A map of how the notes link to each other") : "") +
    '<section class="s-sec">' + head("Changed last", B.notes.length ? "All " + B.notes.length + " notes" : "", HOME + "notes/") +
    (B.notes.length ? rows(B.byDate.slice(0, OPT.latest)) : "<p>No notes yet.</p>") + "</section>" +
    (B.top.length ? '<section class="s-sec">' + head("Topics", "See all", HOME + "topics/") + '<p class="sb-topics">' +
      B.top.map(t => '<a href="' + attr(t.href) + '">' + esc(t.name) + "<span>" + t.notes.length + "</span></a>").join("") + "</p></section>" : ""),
    { description: intro });
}

// every note from A to Z, like the index at the back of a book. Under it, what is mentioned but not written yet.
export function brainNotes(SITE, B) {
  options(SITE);
  const letters = new Map();
  for (const n of B.byName) {
    const first = (n.title.trim()[0] || "#").toUpperCase(), key = /\p{L}/u.test(first) ? first : "#";
    if (!letters.has(key)) letters.set(key, []);
    letters.get(key).push(n);
  }
  return page(B, { page: "notes" }, HOME + "notes/", "All notes",
    '<h1 tabindex="-1">All notes</h1>' + lede(B.notes.length + " notes, from A to Z.") +
    '<div class="sb-index">' + [...letters].map(([letter, list]) => "<section><h2>" + esc(letter) + "</h2><ul>" +
      list.map(n => '<li><a href="' + attr(n.href) + '">' + stage(n) + esc(n.title) + "</a></li>").join("") + "</ul></section>").join("") + "</div>" +
    '<p class="sb-key"><span><i class="s-dot"></i>' + esc(OPT.stages.seed) + '</span><span><i class="s-dot reading"></i>' + esc(OPT.stages.growing) + '</span><span><i class="s-dot read"></i>' + esc(OPT.stages.settled) + "</span></p>" +
    (B.wanted.length ? '<section class="s-sec">' + head("Not written yet") + '<p class="sb-note-line">Notes that others point to. A good place to start when there is time to write.</p><ul class="sb-wanted">' +
      B.wanted.map(w => '<li><span class="sb-missing">' + esc(w.name) + '</span><span>from ' + w.from.map(n => '<a href="' + attr(n.href) + '">' + esc(n.title) + "</a>").join(", ") + "</span></li>").join("") + "</ul></section>" : ""));
}

// one note. Beside it: its headings, the notes that link here with the words around the link, the notes it links to, and a small map.
export function brainNote(SITE, B, n) {
  options(SITE);
  const { html, headings } = renderNote(n, B), linked = n.back.length + n.out.length > 0;
  const edit = OPT.edit && SITE.repo && n.path ? "https://github.com/" + SITE.repo + "/edit/main/public/" + n.path.split("/").map(encodeURIComponent).join("/") : "";
  const side = (headings.length > 1 ? '<details class="s-toc" open><summary>' + esc(SITE.words.contents || "Contents") + "</summary><ol>" +
      headings.map(h => "<li" + (h.depth === 3 ? ' class="s-sub"' : "") + '><button type="button" data-zdo="jump" data-id="' + attr(h.id) + '">' + h.text + "</button></li>").join("") + "</ol></details>" : "") +
    (n.back.length ? "<section><h2>Linked from</h2><ul>" + n.back.map(b => '<li><a href="' + attr(b.note.href) + '">' + esc(b.note.title) + "</a><span>" + esc(b.words) + "</span></li>").join("") + "</ul></section>" : "") +
    (n.out.length ? "<section><h2>Links to</h2><ul>" + n.out.map(o => '<li><a href="' + attr(o.href) + '">' + esc(o.title) + "</a></li>").join("") + "</ul></section>" : "") +
    (linked ? graph(B, "local", "A map of the notes around " + n.title, n) : "");
  return page(B, { page: "note", note: n.id }, n.href, n.title,
    '<article class="z-art sb-art"><p class="sb-crumb"><a href="' + HOME + '">' + esc(nameOf(SITE)) + "</a>" +
    (n.topics && n.topics[0] ? (n.topics[0].cat ? '<span> / </span><a href="' + attr(n.topics[0].cat.href) + '">' + esc(n.topics[0].cat.name) + "</a>" : "") +
      '<span> / </span><a href="' + attr(n.topics[0].href) + '">' + esc(n.topics[0].name) + "</a>" : "") + "</p>" +
    '<h1 tabindex="-1">' + esc(n.title) + '</h1><p class="z-meta"><span><time datetime="' + attr(n.date) + '">' + niceDate(n.date) + "</time></span>" +
    (n.status in MARK ? "<span>" + stage(n) + esc(OPT.stages[n.status]) + "</span>" : "") +
    (n.topics || []).map(t => '<span><a href="' + attr(t.href) + '">#' + esc(t.name) + "</a></span>").join("") + "</p>" +
    '<div class="s-body">' + html + "</div>" +
    (edit ? '<p class="sb-end"><a href="' + attr(edit) + '">Edit this note on GitHub</a></p>' : "") +
    (side ? '<aside class="s-side sb-side" aria-label="About this note"><div>' + side + "</div></aside>" : "") + "</article>",
    { description: n.summary });
}

// every topic with the notes under it
export function brainTopics(SITE, B) {
  options(SITE);
  const row = (name, href, list) => "<div><dt>" + (href ? '<a href="' + attr(href) + '">' + esc(name) + "</a>" : esc(name)) + "<span>" + list.length + "</span></dt><dd>" + commas(list) + "</dd></div>";
  // a category's row lists its topics, each with how many notes it has
  const catRow = c => "<div><dt>" + '<a href="' + attr(c.href) + '">' + esc(c.name) + "</a><span>" + c.notes.length + "</span></dt><dd>" +
    c.topics.map(t => '<a href="' + attr(t.href) + '">' + esc(t.name) + '</a><span class="sb-n">' + t.notes.length + "</span>").join('<span class="sb-dot">, </span>') + "</dd></div>";
  const nc = B.categories.length;
  return page(B, { page: "topics" }, HOME + "topics/", "Topics",
    '<h1 tabindex="-1">Topics</h1>' + lede(B.topics.length + (B.topics.length === 1 ? " topic" : " topics") + (nc ? " and " + nc + (nc === 1 ? " main category" : " main categories") : "") + ". A note can stand under more than one.") +
    '<dl class="sb-by">' + B.top.map(e => e.kind === "category" ? catRow(e) : row(e.name, e.href, e.notes)).join("") + (B.loose.length ? row("No topic yet", "", B.loose) : "") + "</dl>");
}

// the notes of one topic
export function brainTopic(SITE, B, t) {
  options(SITE);
  const list = [...t.notes].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const notes = n => n + (n === 1 ? " note" : " notes");
  // a main category: its topics first, then every note under it.
  // In 90s HTML it shows only its topics, as folders to open one at a time, and any notes filed under the category itself
  if (t.kind === "category" && OPT.nineties) {
    const k = t.topics.length, own = [...(t.own || [])].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    return page(B, { page: "topics", topic: t.id }, t.href, t.name,
      '<p class="z-crumb sb-up"><a href="' + HOME + 'topics/">Topics</a></p><h1 tabindex="-1">' + esc(t.name) + "</h1>" +
      lede(notes(list.length) + " in " + k + (k === 1 ? " topic" : " topics") + ".") +
      (k ? '<ul class="g-folders g-in">' + t.topics.map(x => '<li><a href="' + attr(x.href) + '"><i class="g-folder" aria-hidden="true"></i><span>' + esc(x.name) + "</span><small>" + esc(notes(x.notes.length)) + "</small></a></li>").join("") + "</ul>" : "") +
      (own.length ? rows(own) : ""));
  }
  if (t.kind === "category") {
    const k = t.topics.length;
    return page(B, { page: "topics", topic: t.id }, t.href, t.name,
      '<p class="z-crumb sb-up"><a href="' + HOME + 'topics/">Topics</a></p><h1 tabindex="-1">' + esc(t.name) + "</h1>" +
      lede(notes(list.length) + " in " + k + (k === 1 ? " topic" : " topics") + ", the one changed last on top.") +
      (k ? '<p class="sb-topics">' + t.topics.map(x => '<a href="' + attr(x.href) + '">' + esc(x.name) + "<span>" + x.notes.length + "</span></a>").join("") + "</p>" : "") + rows(list));
  }
  return page(B, { page: "topics", topic: t.id }, t.href, t.name,
    '<p class="z-crumb sb-up"><a href="' + HOME + 'topics/">Topics</a>' + (t.cat ? '<span> / </span><a href="' + attr(t.cat.href) + '">' + esc(t.cat.name) + "</a>" : "") + "</p>" +
    '<h1 tabindex="-1">' + esc(t.name) + "</h1>" +
    lede(notes(list.length) + ", the one changed last on top.") + rows(list, t));
}

// the whole map
export function brainGraph(SITE, B) {
  options(SITE);
  const alone = B.byName.filter(n => n.out.length + n.back.length === 0);
  return page(B, { page: "graph" }, HOME + "graph/", "Graph",
    '<h1 tabindex="-1">Graph</h1>' + lede("Each dot is a note, and a line between two dots means one of them links to the other. A bigger dot has more links. Point at a dot to see its neighbours, and click it to open the note.") +
    graph(B, "full", "A map of how the notes link to each other") +
    (alone.length ? '<p class="sb-note-line">Not linked to anything yet: ' + commas(alone) + (/[.!?]$/.test(alone[alone.length - 1].title || "") ? "" : ".") + "</p>" : ""));
}

// search: the list of notes is fetched once, then every key press looks through it in the browser
export function brainSearch(SITE, B) {
  options(SITE);
  return page(B, { page: "search" }, HOME + "search/", "Search",
    '<h1 tabindex="-1">Search</h1><form class="sb-search" role="search" onsubmit="return false"><label class="s-sr" for="sb-big">Search the notes</label>' +
    '<input id="sb-big" type="search" autocomplete="off" spellcheck="false" placeholder="A word or two" data-src="' + HOME + 'search.json"></form>' +
    '<p class="sb-note-line" id="sb-count" aria-live="polite"></p><ol class="s-index s-log sb-rows" id="sb-results"></ol>' +
    '<noscript><p class="sb-note-line">Search needs JavaScript. The <a href="' + HOME + 'notes/">list of all notes</a> works without it.</p></noscript>');
}
// what search looks through: the title, the topics and the words of every note
export const searchList = B => B.byName.map(n => ({ t: n.title, u: n.href, g: n.tags, h: (n.topics || []).map(t => t.href), d: niceDate(n.date), x: n.text }));

// about the second brain: a page of its own, written in content/brain/about.md. Links to notes work in it.
export function brainAbout(SITE, B) {
  options(SITE);
  let title = "About", text = B.about.replace(/^\s*#\s+(.+)\n/, (m, h) => { title = h.trim(); return ""; });
  return page(B, { page: "about" }, HOME + "about/", title,
    '<article class="z-art sb-art"><h1 tabindex="-1">' + esc(title) + "</h1>" +
    (text.trim() ? '<div class="s-body">' + renderText(text, B).html + "</div>" : "<p>Nothing here yet.</p>") + "</article>");
}
