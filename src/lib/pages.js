// The pages of the site, as HTML. Every function here takes the site object from model.js and returns text.
// Nothing here touches files or the browser, so the same code builds the site and draws previews.
import { esc, attr, niceDate, stop, safeUrl, hostOf, playerOf, longDate } from "./html.js";
import { FIG } from "./figures.js";
import { PX, px } from "./pixel.js";
import { md, setup } from "./markdown.js";
import { link, imgSrc } from "./model.js";
import { tagPills, HOME, firstWords } from "./brain-core.js";
import { deskScene, pixelDie, pickHtml } from "./scene.js";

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
// pick a note: the pool the die (or, in the enterprise theme, Shuffle) picks from, and the note for the day the site was built.
// Each note shows its first lines of prose, or, for a note that is only a solution, the first lines of its code
function pickBox(SITE, brain, ent) {
  const W = SITE.words;
  const codeOf = body => { const m = String(body || "").match(/(```|~~~)[^\n]*\n([\s\S]*?)\1/); return m ? m[2].split("\n").filter(l => l.trim() && !/^\s*(#|\/\/)/.test(l)).slice(0, 4).map(l => l.replace(/\s+$/, "").slice(0, 64)).join("\n") : ""; };
  const pool = brain.notes.map(n => { const l = n.summary && firstWords(n.body) ? n.summary : ""; return { t: n.title, h: n.href, l, c: l ? "" : codeOf(n.body), k: n.topics && n.topics[0] ? n.topics[0].name : "" }; });
  const today = pool[Math.floor(Date.now() / 86400000) % pool.length];
  const button = ent ? '<button class="h-roll" id="h-roll" type="button">' + esc(W.shuffle || "Shuffle") + "</button>"
    : '<button class="h-roll" id="h-roll" type="button" title="Roll for another note">' + pixelDie() + "<span>Roll</span></button>";
  return '<section class="s-sec h-pick"><div class="s-head"><h2>' + esc(ent ? W.randomNote || "Random note" : W.pickNote || "Pick a note") + "</h2></div>" +
    '<div class="h-pickbox">' + (ent ? "" : button) + '<div class="h-picked" id="h-picked" aria-live="polite">' + pickHtml(today) + "</div>" + (ent ? button : "") + "</div>" +
    '<script type="application/json" id="h-notes">' + JSON.stringify(pool).replace(/</g, "\\u003c") + "</script></section>";
}

// brain is the second brain, as brain.js reads it. Without it, in a preview, those parts are left out.
// The theme (Settings, Appearance) decides the top of the page and how the notes are laid out:
// 90s HTML has her desk in pixels, a bulleted list and pixel folders; Enterprise has a title with a search field, a table and tiles.
export function homePage(SITE, brain) {
  const W = SITE.words, LATEST = 5, ent = SITE.look.theme === "enterprise";
  const many = (k, one, more) => k + " " + (k === 1 ? one : more);
  const hasBrain = shown(SITE, "brain") && brain && brain.byDate.length;
  let html;
  if (ent) {
    // a band across the top: the name, large, a search field that leads to the search page, and the topics as tags
    html = '<div class="e-lead"><h1 class="e-title" tabindex="-1">' + esc(nice(SITE.what || SITE.name)) + "</h1>" +
      (hasBrain ? '<form class="e-search" role="search" action="' + attr(HOME + "search/") + '"><label class="vh" for="e-q">' + esc(W.searchNotes || "Search the notes") + "</label>" +
        '<input id="e-q" name="q" type="search" autocomplete="off" spellcheck="false" placeholder="' + attr(W.searchHint || "Search notes") + '"><button type="submit">' + esc(W.search || "Search") + "</button></form>" +
        '<ul class="e-tags">' + brain.top.map(e => '<li><a class="e-tag" href="' + attr(e.href) + '">' + esc(e.name) + "<span>" + e.notes.length + "</span></a></li>").join("") + "</ul>" : "") + "</div>";
  } else {
    // on top, her desk in pixels (lib/scene.js); then her line from Settings, if she has one (without one the heading is only there for screen readers)
    html = '<div class="h-scene">' + deskScene() + "</div>" +
      '<h1 class="h-what' + (SITE.what ? "" : " vh") + '" tabindex="-1">' + esc(nice(SITE.what || SITE.name)) + "</h1>";
  }
  if (hasBrain) {
    const home = HOME;
    const latest = brain.byDate.slice(0, LATEST).map(n => ({ href: n.href, date: n.date, title: n.title, line: n.summary, topic: n.topics && n.topics[0] ? n.topics[0].name : "" }));
    const head = (h, href, more) => '<div class="s-head"><h2>' + esc(h) + "</h2>" + (href ? '<a href="' + attr(href) + '">' + esc(more) + "</a>" : "") + "</div>";
    if (ent) {
      // what's new, as a table: the note, its topic and the day
      html += '<section class="s-sec">' + head(W.latestNotes || "What's new", home + "notes/", W.allNotes || "All notes") +
        '<table class="e-table"><thead><tr><th scope="col">Note</th><th scope="col">Topic</th><th scope="col">Updated</th></tr></thead><tbody>' +
        latest.map(n => '<tr><td><a href="' + attr(n.href) + '">' + esc(n.title) + "</a></td><td>" + (n.topic ? '<span class="e-tag e-tag-s">' + esc(n.topic) + "</span>" : "") + "</td><td><time>" + esc(niceDate(n.date)) + "</time></td></tr>").join("") +
        "</tbody></table></section>";
      // the topics, as flat tiles: the name, how many notes, and what is inside
      if (brain.top.length) html += '<section class="s-sec">' + head(W.topicsHead || "Topics", home + "topics/", W.allTopics || "All topics") +
        '<ul class="e-tiles">' + brain.top.map(e => '<li><a class="e-tile" href="' + attr(e.href) + '"><b>' + esc(e.name) + "</b><small>" + esc(many(e.notes.length, "note", "notes")) + "</small>" +
          (e.topics && e.topics.length ? "<span>" + esc(e.topics.map(t => t.name).join(", ")) + "</span>" : "") + "</a></li>").join("") + "</ul></section>";
      html += pickBox(SITE, brain, true);
    } else {
      html += '<section class="s-sec">' + head(W.latestNotes || "What's new", home + "notes/", W.allNotes || "All notes") + sLog(latest) + "</section>";
      html += pickBox(SITE, brain, false);
      if (brain.top.length) html += '<section class="s-sec">' + head(W.topicsHead || "Topics", home + "topics/", W.allTopics || "All topics") +
        // each topic is a little folder, with how many notes are in it
        '<ul class="g-folders">' + brain.top.map(e => '<li><a href="' + attr(e.href) + '"><i class="g-folder" aria-hidden="true"></i><span>' + esc(e.name) + '</span><small>' + esc(many(e.notes.length, "note", "notes")) + "</small></a></li>").join("") + "</ul></section>";
    }
  }
  if (shown(SITE, "blog")) {
    const posts = of(SITE, "blog");
    if (posts.length) html += '<section class="s-sec"><div class="s-head"><h2>' + esc(W.blog || "Blog") + '</h2><a href="' + attr(PATH.blog) + '">' + esc(W.allPosts || "All posts") + "</a></div>" + sLog(posts.slice(0, LATEST)) + "</section>";
  }
  if (!html.includes("s-log") && !html.includes("e-table")) html += "<p>" + esc(W.nothingYet || "Nothing here yet.") + "</p>";
  return { path: "/", title: SITE.title || SITE.name, section: "", home: true, html: '<section id="z-home"' + (ent ? ' class="e-home"' : "") + ">" + html + "</section>" };
}

// a page that lists things: Research, Blog
export function listPage(SITE, kind) {
  const W = SITE.words, list = of(SITE, kind), none = "<p>" + esc(W.nothingYet) + "</p>";
  let body;
  if (kind === "research") body = list.length ? sCards(list) : none;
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
  const bio = SITE.intro.map(t => String(t || "").replace(/\s*\{blue\}/, "")).filter(Boolean);
  const links = SITE.links.map(linkHtml).join("") + (shown(SITE, "cv") ? '<a href="/cv/">' + esc(W.cv) + "</a>" : "") + (shown(SITE, "hello") && W.contact ? '<a href="/contact/">' + esc(W.contact) + "</a>" : "");
  const nowOn = shown(SITE, "now") && (SITE.now.length > 0 || !!W.rightNow);
  const now = nowOn ? '<section class="a-now" id="now"><h2 class="a-h" tabindex="-1">' + esc(W.now || "Now") + '</h2><dl class="n-list">' + SITE.now.map(n => "<div><dt>" + esc(n[0]) + "</dt><dd>" + rich(nice(n[1])) + "</dd></div>").join("") +
    (W.rightNow ? "<div><dt>" + esc(W.rightNow) + "</dt><dd data-clock>" + esc(SITE.clock.place) + "</dd></div>" : "") + "</dl>" +
    (SITE.updated ? '<p class="n-updated">' + esc(String(W.updated).replace("{month}", SITE.updated)) + "</p>" : "") + "</section>" : "";
  return { path: "/about/", title: W.aboutTitle || W.about, section: "about",
    html: '<section id="z-list">' + top + '<div class="a-page' + (src ? "" : " solo") + '"><div class="a-text">' + (SITE.what ? '<p class="a-role">' + esc(SITE.what) + "</p>" : "") +
      '<div class="s-bio">' + bio.map(t => "<p>" + rich(t) + "</p>").join("") + "</div>" + (links ? '<p class="a-links">' + links + "</p>" : "") + now + "</div>" +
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
