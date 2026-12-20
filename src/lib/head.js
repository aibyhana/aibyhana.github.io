// What stands in the head of every page, and what the script in the browser is told.
import { attr } from "./html.js";

// the icon in the browser tab: a yellow pixel star. It is public/favicon.svg,
// with favicon.ico and apple-touch-icon.png beside it for browsers and phones that take no SVG.
// A browser keeps an icon it has seen for a long time. A new V makes it fetch the icon again: change V when the icon changes.
const V = "star-1";
const ICON = '<link rel="icon" href="/favicon.ico?v=' + V + '" sizes="32x32"><link rel="icon" type="image/svg+xml" href="/favicon.svg?v=' + V + '"><link rel="apple-touch-icon" href="/apple-touch-icon.png?v=' + V + '">';

// where the font of the site comes from. The font for code (IBM Plex Mono), Literata and Nunito are kept on the site itself
// (public/fonts, with their licences), so they need nothing from elsewhere; the other choices in Settings come from Google Fonts.
export const fontHref = f => (f.css ? "https://fonts.googleapis.com/css2?family=" + f.css + "&display=swap" : "");

// Google and Bing answer with AI from what their normal search has read, so robots.txt cannot keep them out.
// These tags ask instead. For Google the price is that it shows no preview text under the link. Set in Settings, under Pages.
export function aiTags(SITE) {
  const k = SITE.keepOut || {};
  return (k.google ? '<meta name="googlebot" content="nosnippet">' : "") + (k.bing ? '<meta name="bingbot" content="noarchive">' : "");
}

// the description, the icon, the feed, the fonts, the look
export function headHtml(SITE, page, FONTS) {
  const f = FONTS[SITE.look.font] || FONTS.karla, about = page.description || (SITE.name + (SITE.what ? ". " + SITE.what : ""));
  return '<meta name="description" content="' + attr(about) + '">' + (page.desk ? '<meta name="robots" content="noindex">' : "") + aiTags(SITE) + ICON +
    '<link rel="alternate" type="application/rss+xml" title="' + attr(SITE.name) + '" href="/feed.xml">' +
    (f.css ? '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>' +
      '<link rel="stylesheet" id="site-font" href="' + attr(fontHref(f)) + '">' : "");          // the site's own styles come from src/styles, through the layout
}
// the title in the browser tab
export const tabTitle = (SITE, page) => page.home || !page.title ? (SITE.title || SITE.name) : page.title + " | " + (SITE.words.brand || SITE.name);
// the classes of the page as a whole
export const rootClass = (SITE, page) => [page.reading ? "reading" : "", page.home ? "at-home" : "", page.desk ? "in-desk" : "", SITE.look.theme === "enterprise" ? "t-ent" : SITE.look.theme === "mono" ? "t-mono" : SITE.look.theme === "modern" ? "t-modern" : SITE.look.theme === "margins" ? "t-margins" : SITE.look.theme === "docs" ? "t-90s t-docs" : "t-90s", SITE.look.flipped || SITE.inks[0].dark ? "neg" : "", SITE.inks[0].stars ? "stars" : ""].filter(Boolean).join(" ");
// the colours and the font, set on the page itself so it never shows in the wrong ones first
export function rootStyle(SITE, FONTS) {
  const f = FONTS[SITE.look.font] || FONTS.karla, k = SITE.inks[0];
  const v = ["--a:" + k.ink, "--b:" + (k.paper || SITE.look.paper), "--pop:" + (SITE.look.pop || "#ffe45c"), "--font:" + f.stack, "--fs:" + f.size, "--fk:" + (f.scale || 1)];          // --fk: how much larger a font is set, so its small letters are as tall as the others' 
  SITE.inks.filter(x => !x.dark).slice(1, 7).forEach((x, i) => v.push("--c" + (i + 1) + ":" + x.ink));          // her own named colours are the palette
  return v.join(";");
}
// runs before the page shows: a visitor who picked another ink or the dark page sees it at once
export function earlyScript(SITE) {
  return "try{var s=JSON.parse(localStorage.getItem('ink')||'null'),k=" + JSON.stringify(SITE.inks.map(x => ({ name: x.name, ink: x.ink, paper: x.paper || "" }))).replace(/</g, "\\u003c") +
    ",r=document.documentElement;if(s&&s.first===k[0].name){for(var i=0;i<k.length;i++)if(k[i].name===s.name){r.style.setProperty('--a',k[i].ink);if(k[i].paper)r.style.setProperty('--b',k[i].paper);}r.classList.toggle('neg',!!s.neg);}}catch(e){}";
}
// what the script in the browser needs to know: the colours, the clock, a few labels, where the form sends
export function clientData(SITE, extra) {
  const W = SITE.words, pick = keys => { const o = {}; keys.forEach(k => { o[k] = W[k]; }); return o; };
  let host = ""; try { host = new URL(SITE.url).hostname; } catch (e) { /* no address set: every place counts as the real one */ }
  const data = Object.assign({ name: SITE.name, host: host, inks: SITE.inks, look: SITE.look, clock: SITE.clock, robot: SITE.robot, blueLine: SITE.blueLine, contactTo: String(SITE.contactTo || "").trim(),
    words: pick(["contents", "minutes", "smaller", "larger", "copy", "copied", "contactSending", "contactSent", "contactMail", "contactFail", "contactNeed", "contactDemo", "contactSubject"]) }, extra || {});
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
// the same for one page. Settings also gets the list of posts the site was built with: its demo starts from it.
export function pageData(SITE, page, extra) {
  const posts = page && page.desk ? { posts: SITE.posts.map(p => { const e = { id: p.id, title: p.title, date: p.date, draft: !!p.draft, teaser: p.teaser || "", words: p.words || 0 }; if (p.topic) e.topic = p.topic; return e; }) } : {};
  return clientData(SITE, Object.assign(posts, extra || {}));
}
