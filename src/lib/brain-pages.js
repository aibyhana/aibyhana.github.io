// The pages of the second brain, as plain HTML in the same frame as the rest of the site:
// a note reads like a post, and a list of notes like the list of posts.
// Every function takes the site object and the brain from brain.js, and returns a page for the layout.
import { esc, attr, niceDate } from "./html.js";
import { renderNote, renderText, slug } from "./brain.js";

const HOME = "/brain/";
// How the second brain shows is hers to set, in Settings under Second brain, Options. It is kept in site.json under "brain".
// Every page asks for the options first. The names of the three stages of a note are among them.
let OPT = null;
function options(SITE) {
  const o = SITE.brain || {}, s = o.stages || {};
  return (OPT = { intro: o.intro, latest: Number(o.latest) > 0 ? Number(o.latest) : 8, edit: o.edit !== false,
    stages: { seed: s.seed || "A first thought", growing: s.growing || "Still growing", settled: s.settled || "Settled" } });
}
const STAGES = ["seed", "growing", "settled"];
// how far along a note is, in words: A first thought, Still growing, Settled
const stage = n => (STAGES.indexOf(n.status) >= 0 ? OPT.stages[n.status] : "");
const nameOf = SITE => SITE.words.brain || "Second brain";

/* ---------- pieces ---------- */
// a list of notes, set like the list of posts: the title, then the date, how far along it is and its topics, then a line about it
const rows = list => '<ul class="s-index">' + list.map(n =>
  '<li><a href="' + attr(n.href) + '"><b>' + esc(n.title) + "</b></a> (" + [niceDate(n.date), stage(n)].concat((n.topics || []).map(t => '<a href="' + attr(t.href) + '">' + esc(t.name) + "</a>")).filter(Boolean).join(", ") + ")" +
  (n.summary ? "<br>" + esc(n.summary) : "") + "</li>").join("") + "</ul>";
const commas = list => list.map(n => '<a href="' + attr(n.href) + '">' + esc(n.title) + "</a>").join(", ");
// the ways into the second brain, on its first page
const ways = B => "<p>" + ['<a href="' + HOME + 'notes/">All notes</a> (' + B.notes.length + ")", '<a href="' + HOME + 'topics/">Topics</a> (' + B.topics.length + ")", '<a href="' + HOME + 'about/">About</a>'].join(" | ") + "</p>";
const page = (B, at, path, title, html, more) => Object.assign({ path, title, section: "brain", brain: true, html: '<section id="z-list" class="sb" data-brain>' + html + "</section>" }, more || {});
const lede = t => (t ? "<p>" + esc(t) + "</p>" : "");

/* ---------- the pages ---------- */
// the overview: what this is, the ways in, what changed last, the topics
export function brainHome(SITE, B) {
  options(SITE);
  const name = nameOf(SITE), intro = OPT.intro != null ? OPT.intro : B.intro;
  return page(B, { page: "home" }, HOME, name,
    '<h1 tabindex="-1">' + esc(name) + "</h1>" + lede(intro) + ways(B) +
    "<h2>Changed last</h2>" + (B.notes.length ? rows(B.byDate.slice(0, OPT.latest)) : "<p>No notes yet.</p>") +
    (B.topics.length ? "<h2>Topics</h2><p>" + B.topics.map(t => '<a href="' + attr(t.href) + '">' + esc(t.name) + "</a> (" + t.notes.length + ")").join(" | ") + "</p>" : ""),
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
      list.map(n => '<li><a href="' + attr(n.href) + '">' + esc(n.title) + "</a>" + (stage(n) ? " (" + esc(stage(n)) + ")" : "") + "</li>").join("") + "</ul></section>").join("") + "</div>" +
    (B.wanted.length ? "<h2>Not written yet</h2><p>Notes that others point to. A good place to start when there is time to write.</p><ul>" +
      B.wanted.map(w => "<li>" + esc(w.name) + ", from " + w.from.map(n => '<a href="' + attr(n.href) + '">' + esc(n.title) + "</a>").join(", ") + "</li>").join("") + "</ul>" : ""));
}

// one note: where it stands, the text, then what links to it and what it links to.
export function brainNote(SITE, B, n) {
  options(SITE);
  const { html } = renderNote(n, B);
  const edit = OPT.edit && SITE.repo && n.path ? "https://github.com/" + SITE.repo + "/edit/main/public/" + n.path.split("/").map(encodeURIComponent).join("/") : "";
  // under it: the notes that link here with the words around the link, and the notes it links to
  const side = (n.back.length ? "<h2>Linked from</h2><ul>" + n.back.map(b => '<li><a href="' + attr(b.note.href) + '">' + esc(b.note.title) + "</a>: " + esc(b.words) + "</li>").join("") + "</ul>" : "") +
    (n.out.length ? "<h2>Links to</h2><ul>" + n.out.map(o => '<li><a href="' + attr(o.href) + '">' + esc(o.title) + "</a></li>").join("") + "</ul>" : "");
  return page(B, { page: "note", note: n.id }, n.href, n.title,
    '<article class="z-art sb-art"><p><a href="' + HOME + '">' + esc(nameOf(SITE)) + "</a>" +
    (n.topics && n.topics[0] ? ' / <a href="' + attr(n.topics[0].href) + '">' + esc(n.topics[0].name) + "</a>" : "") + "</p>" +
    '<h1 tabindex="-1">' + esc(n.title) + '</h1><p class="z-meta">' + ['<time datetime="' + attr(n.date) + '">' + niceDate(n.date) + "</time>", esc(stage(n))].concat(n.tags.map(t => '<a href="' + HOME + "topics/" + attr(slug(t)) + '/">#' + esc(t) + "</a>")).filter(Boolean).join(" · ") + "</p>" +
    '<div class="s-body">' + html + "</div>" +
    (edit ? '<p><a href="' + attr(edit) + '">Edit this note on GitHub</a></p>' : "") +
    side + "</article>",
    { description: n.summary });
}

// every topic with the notes under it
export function brainTopics(SITE, B) {
  options(SITE);
  const row = (name, href, list) => "<dt>" + (href ? '<a href="' + attr(href) + '">' + esc(name) + "</a>" : esc(name)) + " (" + list.length + ")</dt><dd>" + commas(list) + "</dd>";
  return page(B, { page: "topics" }, HOME + "topics/", "Topics",
    '<h1 tabindex="-1">Topics</h1>' + lede(B.topics.length + " topics. A note can stand under more than one.") +
    "<dl>" + B.topics.map(t => row(t.name, t.href, t.notes)).join("") + (B.loose.length ? row("No topic yet", "", B.loose) : "") + "</dl>");
}

// the notes of one topic
export function brainTopic(SITE, B, t) {
  options(SITE);
  const list = [...t.notes].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return page(B, { page: "topics", topic: t.id }, t.href, t.name,
    '<p><a href="' + HOME + 'topics/">Back to Topics</a></p><h1 tabindex="-1">' + esc(t.name) + "</h1>" +
    lede(list.length + (list.length === 1 ? " note" : " notes") + ", the one changed last on top.") + rows(list));
}

// search: the list of notes is fetched once, then every key press looks through it in the browser
export function brainSearch(SITE, B) {
  options(SITE);
  return page(B, { page: "search" }, HOME + "search/", "Search",
    '<h1 tabindex="-1">Search</h1><form role="search" onsubmit="return false"><label>Search the notes: ' +
    '<input id="sb-big" type="search" autocomplete="off" spellcheck="false" data-src="' + HOME + 'search.json"></label></form>' +
    '<p id="sb-count" aria-live="polite"></p><ul id="sb-results"></ul>' +
    '<noscript><p>Search needs JavaScript. The <a href="' + HOME + 'notes/">list of all notes</a> works without it.</p></noscript>');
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
