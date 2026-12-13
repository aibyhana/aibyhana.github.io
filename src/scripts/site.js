// What the pages do in the browser: the photo printed as dots, the clock, how long a text takes to read,
// the Copy button on code, footnotes, the filters, the video player and the contact form.
// The pages are plain HTML, built ahead of time. Without this script they still read fine.
import { useSite, readInk, applyInk, pickInk, flipInk, photoIs, dotPhoto, photoSoon } from "./ink.js";

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const attr = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const REDUCED = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
const MAILTO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// what the page was built with: the colours, the clock, a few labels
const told = () => { const holder = document.getElementById("site-data"); return holder ? JSON.parse(holder.textContent) : null; };
let SITE = told();
// anywhere but the real address counts as a preview: the contact form sends nothing there
const preview = !!SITE && (SITE.preview === true || (!!SITE.host && location.hostname !== SITE.host));

/* ---------- local time where she lives ---------- */
function tick() {
  const els = $$("[data-clock]"); if (!els.length) return;
  const c = SITE.clock, put = t => els.forEach(el => { el.textContent = t; });
  try {
    const parts = new Intl.DateTimeFormat("en-GB", { timeZone: c.zone, hour: "2-digit", minute: "2-digit", weekday: "short", hour12: false }).formatToParts(new Date());
    const get = t => (parts.find(p => p.type === t) || {}).value;
    const h = Number(get("hour")), wk = ["Sat", "Sun"].indexOf(get("weekday")) >= 0;
    const guess = h >= 23 || h < 6 ? c.asleep : h < 8 ? c.run : wk ? c.weekend : h >= 9 && h < 18 ? c.work : h >= 18 ? c.evening : c.morning;
    put((String(c.line).replace("{time}", get("hour") + ":" + get("minute")).replace("{place}", c.place) + " " + (guess || "")).trim().replace(/'/g, "’"));
  } catch (e) { put(c.place); }
}

/* ---------- a long text says how long it takes to read ---------- */
function longText(scope) {
  const art = scope && scope.querySelector(".z-art, .reader");
  if (!art) return;
  const body = art.querySelector(".s-body, .body"), meta = art.querySelector(".z-meta, .meta"), W = SITE.words;
  const count = body ? (body.textContent.match(/\S+/g) || []).length : 0;
  if (meta && count > 600 && !meta.querySelector(".s-min")) { const sp = document.createElement("span"); sp.className = "s-min"; sp.textContent = " · " + String(W.minutes || "{n} min read").replace("{n}", Math.max(1, Math.round(count / 230))); meta.appendChild(sp); }
}

/* ---------- clicks ---------- */
function onClick(e) {
  const t = e.target.closest ? e.target.closest("[data-zdo]") : null;
  if (!t) return;
  const what = t.dataset.zdo;
  if (what === "flip") flipInk();
  else if (what === "jump") {          // a line of the contents, or the number of a footnote
    const root = t.closest(".z-art, .reader, .c-preview") || document, to = root.querySelector('[id="' + t.dataset.id + '"]');
    if (to) { to.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" }); try { to.focus({ preventScroll: true }); } catch (err) { /* older browsers */ } }
  }
  else if (what === "copy") {          // the button on a block of code
    const box = t.closest("figure"), pre = box && box.querySelector("pre"), rows = pre ? pre.querySelectorAll(".l") : [], txt = rows.length ? Array.from(rows).map(r => r.textContent).join("\n") : pre ? pre.textContent : "";
    const done = () => { t.textContent = SITE.words.copied || "Copied"; setTimeout(() => { t.textContent = SITE.words.copy || "Copy"; }, 1400); };
    const old = () => { const a = document.createElement("textarea"); a.value = txt; a.style.position = "fixed"; a.style.opacity = "0"; document.body.appendChild(a); a.select(); try { if (document.execCommand("copy")) done(); } catch (err) { /* the text can still be marked by hand */ } a.remove(); };
    try { navigator.clipboard.writeText(txt).then(done, old); } catch (err) { old(); }
  }
  else if (what === "kind") {          // the filter on top of a list: one kind, or all
    const want = t.dataset.kind || "", box = t.parentNode, list = box.nextElementSibling;
    Array.from(box.querySelectorAll("button")).forEach(x => { x.classList.toggle("on", x === t); x.setAttribute("aria-pressed", x === t ? "true" : "false"); });
    if (list) Array.from(list.children).forEach(c => { c.hidden = !!want && c.dataset.kind !== want; });
  }
  else if (what === "play") {          // a video plays under its title. Until this click nothing is fetched from the video site.
    if (!/^https:\/\/(www\.youtube-nocookie\.com|player\.vimeo\.com)\//.test(t.dataset.src || "")) return;
    const f = document.createElement("iframe");
    f.src = t.dataset.src; f.title = t.dataset.title || ""; f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; f.allowFullscreen = true; f.referrerPolicy = "strict-origin-when-cross-origin";
    const box = document.createElement("div"); box.className = "v-frame"; box.appendChild(f);
    t.closest(".b-card").appendChild(box); t.remove();
  }
}

/* ---------- the contact form. It sends to the address she set: a form service gets the message in the background,
   an email address opens the visitor's own mail app with the message filled in. In a preview nothing is sent. ---------- */
async function onSubmit(e) {
  const f = e.target.closest ? e.target.closest(".s-form") : null;
  if (!f) return;
  e.preventDefault();
  const W = SITE.words, msg = f.querySelector(".s-form-msg"), btn = f.querySelector("button"), v = k => String(f.elements[k].value || "").trim();
  const say = (t, bad) => { msg.textContent = t || ""; msg.classList.toggle("bad", !!bad); };
  if (v("website")) return;          // a box no person can see was filled in: a robot
  if (!v("name") || !v("message") || !MAILTO.test(v("email"))) { say(W.contactNeed, true); return; }
  const to = String(SITE.contactTo || "").trim();
  if (preview) { say(W.contactDemo); return; }
  if (/^https:\/\/\S+$/i.test(to)) {
    const d = new FormData(); d.append("name", v("name")); d.append("email", v("email")); d.append("message", v("message"));
    btn.disabled = true; say(W.contactSending);
    try {
      const r = await fetch(to, { method: "POST", headers: { Accept: "application/json" }, body: d });
      if (!r.ok) throw new Error(String(r.status));
      f.reset(); say(W.contactSent);
    } catch (err) { say(W.contactFail, true); }
    btn.disabled = false;
    return;
  }
  if (!MAILTO.test(to)) return;
  const a = document.createElement("a");          // a link to her address, clicked for the visitor: their mail app opens with the message in it
  a.href = "mailto:" + to + "?subject=" + encodeURIComponent(String(W.contactSubject || "").replace("{name}", v("name"))) + "&body=" + encodeURIComponent(v("message") + "\n\n" + v("name") + "\n" + v("email"));
  a.hidden = true; document.body.appendChild(a); a.click(); a.remove();
  say(W.contactMail);
}

/* ---------- start ---------- */
// what belongs to the page that is showing
function page() {
  const pic = $("canvas[data-photo] + img"), L = SITE.look || {};
  const photoSrc = pic && !(L.photoAs ? L.photoAs === "plain" : L.photoDots === false) ? pic.getAttribute("src") : "";
  photoIs(photoSrc);
  applyInk(false);
  if (photoSrc) dotPhoto();
  tick();
  longText(document);
  if (location.hash && location.hash.length > 1) { const to = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (to) to.scrollIntoView({ block: "start" }); }
  // the Settings page: its editor is a large script, so it is only fetched there
  const desk = document.getElementById("write-root");
  if (desk && !desk.dataset.ready) import("./settings-host.js").then(m => m.start(SITE, preview));
  // the second brain: its search is fetched only on its pages
  if (document.querySelector("[data-brain]")) import("./brain.js").then(m => m.start());
}
if (SITE) {
  useSite(SITE); readInk();
  document.addEventListener("click", onClick);
  document.addEventListener("submit", onSubmit);
  document.addEventListener("change", e => { if (e.target.id === "z-ink") pickInk(e.target.value); });
  window.addEventListener("resize", photoSoon);
  setInterval(tick, 30000);
  page();
  // a preview that swaps pages without loading calls this. What it was built with may have changed by then.
  window.hanaPage = () => { SITE = told() || SITE; useSite(SITE); readInk(); page(); };
}
