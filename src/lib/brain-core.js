// The second brain, the part that needs no files: it takes the text of the notes and works out how they hang together.
// Which note links to which, which notes link back, which topics there are, and which notes are mentioned but not written yet.
// It runs when the site is built (brain.js reads the files and hands them over) and in the browser, for Settings.
import { md } from "./markdown.js";
import { esc, attr } from "./html.js";

export const HOME = "/brain/";
// the topics of a note as small pills, each a link to its topic. They stand in the rows of notes, on the home page too.
export const tagPills = n => (n.topics && n.topics.length ? '<p class="sb-tags">' + n.topics.map(t => '<a href="' + attr(t.href) + '">' + esc(t.name) + "</a>").join("") + "</p>" : "");
// where the notes sit, written as the site serves them. In the repo they are one folder deeper, under public.
export const NOTES = "content/brain/notes/";
export const ABOUT = "content/brain/about.md";

// "Spaced repetition" -> "spaced-repetition". Letters of any alphabet are kept.
export const slug = s => String(s).normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "note";
// the id the formatter gives a heading, so a link can lead to a part of a note
const headingId = words => String(words).toLowerCase().replace(/[`*_=~\[\]()]/g, "").replace(/[^a-z0-9À-￿]+/g, "-").replace(/^-+|-+$/g, "") || "part";
// a title as the name of a file: without the signs a file name or a link between notes cannot hold
export const fileName = title => String(title).replace(/[\\/:*?"<>|#^\[\]]/g, " ").replace(/\s+/g, " ").trim().replace(/\.+$/, "");

// [[Note]], [[Note|other words]], [[Note#Heading]], and ![[picture.png]]
const LINK = () => /(!?)\[\[([^\]\n|#]+)(?:#([^\]\n|]+))?(?:\|([^\]\n]+))?\]\]/g;
// runs a change over the text of a note, but leaves code alone: a link written inside code is an example, not a link
function outsideCode(text, change) {
  let fence = false;
  return String(text).split("\n").map(line => {
    if (/^\s*(```|~~~)/.test(line)) { fence = !fence; return line; }
    if (fence) return line;
    return line.split(/(`[^`]*`)/).map((piece, i) => (i % 2 ? piece : change(piece))).join("");
  }).join("\n");
}
// the same text with the code taken out
function withoutCode(text) {
  let fence = false;
  return String(text).replace(/\r\n?/g, "\n").split("\n").map(line => {
    if (/^\s*(```|~~~)/.test(line)) { fence = !fence; return ""; }
    return fence ? "" : line.replace(/`[^`]*`/g, "");
  }).join("\n");
}
// a note as plain words, for search and for the line under a title
// marks of emphasis (** __ * ~~ and ==highlight==) are taken out of the words, but never out of `code`,
// so that nums[i] + nums[j] == target keeps its ==. A ==highlight== needs words right inside both pairs of =.
const unmark = (s, sp) => s.replace(/\*\*|__|\*|~~/g, sp).replace(/==(?=[^\s=])(.+?)(?<=[^\s=])==/g, "$1");
const unwrapCode = (s, f) => s.split(/(`[^`]*`)/g).map((part, i) => (i % 2 ? part.slice(1, -1) : f(part))).join("");
export function plain(text) {
  // code blocks go; a word in `code` keeps its word. Table rules, captions, ::: boxes and $ around maths go too.
  let fence = false;
  const kept = String(text).replace(/\r\n?/g, "\n").split("\n").map(line => {
    if (/^\s*(```|~~~)/.test(line)) { fence = !fence; return ""; }
    return fence ? "" : unwrapCode(line, part => unmark(part, " "));
  }).join("\n");
  return kept.replace(LINK(), (m, pic, to, part, words) => (pic ? "" : words || to))
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}>\s*\[!\w+\].*$/gm, "").replace(/^\s*\|?[\s:|-]*-{3,}[\s:|-]*$/gm, "").replace(/^\s*:::.*$/gm, "")
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.|:)\s+/gm, "").replace(/\$\$?([^$]+)\$\$?/g, "$1")
    .replace(/\|/g, " ").replace(/\s+/g, " ").trim();
}
// the line under a title in a list: the first paragraph of prose in a note, as plain words.
// Headings, tables, code, pictures, quotes and boxed notes are passed over. Code and maths keep their words.
export function firstWords(text) {
  const tex = x => x.replace(/\\le\b/g, "≤").replace(/\\ge\b/g, "≥").replace(/\\times\b/g, "×").replace(/\\cdot\b/g, "·")
    .replace(/\\[a-zA-Z]+/g, "").replace(/[{}^_]/g, "").replace(/\s+/g, " ").trim();
  const blocks = String(text || "").replace(/(```|~~~)[\s\S]*?\1/g, "").split(/\n\s*\n/);
  for (const b of blocks) {
    const t = b.trim();
    if (!t || /^(#{1,6}\s|\||:::|\$\$|>|!\[|-{3,}|\*{3,}|_{3,}|:\s|\[\^|<)/.test(t)) continue;
    const s = t.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(LINK(), (m, pic, to, part, words) => (pic ? "" : words || to))
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/^\s*([-*+]|\d+\.)\s+/gm, "")
      .split("\n").map(line => unwrapCode(line, part => unmark(part.replace(/\$([^$\n]+)\$/g, (m, x) => tex(x)), ""))).join("\n")
      .replace(/\s+/g, " ").trim();
    if (s) return s;
  }
  return "";
}
const cut = (s, n) => (s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, "") + "…");
// the notes a text links to, each once: [{ id, name }]. Pictures and links written inside code do not count.
export function linksOf(text) {
  const seen = new Set(), out = [];
  for (const m of withoutCode(text).matchAll(LINK())) {
    if (m[1]) continue;
    const name = m[2].trim(), id = slug(name);
    if (!seen.has(id)) { seen.add(id); out.push({ id, name }); }
  }
  return out;
}

// The lines between --- at the top of a file: "key: value", "key: [a, b]", or a key followed by "- item" lines.
export function front(text) {
  const lines = String(text || "").replace(/^﻿/, "").replace(/\r\n?/g, "\n").split("\n"), meta = {};
  if (lines[0].trim() !== "---") return { meta, body: lines.join("\n") };
  let i = 1, last = "";
  const bare = v => { v = v.trim(); return /^(".*"|'.*')$/.test(v) ? v.slice(1, -1) : v; };
  for (; i < lines.length && lines[i].trim() !== "---"; i++) {
    const item = /^\s*-\s+(.*)$/.exec(lines[i]), pair = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(lines[i]);
    if (item && last) { if (!Array.isArray(meta[last])) meta[last] = []; meta[last].push(bare(item[1])); }
    else if (pair) {
      last = pair[1];
      const v = pair[2].trim();
      meta[last] = /^\[.*\]$/.test(v) ? v.slice(1, -1).split(",").map(bare).filter(Boolean) : bare(v);
    }
  }
  return { meta, body: lines.slice(i + 1).join("\n").replace(/^\n+/, "") };
}
export const listOf = v => (Array.isArray(v) ? v : String(v || "").split(",")).map(t => String(t).trim().replace(/^#/, "")).filter(Boolean);
// the same, the other way round: a note as the text of its file. Lines that are empty are left out.
export function joinNote(meta, body) {
  const word = v => { v = String(v).replace(/\s*\n\s*/g, " ").trim(); return /^[\s"'#>|&*!%@`\[\]{},-]|:\s|\s#/.test(v) || /^(true|false|null|yes|no|~)$/i.test(v) ? JSON.stringify(v) : v; };
  const rows = Object.keys(meta).filter(k => meta[k] !== undefined && meta[k] !== null && meta[k] !== "" && !(Array.isArray(meta[k]) && !meta[k].length))
    .map(k => k + ": " + (Array.isArray(meta[k]) ? "[" + meta[k].map(x => String(x).replace(/[\[\],]/g, " ").trim()).join(", ") + "]" : meta[k] === true ? "true" : word(meta[k])));
  return (rows.length ? "---\n" + rows.join("\n") + "\n---\n\n" : "") + String(body || "").replace(/\r\n?/g, "\n").replace(/\s+$/, "") + "\n";
}

// files: [{ path, text, day }]. path is where the file sits, text what is in it, day the day it was last saved (used when the note names no date).
// about: the text of the About page of the second brain.
export function makeBrain(files, about) {
  const notes = [], taken = new Set();
  for (const f of files) {
    const { meta, body } = front(f.text);
    if (String(meta.draft) === "true") continue;
    const name = String(f.path).split("/").pop().replace(/\.md$/i, ""), id = slug(name);
    if (taken.has(id)) continue;                  // two files with one name: the first one stands
    taken.add(id);
    const day = /^\d{4}-\d{2}-\d{2}/.exec(String(meta.updated || meta.date || ""));
    const text = plain(body);
    notes.push({
      id, title: String(meta.title || name), href: HOME + "notes/" + id + "/", path: f.path,
      date: day ? day[0] : f.day || "",
      status: ["seed", "growing", "settled"].includes(meta.status) ? meta.status : "",
      tags: listOf(meta.tags), summary: String(meta.summary || "") || cut(firstWords(body) || text, 150), body, text,
      out: [], back: [],
    });
  }
  const byId = new Map(notes.map(n => [n.id, n]));

  // the links out of every note, and with them the links back
  const wanted = new Map();
  for (const n of notes) {
    const seen = new Set();
    for (const part of withoutCode(n.body).split(/\n\s*\n/)) {
      for (const m of part.matchAll(LINK())) {
        if (m[1]) continue;                       // a picture, not a link
        const name = m[2].trim(), id = slug(name), to = byId.get(id);
        if (!to) {
          const w = wanted.get(id) || { name, from: [] };
          if (!w.from.includes(n)) w.from.push(n);
          wanted.set(id, w);
          continue;
        }
        if (to === n || seen.has(id)) continue;
        seen.add(id);
        n.out.push(to);
        // the words around the link, so a link back says why it is there
        const words = plain(part), label = (m[4] || name).trim(), at = Math.max(0, words.indexOf(label));
        const from = Math.max(0, at - 90), piece = words.slice(from, at + label.length + 90);
        to.back.push({ note: n, words: (from > 0 ? "…" : "") + piece.trim() + (from + piece.length < words.length ? "…" : "") });
      }
    }
  }

  // The topics come from the tags. A tag with a slash in it, like "Code puzzles/neetcode-250", puts the topic (neetcode-250)
  // inside a main category (Code puzzles), as nested tags do in Obsidian. A note tagged with a category's name alone
  // stands in the category itself. A category has its own page, and lists every note of its topics.
  const topics = new Map(), cats = new Map();
  const parts = t => String(t).split("/").map(s => s.trim()).filter(Boolean);
  const catOf = name => { const id = slug(name); let c = cats.get(id); if (!c) cats.set(id, c = { id, name, href: HOME + "topics/" + id + "/", kind: "category", topics: [], own: [], notes: [] }); return c; };
  // first find every category, so a tag that is only a category's name can join it
  for (const n of notes) for (const t of n.tags) { const p = parts(t); if (p.length > 1) catOf(p[0]); }
  const add = (list, n) => { if (!list.includes(n)) list.push(n); };
  for (const n of notes) for (const t of n.tags) {
    const p = parts(t);
    if (!p.length) continue;
    let entry;
    if (p.length > 1) {
      const c = catOf(p[0]), name = p.slice(1).join(" / "), id = c.id + "/" + slug(name);
      let topic = topics.get(id);
      if (!topic) { topics.set(id, topic = { id, name, href: HOME + "topics/" + id + "/", notes: [], cat: c }); c.topics.push(topic); }
      add(topic.notes, n); add(c.notes, n);
      entry = { name, href: topic.href, cat: { name: c.name, href: c.href } };
    } else if (cats.has(slug(p[0]))) {
      const c = cats.get(slug(p[0]));
      add(c.own, n); add(c.notes, n);
      entry = { name: c.name, href: c.href };
    } else {
      const id = slug(p[0]);
      let topic = topics.get(id);
      if (!topic) topics.set(id, topic = { id, name: p[0], href: HOME + "topics/" + id + "/", notes: [] });
      add(topic.notes, n);
      entry = { name: p[0], href: topic.href };
    }
    (n.topics || (n.topics = [])).push(entry);
  }
  const byName = [...notes].sort((a, b) => a.title.localeCompare(b.title));
  const byCount = (a, b) => b.notes.length - a.notes.length || a.name.localeCompare(b.name);
  for (const t of topics.values()) t.notes.sort((a, b) => a.title.localeCompare(b.title));
  for (const c of cats.values()) { c.notes.sort((a, b) => a.title.localeCompare(b.title)); c.own.sort((a, b) => a.title.localeCompare(b.title)); c.topics.sort(byCount); }
  const ab = front(about || "");

  return {
    notes, byId, byName,
    byDate: [...notes].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.title.localeCompare(b.title))),
    topics: [...topics.values()].sort(byCount),
    categories: [...cats.values()].sort(byCount),
    // what stands at the top level: the categories, and the topics that are in none
    top: [...cats.values(), ...[...topics.values()].filter(t => !t.cat)].sort(byCount),
    // every page of a topic or a category, by its address under topics/
    topicById: new Map([...topics, ...cats]),
    loose: byName.filter(n => n.tags.length === 0),
    wanted: [...wanted.values()].sort((a, b) => b.from.length - a.from.length || a.name.localeCompare(b.name)),
    links: notes.reduce((sum, n) => sum + n.out.length, 0),
    intro: String(ab.meta.intro || ""), about: ab.body,
  };
}

// what the map of notes needs: a dot for each note, a line for each link. With `around`, only that note and its neighbours.
export function graphOf(brain, around) {
  let notes = brain.notes;
  if (around) { const near = new Set([around, ...around.out, ...around.back.map(b => b.note)]); notes = notes.filter(n => near.has(n)); }
  const inside = new Set(notes);
  const degree = n => new Set([...n.out, ...n.back.map(b => b.note)]).size;
  return {
    me: around ? around.id : "",
    nodes: notes.map(n => ({ id: n.id, t: n.title, u: n.href, n: degree(n) })),
    links: notes.flatMap(n => n.out.filter(to => inside.has(to)).map(to => ({ s: n.id, t: to.id }))),
  };
}

// Markdown as HTML, with the list of its headings. The site's own formatter does the work, so a note looks like a post.
// Before it runs, the links between notes are turned into ordinary links. A note that is not written yet is marked,
// and the largest heading a note uses becomes the largest one on the page.
// known says where a note is: (id) => its address, or nothing when there is no such note.
export function renderText(text, known) {
  const where = typeof known === "function" ? known : id => { const n = known.byId.get(id); return n ? n.href : ""; };
  let body = String(text || "").replace(/\r\n?/g, "\n"), top = 9;
  outsideCode(body, piece => { const h = /^(#{1,6})\s/.exec(piece); if (h) top = Math.min(top, h[1].length); return piece; });
  if (top > 1 && top < 9) body = outsideCode(body, piece => piece.replace(/^#{1,6}(?=\s)/, h => h.slice(top - 1)));
  body = outsideCode(body, piece => piece.replace(LINK(), (m, pic, to, part, words) => {
    if (pic) return "![" + (words || "").replace(/[\[\]]/g, "") + "](/content/brain/attachments/" + encodeURI(to.trim()) + ")";
    const href = where(slug(to)), label = (words || to).trim().replace(/[\[\]]/g, "");
    return href ? "[" + label + "](" + href + (part ? "#" + headingId(part.trim()) : "") + ")" : "\u0007" + label + "\u0007";
  }));
  const html = md(body).replace(/\u0007([^\u0007]*)\u0007/g, '<span class="sb-missing" title="Not written yet">$1</span>');
  const headings = [];
  html.replace(/<h([23]) id="([^"]+)"[^>]*>(.*?)<\/h\1>/g, (m, depth, id, inner) => { headings.push({ depth: Number(depth), id, text: inner.replace(/<[^>]+>/g, "") }); return m; });
  return { html, headings };
}
// a note as HTML. A first heading that only repeats the title is left out.
export const renderNote = (note, brain) =>
  renderText(note.body.replace(/^\s*#\s+(.+)\n/, (m, h) => (slug(h) === note.id || h.trim() === note.title ? "" : m)), brain);
