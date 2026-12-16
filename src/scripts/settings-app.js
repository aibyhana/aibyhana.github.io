// Settings: the page where the site is edited. It lives at /settings/ and is meant for its owner alone.
//
// It edits the files in public/content. Signed in, every save is one commit to GitHub, made with a token that
// stays in this browser. GitHub then builds the site again, which takes a minute or two.
// Not signed in, on the real address, it shows the sign-in box and nothing else.
// In a preview it is a demo: changes last until the page is reloaded.
//
// B is what the page hands over: small helpers, the content as the site reads it, and reload().
import { liveText } from "./live-editor.js";

export function install(B) {
  const $ = B.$, $$ = B.$$, esc = B.esc, px = B.px;
  const el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
  const wait = ms => new Promise(ok => setTimeout(ok, ms));

  /* ---------- sprites: a plant for each day you wrote. It gets bigger as the streak gets longer. ---------- */
  Object.assign(B.PX, {
    grow1: ["..##.##..", "...###...", "....#....", "....#...."],
    grow2: ["..##.##..", "...###...", "....#....", ".##.#.##.", "..#####..", "....#....", "....#...."],
    grow3: ["...###...", "..#####..", "...###...", "....#....", ".##.#.##.", "..#####..", "....#....", "##..#..##", ".#######.", "....#....", "....#...."],
    grow4: ["....#....", "...###...", "...###...", "....#....", ".##.#.##.", "..#####..", "....#....", "##..#..##", ".#######.", "....#....", "....#....", "....#...."],
    grow5: ["...###...", "..#####..", ".###.###.", "..#####..", "...###...", "....#....", ".##.#.##.", "..#####..", "....#....", "##..#..##", ".#######.", "....#....", "....#...."],
    here: ["#####", ".###.", "..#..", ".....", "....."],
    here_b: [".....", "#####", ".###.", "..#..", "....."],
    words: ["#########", "#...#...#", "....#....", "....#....", "....#....", "....#....", "....#....", "...###..."],
    look: ["....#....", "...###...", "..#####..", ".#######.", ".#######.", ".#######.", "..#####..", "...###..."],
    face: ["...###...", "..#####..", "..#####..", "...###...", ".........", "..#####..", ".#######.", ".#######."]
  });
  const stage = n => n >= 7 ? 5 : n >= 5 ? 4 : n >= 3 ? 3 : n;
  // the plant that waits while you write: the same shapes with every other square left out. No lighter shade is used.
  [1, 2, 3, 4, 5].forEach(n => { B.PX["wait" + n] = B.PX["grow" + n].map((r, y) => r.replace(/./g, (c, x) => c === "#" && (x + y) % 2 === 0 ? "#" : ".")); });

  /* ---------- small helpers ---------- */
  const pad = n => (n < 10 ? "0" : "") + n;
  const iso = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const today = () => iso(new Date());
  const dayBefore = s => { const p = s.split("-").map(Number), d = new Date(p[0], p[1] - 1, p[2]); d.setDate(d.getDate() - 1); return iso(d); };
  const slug = t => String(t).toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "entry";
  const words = t => (String(t).trim().match(/\S+/g) || []).length;
  const oneLine = t => String(t || "").replace(/\s*\n\s*/g, " ").trim();
  const sortPosts = list => list.sort((a, b) => (a.date || "") < (b.date || "") ? 1 : (a.date || "") > (b.date || "") ? -1 : 0);
  function uniqueId(date, title, list) {
    const base = date + "-" + slug(title); let id = base, n = 2;
    while (list.some(p => p.id === id)) id = base + "-" + n++;
    return id;
  }
  function grow(t) { if (t.live) return; t.style.height = "auto"; t.style.height = (t.scrollHeight + 2) + "px"; }
  // a button that asks once more before it acts
  function twice(b, label, fn) {
    if (b.dataset.armed) { delete b.dataset.armed; fn(); return; }
    const old = b.textContent; b.dataset.armed = "1"; b.textContent = label;
    setTimeout(() => { if (b.dataset.armed) { delete b.dataset.armed; b.textContent = old; } }, 4000);
  }
  // a line of feedback. A good one gets the robot beside it.
  function say(node, text, good) { node.innerHTML = (good ? px("bot", 2) : "") + "<span>" + esc(text) + "</span>"; }

  /* ---------- where things are saved ---------- */
  const KEY = "desk", UNSAVED = "desk-unsaved", SEEN = "desk-posts";
  // Paths here are written as the site serves them: content/site.json. In the repo they sit one folder deeper.
  const inRepo = path => "public/" + path;
  let memory = null;                                    // used when the browser has no storage
  function loadSession() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return memory; } }
  function keepSession(s) { memory = s; try { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else { localStorage.removeItem(KEY); localStorage.removeItem(SEEN); } } catch (e) { /* storage is optional */ } }

  // the demo: reads the site's own files, and keeps changes in the page only
  function demoStore() {
    return {
      demo: true,
      read: path => B.readFile(path),
      commit: async (message, changes) => { await wait(400); changes.forEach(c => B.overlay.set(c.path, c.base64 ? c.dataUrl : c.content)); }
    };
  }

  // GitHub: every save is one commit, made through the REST API
  function githubStore(s) {
    const base = "https://api.github.com/repos/" + s.repo;
    const enc = p => p.split("/").map(encodeURIComponent).join("/");
    async function gh(method, url, body, raw) {
      let r;
      try {
        r = await fetch(base + url, {
          method: method, cache: "no-store",
          headers: Object.assign({ Authorization: "Bearer " + s.token, Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" }, body ? { "Content-Type": "application/json" } : {}),
          body: body ? JSON.stringify(body) : undefined
        });
      } catch (e) { const err = new Error("network"); err.status = 0; throw err; }
      if (!r.ok) { const err = new Error("GitHub " + r.status); err.status = r.status; throw err; }
      return raw ? r.text() : r.json();
    }
    return {
      demo: false,
      check: async () => (await gh("GET", "")).default_branch,
      read: path => gh("GET", "/contents/" + enc(inRepo(path)) + "?ref=" + encodeURIComponent(s.branch), null, true),
      // the files of a folder, each with the mark GitHub gives its text. A folder that is not there yet is an empty one.
      list: async dir => {
        try { const got = await gh("GET", "/contents/" + enc(inRepo(dir)) + "?ref=" + encodeURIComponent(s.branch)); return (Array.isArray(got) ? got : []).filter(f => f.type === "file").map(f => ({ name: f.name, sha: f.sha })); }
        catch (e) { if (e.status === 404) return []; throw e; }
      },
      commit: async (message, changes) => {
        for (let attempt = 0; ; attempt++) {
          try {
            const ref = await gh("GET", "/git/ref/heads/" + enc(s.branch));
            const head = await gh("GET", "/git/commits/" + ref.object.sha);
            const tree = [];
            for (const c of changes) {
              if (c.content === null) tree.push({ path: inRepo(c.path), mode: "100644", type: "blob", sha: null });
              else if (c.base64) { const blob = await gh("POST", "/git/blobs", { content: c.base64, encoding: "base64" }); tree.push({ path: inRepo(c.path), mode: "100644", type: "blob", sha: blob.sha }); }
              else tree.push({ path: inRepo(c.path), mode: "100644", type: "blob", content: c.content });
            }
            const made = await gh("POST", "/git/trees", { base_tree: head.tree.sha, tree: tree });
            const commit = await gh("POST", "/git/commits", { message: message, tree: made.sha, parents: [ref.object.sha] });
            await gh("PATCH", "/git/refs/heads/" + enc(s.branch), { sha: commit.sha });
            break;
          } catch (e) {
            if (attempt < 1 && (e.status === 409 || e.status === 422)) continue;      // someone else saved in between: try once more
            throw e;
          }
        }
        // the site itself is built again, which takes a minute or two. Until then this page shows what was just saved.
        changes.forEach(c => B.overlay.set(c.path, c.base64 ? c.dataUrl : c.content));
      }
    };
  }
  function why(e) {
    if (e && e.status === 401) return "GitHub did not accept the token. It may have expired. Sign out and paste a new one.";
    if (e && (e.status === 403 || e.status === 404)) return "The token cannot change this repo. Check that it covers the repo and that Contents is set to Read and write.";
    if (e && e.status === 0) return "GitHub could not be reached. Nothing was lost. Try again in a moment.";
    return "That did not work (" + ((e && (e.status || e.message)) || "unknown") + "). Nothing was lost.";
  }

  /* ---------- what can be written in an entry or a write-up ---------- */
  const FMT = [
    ["# Heading", "A heading. ## and ### make smaller ones. With three or more headings the text gets a list of contents at the side."],
    ["**bold**   *italic*   ==marked==   ~~struck~~", "Marks inside a sentence. Marked text gets the highlighter."],
    ["[words](https://address)", "A link."],
    ["- one\n- two\n  - inside two", "A list. Start the lines with 1. 2. 3. for a numbered one. Two spaces in front put a line inside the one above."],
    ["- [x] done\n- [ ] not yet", "A list with dots, full or empty."],
    ["> a quote", "A quote."],
    ["> [!NOTE] A title\n> The note.", "A boxed note. NOTE, TIP, IMPORTANT and WARNING work. The title is optional."],
    ["```python lorem/run.py\nprint(1)\n```", "Code with a Copy button. The first word is the language, the rest is a title. Both are optional."],
    ["`code`", "Code inside a sentence."],
    ["| Model | Shift |\n| --- | ---: |\n| A | 0.03 |\n: What the table shows.", "A table. ---: puts a column on the right, :---: in the middle. A line that starts with a colon is the caption."],
    ["A claim.[^1]\n\n[^1]: The note to it.", "A footnote. The notes are numbered and listed at the end."],
    ["![what it shows](address \"A caption.\")", "A picture on its own line, with a caption. The Picture button adds one from your computer."],
    ["![A caption.](fig:flip)", "One of the drawings: leak, ablate, probe, ioi, steer, flip."],
    ["$p_i$\n\n$$TV(p, q) = \\half \\sum_i |p_i - q_i|$$", "A small formula, inside a sentence or on its own line. _ lowers, ^ raises, \\sum \\le \\alpha and so on give symbols."],
    ["::: details A title\nText that stays folded.\n:::", "A part that opens on a click."],
    ["---", "A line across."]
  ];
  /* ---------- writing help, shared by the diary and the long text boxes ---------- */
  // where the caret stands on the screen, measured on a hidden copy of the box
  function caretXY(t) {
    if (t.live) return t.live.caret();
    const cs = getComputedStyle(t), m = document.createElement("div"), r = t.getBoundingClientRect();
    ["fontFamily", "fontSize", "fontWeight", "fontStyle", "letterSpacing", "lineHeight", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth", "boxSizing", "tabSize", "textIndent", "wordSpacing", "textTransform"].forEach(k => { m.style[k] = cs[k]; });
    m.style.position = "absolute"; m.style.visibility = "hidden"; m.style.left = "-9999px"; m.style.top = "0"; m.style.whiteSpace = "pre-wrap"; m.style.overflowWrap = "break-word"; m.style.width = r.width + "px";
    m.textContent = t.value.slice(0, t.selectionStart);
    const s = document.createElement("span"); s.textContent = "​"; m.appendChild(s); document.body.appendChild(m);
    const at = { x: r.left + s.offsetLeft - t.scrollLeft, y: r.top + s.offsetTop - t.scrollTop, h: s.offsetHeight || parseFloat(cs.lineHeight) || 20 };
    m.remove();
    return at;
  }
  // what the "/" menu offers: name, what it puts in (¦ is where the caret lands), and how it looks in the text
  const SLASH = [
    ["Heading", "# ", "#"], ["Small heading", "## ", "##"], ["List", "- ", "-"], ["Numbered list", "1. ", "1."], ["To-do", "- [ ] ", "[ ]"], ["Quote", "> ", ">"],
    ["Code", "```python\n¦\n```", "```"], ["Table", "| ¦Model | Shift |\n| --- | ---: |\n| A | 0.03 |\n: What the table shows.", "| |"],
    ["Note", "> [!NOTE]\n> ", "[!NOTE]"], ["Tip", "> [!TIP]\n> ", "[!TIP]"], ["Warning", "> [!WARNING]\n> ", "[!WARNING]"],
    ["Fold", "::: details ¦A title\nText that stays folded.\n:::", ":::"], ["Formula", "$$¦$$", "$$"], ["Line", "---\n", "---"], ["Picture", null, "from your computer"]
  ];
  const PAIRS = { "*": "*", "`": "`", "[": "]" };
  // no autocorrect in a box to write in: no red underlines, no words changed, no capital letters put in
  function noFix(t) { t.spellcheck = false; ["autocorrect", "autocapitalize", "autocomplete"].forEach(k => t.setAttribute(k, "off")); return t; }
  function smart(t, opts) {
    opts = opts || {};
    liveText(t);          // the text shows as it will read while it is written (live-editor.js)
    const fire = () => t.dispatchEvent(new Event("input", { bubbles: true }));
    const lineAt = () => { const v = t.value, a = v.lastIndexOf("\n", t.selectionStart - 1) + 1; let b = v.indexOf("\n", t.selectionStart); if (b < 0) b = v.length; return { a: a, b: b, text: v.slice(a, b), before: v.slice(a, t.selectionStart) }; };
    const wrap = (l, r, filler) => { const a = t.selectionStart, b = t.selectionEnd, sel = t.value.slice(a, b) || filler || ""; t.setRangeText(l + sel + r, a, b, "end"); t.setSelectionRange(a + l.length, a + l.length + sel.length); t.focus(); fire(); };
    /* the menu on "/" */
    const all = SLASH.filter(s => s[1] !== null || opts.picture);
    let menu = null, items = [], at = 0, from = -1, shut = -1, asked = null;
    const close = () => { if (menu) { menu.remove(); menu = null; } };
    function pick(s) {
      const end = t.selectionStart; close();
      if (s[1] === null) { t.setRangeText("", from, end, "end"); fire(); opts.picture(); return; }
      const mark = s[1].indexOf("¦"), words = s[1].replace("¦", "");
      t.setRangeText(words, from, end, "end");
      if (mark >= 0) t.setSelectionRange(from + mark, from + mark);
      t.focus(); fire();
    }
    function draw() {
      menu.innerHTML = items.map((s, i) => '<button type="button" role="option" data-i="' + i + '"' + (i === at ? ' class="on" aria-selected="true"' : "") + "><span>" + esc(s[0]) + "</span><i>" + esc(s[2]) + "</i></button>").join("");
      const on = menu.querySelector(".on"); if (on) menu.scrollTop = Math.max(0, on.offsetTop - menu.clientHeight / 2);
    }
    function look() {
      const l = lineAt(), m = /^(\s*)\/([a-z -]{0,18})$/i.exec(l.before);
      if (!m || t.selectionStart !== t.selectionEnd) { close(); shut = -1; return; }
      from = l.a + m[1].length;
      if (shut === from) return;
      const q = m[2].trim().toLowerCase();
      items = all.filter(s => s[0].toLowerCase().indexOf(q) === 0).concat(all.filter(s => s[0].toLowerCase().indexOf(q) > 0));
      if (!items.length) { close(); return; }
      if (q !== asked) at = 0;
      asked = q;
      if (!menu) {
        menu = el("div", "slash"); menu.setAttribute("role", "listbox"); menu.setAttribute("aria-label", "Put in"); document.body.appendChild(menu);
        menu.addEventListener("mousedown", e => { e.preventDefault(); const b = e.target.closest("button"); if (b) pick(items[Number(b.dataset.i)]); });
      }
      draw(); place();
    }
    function place() {          // under the caret, or over it when there is no room below. It follows when the page moves.
      if (!menu) return;
      const c = caretXY(t), r = menu.getBoundingClientRect(), below = c.y + c.h + 6;
      if (c.y < -c.h || c.y > window.innerHeight) { close(); return; }
      menu.style.left = Math.max(8, Math.min(c.x, window.innerWidth - r.width - 8)) + "px";
      menu.style.top = (below + r.height > window.innerHeight - 8 && c.y - r.height - 6 > 8 ? c.y - r.height - 6 : below) + "px";
    }
    t.addEventListener("input", look);
    t.addEventListener("blur", () => setTimeout(close, 150));
    window.addEventListener("scroll", place, { passive: true }); window.addEventListener("resize", place);
    t.addEventListener("keydown", e => {
      if (menu) {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); at = (at + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length; draw(); return; }
        if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); e.stopImmediatePropagation(); pick(items[at]); return; }
        if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); shut = from; close(); return; }
      }
      if (e.isComposing) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && !e.shiftKey && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === "b") { e.preventDefault(); wrap("**", "**", "bold"); } else if (k === "i") { e.preventDefault(); wrap("*", "*", "italic"); } else if (k === "k") { e.preventDefault(); wrap("[", "](https://)", "words"); }
        return;
      }
      if (mod || e.altKey) return;
      if (e.key === "Enter" && !e.shiftKey && t.selectionStart === t.selectionEnd) {          // a list, a numbered list, a to-do list and a quote carry on by themselves
        const l = lineAt(), m = /^(\s*)(?:([-*+]) (\[[ xX]\] )?|(\d+)([.)]) |(> ?))/.exec(l.text);
        if (!m || t.selectionStart < l.a + m[0].length) return;
        e.preventDefault();
        if (!l.text.slice(m[0].length).trim()) { t.setRangeText("", l.a, l.b, "end"); fire(); return; }          // an empty line of it ends it
        const next = m[2] ? m[2] + " " + (m[3] ? "[ ] " : "") : m[4] ? (Number(m[4]) + 1) + m[5] + " " : "> ";
        t.setRangeText("\n" + m[1] + next, t.selectionStart, t.selectionEnd, "end"); fire();
        return;
      }
      if (e.key === "Escape") { t.dataset.leave = "1"; return; }          // Esc, then Tab, goes on to the next box
      if (e.key === "Tab") {          // Tab moves in, Shift+Tab moves out: a list by two spaces, anything else by four
        if (t.dataset.leave) { delete t.dataset.leave; return; }
        e.preventDefault();
        const v = t.value, s0 = t.selectionStart, s1 = t.selectionEnd, a = v.lastIndexOf("\n", s0 - 1) + 1;
        let b = v.indexOf("\n", s1 > s0 && v[s1 - 1] === "\n" ? s1 - 1 : s1); if (b < 0) b = v.length;
        const lines = v.slice(a, b).split("\n"), step = x => (/^\s*(?:[-*+] |\d+[.)] )/.test(x) ? 2 : 4);
        const isList = /^\s*(?:[-*+] |\d+[.)] )/.test(lines[0]);
        if (!e.shiftKey && s0 === s1 && !isList) {          // no words marked, not in a list: put the spaces where the caret is
          const n = step(lines[0]) - ((s0 - a) % step(lines[0]) || 0);
          t.setRangeText(" ".repeat(n || step(lines[0])), s0, s1, "end"); fire();
          return;
        }
        const out = lines.map(x => e.shiftKey ? x.replace(new RegExp("^ {1," + step(x) + "}|^\\t"), "") : " ".repeat(step(x)) + x);
        const d0 = out[0].length - lines[0].length, d = out.join("\n").length - (b - a);
        t.setRangeText(out.join("\n"), a, b, "preserve"); t.setSelectionRange(Math.max(a, s0 + d0), Math.max(a, s1 + d)); fire();
        return;
      }
      delete t.dataset.leave;
      if (t.selectionStart !== t.selectionEnd && PAIRS[e.key]) { e.preventDefault(); wrap(e.key, PAIRS[e.key]); }          // typing * ` or [ over marked words wraps them
    });
    t.addEventListener("paste", e => {
      const cd = e.clipboardData; if (!cd) return;
      const img = Array.from(cd.files || []).find(f => /^image\//.test(f.type));
      if (img && opts.addPicture) { e.preventDefault(); opts.addPicture(img); return; }
      const s = (cd.getData("text/plain") || "").trim(), a = t.selectionStart, b = t.selectionEnd;
      if (a !== b && /^https?:\/\/\S+$/.test(s) && !/^https?:\/\//.test(t.value.slice(a, b))) { e.preventDefault(); t.setRangeText("[" + t.value.slice(a, b) + "](" + s + ")", a, b, "end"); fire(); }          // an address pasted over marked words makes them a link
    });
    t.addEventListener("dragover", e => { if (e.dataTransfer && Array.from(e.dataTransfer.types || []).indexOf("Files") >= 0) e.preventDefault(); });
    t.addEventListener("drop", e => {
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (!f) return;
      e.preventDefault();
      if (/^image\//.test(f.type) && opts.addPicture) opts.addPicture(f); else if (/\.(md|markdown|txt)$/i.test(f.name) && opts.note) opts.note(f);
    });
    return { wrap: wrap, close: close };
  }
  /* ---------- what a post and a note share: the formatting buttons, and the ways to see the text ---------- */
  // the buttons over the text. more.picture adds a Picture button, more.links one for [[a link to a note]].
  function toolbar(text, more) {
    more = more || {};
    const bar = el("div", "c-tools"), put = () => { text.focus(); text.dispatchEvent(new Event("input", { bubbles: true })); };
    bar.setAttribute("role", "toolbar"); bar.setAttribute("aria-label", "Formatting");
    const wrap = (before, after, filler) => {
      const a = text.selectionStart, b = text.selectionEnd, sel = text.value.slice(a, b) || filler;
      text.setRangeText(before + sel + after, a, b, "end"); text.setSelectionRange(a + before.length, a + before.length + sel.length); put();
    };
    const prefix = mark => {
      const v = text.value, a = v.lastIndexOf("\n", text.selectionStart - 1) + 1, b = text.selectionEnd;
      text.setRangeText(v.slice(a, b).split("\n").map(l => mark + l).join("\n"), a, b, "end"); put();
    };
    const insert = words => { text.setRangeText(words, text.selectionStart, text.selectionEnd, "end"); put(); };
    const TOOL = { Bold: () => wrap("**", "**", "bold"), Italic: () => wrap("*", "*", "italic"), Mark: () => wrap("==", "==", "marked"), Link: () => wrap("[", "](https://)", "words"),
      Heading: () => prefix("# "), List: () => prefix("- "), Quote: () => prefix("> "), Code: () => wrap("\n```python\n", "\n```\n", "print(1)"),
      Table: () => insert("\n| Model | Shift |\n| --- | ---: |\n| A | 0.03 |\n: What the table shows.\n"), Note: () => insert("\n> [!NOTE]\n> The note.\n"),
      Footnote: () => { let n = 1; while (text.value.indexOf("[^" + n + "]") >= 0) n++; insert("[^" + n + "]"); const at = text.selectionStart, v = text.value; text.setRangeText("\n\n[^" + n + "]: The note.\n", v.replace(/\s*$/, "").length, v.length, "preserve"); text.setSelectionRange(at, at); text.dispatchEvent(new Event("input", { bubbles: true })); } };
    if (more.links) TOOL["Note link"] = () => wrap("[[", "]]", "a note");
    if (more.picture) TOOL.Picture = more.picture;
    Object.keys(TOOL).forEach(name => { const b = el("button", "linkish", esc(name)); b.type = "button"; b.dataset.tool = name; bar.appendChild(b); });
    bar.addEventListener("mousedown", e => { if (e.target.closest("button")) e.preventDefault(); });          // the caret stays in the text
    bar.addEventListener("click", e => { const b = e.target.closest("button[data-tool]"); if (b) TOOL[b.dataset.tool](); });
    return { bar: bar, insert: insert };
  }
  // Write, Side by side, Read and Focus, in the bar over a post or a note. now() says which page, title and text are open.
  const WAYS = id => '<span class="c-views" role="group" aria-label="How it is shown"><button type="button" data-view="write">Write</button><button type="button" data-view="both">Side by side</button><button type="button" data-view="read">Read</button></span>' +
    '<button class="linkish c-focus" type="button" id="' + id + '" aria-pressed="false">Focus</button>';
  function ways(bar, now) {
    const group = $(".c-views", bar), btn = $(".c-focus", bar), html = document.documentElement, on = () => html.classList.contains("desk-focus");
    const fit = n => { if (n.text) grow(n.text); if (n.title) grow(n.title); };
    function view(v, keepIt) {
      const n = now(); if (!n.composer) return;
      n.composer.dataset.view = v; $$("button", group).forEach(b => b.setAttribute("aria-pressed", b.dataset.view === v ? "true" : "false"));
      if (keepIt) { try { localStorage.setItem("desk-view", v); } catch (e) { /* storage is optional */ } }
      fit(n);
    }
    function first() {          // the way chosen last time. A narrow screen has no room for two columns.
      let v = "both"; try { v = localStorage.getItem("desk-view") || "both"; } catch (e) { /* storage is optional */ }
      if (["write", "both", "read"].indexOf(v) < 0) v = "both";
      if (v === "both" && window.matchMedia && matchMedia("(max-width:1020px)").matches) v = "write";
      view(v);
    }
    function focus(want) {
      const n = now();
      html.classList.toggle("desk-focus", want); btn.textContent = want ? "Leave focus" : "Focus"; btn.setAttribute("aria-pressed", want ? "true" : "false");
      fit(n); if (want && n.text) { window.scrollTo(0, 0); (n.title && !n.title.value ? n.title : n.text).focus(); }
    }
    group.addEventListener("click", e => { const b = e.target.closest("button[data-view]"); if (b) view(b.dataset.view, true); });
    btn.addEventListener("click", () => focus(!on()));
    document.addEventListener("keydown", e => { if (e.key === "Escape" && on()) focus(false); });
    return { view: view, first: first, focus: focus, on: on };
  }
  // a note written somewhere else: a Markdown file from Obsidian, an export from Notion, or any text file
  function noteIn(name, raw) {
    let t = String(raw).replace(/^﻿/, "").replace(/\r\n?/g, "\n"), meta = {}, pics = [];
    const fm = /^---\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(t);
    if (fm) { t = t.slice(fm[0].length); fm[1].split("\n").forEach(l => { const m = /^([A-Za-z_][\w -]*):\s*(.*)$/.exec(l); if (m) meta[m[1].trim().toLowerCase()] = m[2].trim().replace(/^(["'])(.*)\1$/, "$2"); }); }
    else { const own = B.splitPost(t); if (own.meta.title !== undefined) { meta = own.meta; t = own.body; } }
    const file = f => { let n = String(f).split(/[\\/]/).pop(); try { n = decodeURIComponent(n); } catch (e) { /* the name stays as it is */ } return n; };
    t = t.replace(/%%[\s\S]*?%%/g, "");                                                                                                    // Obsidian: comments
    t = t.replace(/!\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g, (m, f) => { pics.push(file(f.trim())); return "==Picture: " + file(f.trim()) + "=="; });        // Obsidian: a picture kept in the vault
    t = t.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2").replace(/\[\[([^\]]+)\]\]/g, "$1");                                                   // Obsidian: links between notes become plain words
    t = t.replace(/<aside>\s*([\s\S]*?)\s*<\/aside>/g, (m, inner) => "> [!NOTE]\n" + inner.trim().split("\n").map(l => "> " + l).join("\n")); // Notion: a callout
    t = t.replace(/!\[([^\]]*)\]\((?!https?:|content\/|data:|fig:)([^)\s]+)[^)]*\)/g, (m, alt, f) => { pics.push(file(f)); return "==Picture: " + file(f) + "=="; });   // a picture that lies beside the note
    let lines = t.replace(/^\n+/, "").split("\n"), title = meta.title || "", fence = false;
    if (/^# +\S/.test(lines[0] || "")) {          // a first line that is the note's own title is not repeated in the text
      const h = lines[0].replace(/^# +/, "").trim();
      if (!title || h.toLowerCase() === title.toLowerCase()) { title = title || h; lines.shift(); while (lines.length && !lines[0].trim()) lines.shift(); }
    }
    if (!title) title = String(name || "").replace(/\.[^.]+$/, "").replace(/\s+[0-9a-f]{32}$/i, "").trim();
    const heads = lines.filter(l => { if (/^\s*(```|~~~)/.test(l)) fence = !fence; return !fence && /^#{1,6} /.test(l); });
    if (heads.length && !heads.some(l => /^# /.test(l))) { fence = false; lines = lines.map(l => { if (/^\s*(```|~~~)/.test(l)) fence = !fence; return !fence && /^#{2,6} /.test(l) ? l.slice(1) : l; }); }          // the note's own title took the first level: the others move up one
    const day = /\d{4}-\d{2}-\d{2}/.exec(meta.date || meta.created || "");
    return { title: title, date: day ? day[0] : "", teaser: meta.teaser || meta.description || meta.summary || "", topic: meta.topic || meta.category || "", text: lines.join("\n").replace(/\n{3,}/g, "\n\n").replace(/\s+$/, ""), pics: pics };
  }
  function fmtHelp() {
    const d = el("details", "fmt-help"), safe = t => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    d.innerHTML = "<summary>Formatting help</summary><table>" + FMT.map(r => "<tr><td><pre>" + safe(r[0]) + "</pre></td><td>" + safe(r[1]) + "</td></tr>").join("") + "</table>";
    d.addEventListener("click", e => { if (!e.target.closest("summary")) e.preventDefault(); });          // inside a label, a click on the help must not jump to the text field
    return d;
  }
  /* ---------- forms for everything that is not the diary ---------- */
  const SIMPLE = { text: 1, area: 1, paras: 1, blocks: 1, lines: 1, select: 1, project: 1, color: 1, date: 1 };
  const PARTS = { research: "Research", blog: "Blog", brain: "Second brain", garden: "Garden", bookmarks: "Bookmarks", about: "About me", now: "Now", cv: "CV", programs: "Programs", hello: "Contact" };
  function area(value) { const t = el("textarea"); t.rows = 1; t.value = value || ""; noFix(t); t.addEventListener("input", () => grow(t)); return t; }
  function mini(labels, handler) {
    const box = el("span", "mini");
    labels.forEach(l => { const b = el("button", "linkish", l); b.type = "button"; b.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); handler(l, b); }); box.appendChild(b); });
    return box;
  }
  const move = (node, label) => {
    if (label === "Up" && node.previousElementSibling) node.parentNode.insertBefore(node, node.previousElementSibling);
    if (label === "Down" && node.nextElementSibling) node.parentNode.insertBefore(node.nextElementSibling, node);
  };
  function build(sc, val) {
    const type = sc.type || "text";
    if (type === "text") {
      const i = noFix(el("input")); i.type = "text"; i.value = val == null ? "" : String(val);
      return { node: i, get: () => { const v = i.value.trim(); return typeof val === "number" && /^-?\d+$/.test(v) ? Number(v) : v; } };
    }
    if (type === "date") { const i = el("input"); i.type = "date"; i.value = val || ""; return { node: i, get: () => i.value }; }
    if (type === "area") { const t = area(val); return { node: t, get: () => t.value.trim() }; }
    if (type === "paras") { const t = area((val || []).join("\n\n")); return { node: t, get: () => t.value.split(/\n\s*\n/).map(oneLine).filter(Boolean) }; }
    if (type === "blocks") {
      const t = area((val || []).join("\n\n")), box = el("div", "blocks"); t.classList.add("long"); t.spellcheck = false; box.appendChild(t); smart(t);
      const lookBtn = el("button", "linkish blocks-look", "Show how it will look"), lookAt = el("div", "reader blocks-view"), paint = () => { lookAt.innerHTML = '<div class="body">' + B.md(t.value) + "</div>"; };
      lookBtn.type = "button"; lookAt.hidden = true;
      lookBtn.addEventListener("click", e => { e.preventDefault(); lookAt.hidden = !lookAt.hidden; lookBtn.textContent = lookAt.hidden ? "Show how it will look" : "Hide it"; if (!lookAt.hidden) paint(); });
      t.addEventListener("input", () => { if (!lookAt.hidden) paint(); });
      lookAt.addEventListener("click", e => { if (!e.target.closest("a")) e.preventDefault(); });          // inside a label, a click on the look must not jump to the text box
      box.appendChild(lookBtn); box.appendChild(lookAt); box.appendChild(fmtHelp());
      return { node: box, get: () => t.value.replace(/\r\n?/g, "\n").split(/\n[ \t]*\n+/).map(x => x.replace(/\s+$/, "")).filter(x => x.trim()) };
    }
    if (type === "lines") { const t = area((val || []).join("\n")); return { node: t, get: () => t.value.split("\n").map(s => s.trim()).filter(Boolean) }; }
    if (type === "select") {
      const s = el("select");
      sc.options.forEach(o => { const op = el("option"); op.value = o[0]; op.textContent = o[1]; s.appendChild(op); });
      s.value = val == null ? "" : val; if (s.selectedIndex < 0) s.selectedIndex = 0;
      return { node: s, get: () => s.value };
    }
    if (type === "project") {       // a link to one of the research projects, kept as [title, "#work-id"]
      const s = el("select"), list = B.site().research || [];
      [["", "None"]].concat(list.map(p => ["#work-" + p.id, p.title])).forEach(o => { const op = el("option"); op.value = o[0]; op.textContent = o[1]; s.appendChild(op); });
      s.value = val && val[1] ? val[1] : ""; if (s.selectedIndex < 0) s.selectedIndex = 0;
      return { node: s, get: () => s.value ? [s.options[s.selectedIndex].textContent, s.value] : undefined };
    }
    if (type === "pairs") {         // rows of two short texts, kept as [[a, b], ...]
      const box = el("div", "pairs"), rows = el("div", "pairs-rows");
      const add = (a, b) => {
        const row = el("div", "pair"), ia = el("input"), ib = area(b);
        noFix(ia); ia.type = "text"; ia.value = a || ""; ia.placeholder = sc.a || ""; ib.placeholder = sc.b || "";
        row.append(ia, ib, mini(["Up", "Down", "Remove"], (l, btn) => { if (l === "Remove") twice(btn, "Sure?", () => row.remove()); else move(row, l); }));
        row._get = () => [ia.value.trim(), ib.value.trim()];
        rows.appendChild(row); return row;
      };
      (val || []).forEach(p => add(p[0], p[1]));
      const more = el("button", "linkish add", "Add a line"); more.type = "button";
      more.addEventListener("click", () => { $("input", add("", "")).focus(); });
      box.append(rows, more);
      return { node: box, get: () => Array.from(rows.children).map(r => r._get()).filter(p => p[0] || p[1]) };
    }
    if (type === "color") {         // a colour: pick it or type it
      const box = el("span", "color"), pick = el("input"), txt = el("input"), ok = v => /^#[0-9a-f]{6}$/i.test(v);
      pick.type = "color"; txt.type = "text"; txt.value = val || "#000000"; pick.value = ok(txt.value) ? txt.value : "#000000";
      pick.addEventListener("input", () => { txt.value = pick.value; });
      txt.addEventListener("input", () => { if (ok(txt.value.trim())) pick.value = txt.value.trim(); });
      box.append(pick, txt);
      return { node: box, get: () => txt.value.trim() };
    }
    if (type === "check") { const c = el("input"); c.type = "checkbox"; c.checked = val !== false && val !== undefined ? !!val : !!sc.on; return { node: c, get: () => c.checked }; }
    if (type === "home") {          // the parts of the home page: which column, which order, shown or not
      const box = el("div", "pairs-rows"), list = (val || []).filter(h => PARTS[h.key]).map(h => Object.assign({}, h));
      Object.keys(PARTS).forEach(k => { if (!list.some(h => h.key === k)) list.push({ key: k, col: "right", show: false }); });
      list.forEach(h => {
        const row = el("div", "part"), name = el("b", "", esc(((B.site().words || {})[h.key] || PARTS[h.key]) + ({ now: ", on the About me page", programs: ", on the CV page" }[h.key] || ""))), col = el("select"), show = el("input"), lab = el("label", "check");
        [["left", "Left column"], ["right", "Right column"]].forEach(o => { const op = el("option"); op.value = o[0]; op.textContent = o[1]; col.appendChild(op); });
        col.value = h.col === "right" ? "right" : "left"; show.type = "checkbox"; show.checked = h.show !== false;
        lab.append(show, document.createTextNode(" Show"));
        row.append(name, lab, mini(["Up", "Down"], l => move(row, l)));
        row._get = () => ({ key: h.key, col: col.value, show: show.checked });
        box.appendChild(row);
      });
      return { node: box, get: () => Array.from(box.children).map(r => r._get()) };
    }
    if (type === "object") {
      const box = el("div", "obj"), parts = [];
      sc.fields.forEach(f => {
        if (f.type === "head") { box.appendChild(el("h3", "group-h", esc(f.label))); return; }
        if (f.type === "note") { box.appendChild(el("p", "desk-note", esc(f.label))); return; }
        const p = build(f, val ? val[f.key] : undefined);
        if (f.type === "check") { const lab = el("label", "check"); lab.append(p.node, document.createTextNode(" " + f.label)); box.appendChild(lab); }
        else if (SIMPLE[f.type || "text"]) { const lab = el("label"); lab.appendChild(el("span", "lab", esc(f.label))); lab.appendChild(p.node); box.appendChild(lab); }
        else { if (f.label) box.appendChild(el("h3", "group-h", esc(f.label))); box.appendChild(p.node); }
        parts.push([f, p]);
      });
      return { node: box, get: () => {
        const o = Object.assign({}, val || {});
        parts.forEach(pair => { const f = pair[0], v = pair[1].get(); if (f.opt && (v === "" || v === undefined || v === false || (Array.isArray(v) && !v.length))) delete o[f.key]; else o[f.key] = v; });
        return o;
      } };
    }
    if (type === "list") {          // cards that open, with a form inside each
      const box = el("div", "list"), cards = el("div", "cards");
      const add = (v, open) => {
        const d = el("details", "card"), sum = el("summary"), t = el("span", "card-t"), body = el("div", "card-in");
        const inner = build({ type: "object", fields: sc.of }, v);
        const name = () => { const v = inner.get(); t.textContent = sc.title(v) || "New " + sc.name; if (sc.dot) { const c = String(sc.dot(v) || ""); if (/^#[0-9a-f]{6}$/i.test(c)) sum.style.setProperty("--dot", c); else sum.style.removeProperty("--dot"); } };
        body.appendChild(inner.node); body.addEventListener("input", name); name();
        sum.append(t, mini(["Up", "Down", "Remove"], (l, btn) => { if (l === "Remove") twice(btn, "Really remove?", () => d.remove()); else move(d, l); }));
        d.append(sum, body); d._get = inner.get; d.open = !!open;
        d.addEventListener("toggle", () => { if (d.open) $$("textarea", d).forEach(grow); });
        cards.appendChild(d); return d;
      };
      (val || []).forEach(v => add(v, false));
      const more = el("button", "linkish add", "Add a " + sc.name); more.type = "button";
      more.addEventListener("click", () => { const blank = {}; sc.of.forEach(f => { if (f.type === "date") blank[f.key] = today(); }); const d = add(blank, true), first = $("input,textarea", d); $$("textarea", d).forEach(grow); if (first) first.focus(); });
      box.append(cards, more);
      return { node: box, get: () => Array.from(cards.children).map(d => d._get()) };
    }
    throw new Error("unknown field type " + type);
  }
  const T = (key, label, more) => Object.assign({ key: key, label: label }, more || {});
  const H = label => ({ type: "head", label: label });
  const N = text => ({ type: "note", label: text });
  const job = [T("title", "Title"), T("sub", "Where"), T("when", "When"), T("points", "Points. One per line.", { type: "lines" })];
  const FORMS = {
    now: { label: "Now", file: "content/now.json", note: "The short list on the About me page. The month under it is set when you save.",
      before: d => { const n = new Date(); d.updated = B.MONTH_NAMES[n.getMonth()] + " " + n.getFullYear(); },
      schema: { type: "object", fields: [T("now", "", { type: "pairs", a: "Label", b: "What" })] } },
    research: { label: "Research", file: "content/research.json", note: "", add: "Add a project",
      before: list => { list.forEach(p => { if (!p.id) { const base = slug(p.title); let id = base, n = 2; while (list.some(q => q !== p && q.id === id)) id = base + "-" + n++; p.id = id; } }); },
      schema: { type: "list", name: "project", title: p => p.title, of: [
        T("title", "Title"), T("where", "Where and when"), T("date", "Date. Postings with a date are listed newest first.", { type: "date", opt: true }), T("short", "One line for the home page and the list of postings"),
        T("text", "The write-up. It takes the same formatting as a blog entry: headings, lists, code, tables, notes. Leave an empty line between paragraphs.", { type: "blocks" }),
        T("facts", "Facts", { type: "pairs", a: "Label", b: "What" }),
        T("fig", "Drawing", { type: "select", options: [["", "None"], ["leak", "A leak between two runs"], ["ablate", "Ablation"], ["probe", "Linear probe"], ["ioi", "The IOI circuit"], ["steer", "Activation steering"], ["flip", "Two speaker orders"]] }),
        T("caption", "Line under the drawing", { type: "area" })] } },
    bookmarks: { label: "Bookmarks", file: "content/bookmarks.json", note: "", add: "Add a bookmark", empty: () => ({ bookmarks: [] }),
      schema: { type: "object", fields: [
        T("bookmarks", "", { type: "list", name: "bookmark", title: v => v.title, of: [
          T("title", "Title"), T("href", "Link. It opens in a new tab. A video on YouTube or Vimeo can also play on your page, after a click."),
          T("kind", "What it is, in your own word: Website, Video, Article, Paper, Tool. Optional. The kinds become the filter on top of the page.", { opt: true }),
          T("by", "Who made it. Optional.", { opt: true }), T("length", "How long it is, for a video or a talk. Optional.", { opt: true }),
          T("date", "The day you added it. Bookmarks with a date are listed newest first.", { type: "date", opt: true }),
          T("why", "Why it is worth keeping. Optional.", { type: "area", opt: true })] })] } },
    programs: { label: "Programs", file: "content/programs.json", note: "", add: "Add a group",
      schema: { type: "list", name: "group", title: g => g.group, of: [
        T("group", "Group name"),
        T("items", "", { type: "list", name: "entry", title: p => p.name, of: [
          T("name", "Name"), T("host", "Run by"), T("when", "When"), T("text", "A line or two about it", { type: "area" }),
          T("led", "Project it led to", { type: "project", opt: true })] })] } },
    cv: { label: "CV", file: "content/cv.json", note: "",
      schema: { type: "object", fields: [
        T("line", "The line under the title", { type: "area" }),
        T("experience", "Experience", { type: "list", name: "job", title: j => j.title, of: job }),
        T("education", "Education", { type: "list", name: "degree", title: j => j.title, of: job }),
        T("service", "Service. One per line.", { type: "lines" }),
        T("training", "Training. One per line.", { type: "lines" }),
        T("skills", "Skills", { type: "pairs", a: "Area", b: "Skills" }),
        T("languages", "Languages", { type: "pairs", a: "Language", b: "Level" })] } },
    about: { label: "Profile", file: "content/site.json", note: "",
      schema: { type: "object", fields: [
        H("You"),
        T("name", "The name of the site. It stands in the footer, in the feed and in search results."),
        T("title", "The title in the browser tab, on the home page"),
        T("what", "One line about the site. It stands over the list on the home page and on the About me page, and search engines and the feed use it."),
        T("intro", "About you. It is the text of the About me page. Leave an empty line between paragraphs. A {blue} in the text is not shown.", { type: "paras" }),
        H("Contact"),
        T("hello", "Your line next to the contact form", { type: "area" }),
        T("contactTo", "Where the contact form sends. Either your email address, or the address a form service gives you. It starts with https. Leave it empty and the form does not show. An email address here is public.", { opt: true }),
        T("links", "Links next to the contact form", { type: "list", name: "link", title: l => l.label, of: [T("label", "Name"), T("href", "Address")] }),
        H("Small things"),
        T("blueLine", "", { type: "object", fields: [T("plain", "The line under your photo"), T("name", "The colour that line is about"), T("same", "The line, when a visitor picks that colour"), T("other", "The line, with any other colour. {ink} becomes its name.")] }),
        T("robot", "", { type: "object", fields: [T("off", "What the robot says when it is switched off"), T("on", "And when it is switched on")] })] } },
    pages: { label: "Pages", file: "content/site.json", note: "",
      fill: d => { if (!(d.home && d.home.length)) d.home = B.defaults.home; },
      schema: { type: "object", fields: [
        H("The pages"), N("Tick what the site has. The ticked pages are the small links at the top of the column on the left, under the name, in this order. The home page lists your notes and posts, newest first. Second brain is where your notes live; you write them under Second brain, on the left here. Garden shows every note, post and project as a plant in a pot. Bookmarks shows once the list holds one. Now and Programs are not links: Now is a part of About me, Programs a part of the CV."),
        T("home", "", { type: "home" }),
        H("The line under each page title"),
        T("sections", "", { type: "object", fields: [T("research", "Research"), T("blog", "Blog"), T("bookmarks", "Bookmarks", { opt: true }), T("about", "About me", { opt: true }), T("contact", "Contact", { opt: true })] }),
        H("The topics of your blog"), N("One per line. A post picks one of them in its Topic box. A topic shows on the Blog page once a post has it."),
        T("topics", "", { type: "lines" }),
        H("AI crawlers"), N("This goes into robots.txt, the file crawlers read before they read your site. It is a request. The large AI companies follow it for the crawlers they name, and nothing forces a crawler to. Search engines stay welcome. So do assistants that open one page because a person asked for it."),
        T("keepOut", "", { type: "object", fields: [
          T("training", "Keep out crawlers that collect text to train AI models", { type: "check", on: true }),
          T("search", "Keep out crawlers that build an index for AI search, like those of ChatGPT, Claude and Perplexity", { type: "check", on: true }),
          N("Google and Bing answer with AI from what their normal search has read, and robots.txt cannot change that. The next two put a small tag into every page instead."),
          T("google", "Ask Google to keep your pages out of its AI answers. Google then also shows no preview text under your link in its normal results.", { type: "check" }),
          T("bing", "Ask Bing to keep your pages out of Copilot. Normal Bing results stay as they are.", { type: "check" })] })] } },
    words: { label: "Labels", file: "content/site.json", note: "",
      fill: d => { d.words = Object.assign({}, B.defaults.words, d.words); d.clock = Object.assign({}, B.defaults.clock, d.clock); },
      schema: { type: "object", fields: [
        T("words", "", { type: "object", fields: [
          H("Names of the pages, in the links and on the home page"), T("research", "Research"), T("blog", "Blog"), T("cv", "CV"), T("now", "Now, on the About me page"),
          H("Page titles"), T("researchTitle", "Research page"), T("blogTitle", "Blog page"), T("cvTitle", "CV page"), T("contactTitle", "Contact page"),
          H("Small labels"), T("rightNow", "Label of the clock line. Leave it empty to hide the clock."), T("updated", "Line under Now. {month} is filled in."),
          T("project", "Before a project link under a program, on the CV page"),
          H("Posts and projects"), T("prevPost", "Before the previous posting"), T("nextPost", "Before the next posting"),
          H("Blog"), T("back", "Link back to the list"), T("older", "Before the older entry"), T("newer", "Before the newer entry"), T("halfWritten", "Heading over the drafts"), T("nothingYet", "When there are no entries"),
          H("CV headings"), T("experience", "Experience"), T("education", "Education"), T("cvResearch", "Research"), T("service", "Service"), T("training", "Training"), T("skills", "Skills"), T("languages", "Languages"),
          H("The pages About me and Bookmarks"), T("about", "About me, in the links"), T("aboutTitle", "Title of the About me page"),
          T("bookmarks", "Bookmarks, in the links and on the home page"), T("bookmarksTitle", "Title of the Bookmarks page"), T("allKinds", "The filter that shows every bookmark, and every post on the Blog page"),
          T("videoKind", "What a video is called when you gave it no kind"), T("play", "The link that plays a video on your page"),
          H("The links and reading"), T("brand", "The name at the top of the column on the left. Leave it empty to use the name of the site."), T("contact", "The link to the contact form, among the links. Leave it empty to hide it."),
          T("contents", "Heading over the list of contents in a post"), T("minutes", "Reading time. {n} is the number of minutes."), T("copy", "Button on a code block"), T("copied", "The same button after a click"),
          T("smaller", "What a screen reader says for the A\u2212 button"), T("larger", "What a screen reader says for the A+ button"),
          H("The contact form"), T("contactName", "Over the box for the name"), T("contactEmail", "Over the box for the email"), T("contactText", "Over the box for the message"), T("contactSend", "The button"),
          T("contactSending", "While it sends"), T("contactSent", "After it was sent"), T("contactMail", "After the visitor's mail app opened"), T("contactFail", "When it could not be sent"),
          T("contactNeed", "When a box is empty or the email is not one"), T("contactDemo", "In a preview, where nothing is sent"), T("contactSubject", "Subject of the email. {name} is the visitor's name."),
          H("Footer and the rest"), T("copyright", "Footer line. {year} and {name} are filled in."), T("flipDark", "The key in the footer that turns the page dark"), T("flipLight", "The same key on the dark page, that turns it light again"), T("write", "The link to this page. Only you see it."),
          T("skip", "Skip link for keyboard users"), T("photo", "What a screen reader says for your photo. {name} is filled in.")] }),
        T("clock", "The clock under Now", { type: "object", fields: [
          T("place", "Place"), T("zone", "Time zone, like Europe/Paris"), T("line", "The line. {time} and {place} are filled in."),
          T("asleep", "From 23:00 to 6:00"), T("run", "From 6:00 to 8:00"), T("morning", "From 8:00 to 9:00 on weekdays"), T("work", "From 9:00 to 18:00 on weekdays"), T("evening", "After 18:00 on weekdays"), T("weekend", "On weekends")] })] } },
    look: { label: "Appearance", file: "content/site.json", note: "",
      fill: d => { const old = d.look || {}; d.look = Object.assign({}, B.defaults.look, d.paper ? { paper: d.paper } : {}, old.side ? {} : { side: old.portrait === false ? "none" : "portrait" }, old); delete d.look.portrait; if (d.look.side !== "portrait" && d.look.side !== "photo") d.look.side = "none"; d.look.photoAs = old.photoAs === "plain" || (!old.photoAs && old.photoDots === false) ? "plain" : "dots"; delete d.look.photoDots; if (!(d.home && d.home.length)) d.home = B.defaults.home; },
      saved: () => { try { localStorage.removeItem("ink"); } catch (e) { /* storage is optional */ } B.resetInk(); },      // so you see the site as a new visitor does
      schema: { type: "object", fields: [
        H("Ink"), N("The first colour is the ink: the text, and every grey and thin line, which are mixed from the ink and the paper. Add more colours and they become a list in the footer, where a visitor can pick one."),
        T("inks", "", { type: "list", name: "colour", title: k => k.name, dot: k => k.ink, of: [T("name", "Name"), T("ink", "Colour", { type: "color" }),
          T("dark", "A dark page: this colour is the page and the text is light", { type: "check", opt: true }), T("stars", "Pixel stars on the dark page", { type: "check", opt: true })] }),
        T("look", "", { type: "object", fields: [
          H("Paper, highlighter and type"), T("paper", "Paper colour. The column on the left is a shade greener.", { type: "color" }), T("pop", "Highlighter colour. It marks the page you are on, ==marked== words and what a search found.", { type: "color" }),
          T("font", "Font", { type: "select", options: Object.keys(B.fonts).map(k => [k, B.fonts[k].name]) }),
          T("flipped", "Start as a dark page, with ink and paper flipped", { type: "check" }),
          H("Your photo"), T("side", "On the About me page, beside your description", { type: "select", options: [["photo", "Your photo"], ["none", "Nothing. The description runs across the page."]] }),
          T("photoAs", "How the photo is shown", { type: "select", options: [["dots", "As dots, in the colour of the page"], ["plain", "As it is, in its own colours"]] }),
          H("Small things"), T("nav", "The row of pages under your name, in [brackets]", { type: "check" }), T("inkPicker", "The colour list and the Flip button in the footer", { type: "check" }), T("robot", "The robot that walks on the line above the footer", { type: "check" })] })] } }
  };

  /* ---------- how the write page looks ---------- */
  // how the page looks is in src/styles/settings.css

  // what Settings holds: the group, then for each part its key, its name, the pattern it once had on the site (not shown any more) and one line about it
  const NAV = [
    ["Writing", [
      ["diary", "Posts", "p-hatch", "Blog entries. A draft stays here until you publish it."],
      ["brain", "Second brain", "", "Notes on what you learn. Each note is one file, and notes link to each other by name."]]],
    ["Content", [
      ["research", "Research", "p-dots", "Projects and their write-ups."],
      ["bookmarks", "Bookmarks", "p-marks", "Links you find worth keeping: websites, videos, articles, papers. Each can have a line on why."],
      ["programs", "Programs", "p-grid", "Courses, programs and events."],
      ["cv", "CV", "p-cross", "Everything on the CV page."],
      ["now", "Now", "p-bars", "What you are doing these days. It shows on the About me page, under your description. The month under it is set when you save."]]],
    ["Site", [
      ["about", "Profile", "", "Who you are, and how people reach you. The description is the text of the About me page."],
      ["portrait", "Photo", "", "The photo on the About me page."],
      ["pages", "Pages", "", "Which pages the site has, and the line under each page title."],
      ["look", "Appearance", "", "Colours, paper and type."],
      ["words", "Labels", "", "Every label on the site. Change any of them."]]],
    ["Account", [
      ["account", "Sign in", "", "Saving goes to GitHub, with a token that stays in this browser."]]]
  ];
  const TABS = NAV.reduce((all, g) => all.concat(g[1]), []);
  const PROMPTS = ["What did you read today?", "What did you try today?", "What surprised you today?", "What are you stuck on?", "What do you want to remember from today?"];

  /* ---------- the page ---------- */
  B.desk = function (root) {
    if (root.dataset.ready) { $$("textarea", root).forEach(t => { if (t.offsetParent) grow(t); }); return; }
    root.dataset.ready = "1";
    root.className = "desk";

    let session = loadSession(), store = session ? githubStore(session) : demoStore(), posts = [];
    // The posts there are. Signed in, the folder on GitHub says so: every .md file in content/posts is one post.
    // A file is only read again when its text changed. In the demo the list is the one the site was built with.
    const entryOf = (id, text) => { const p = B.readPost(id, text), e = { id: id, title: p.title, date: p.date, draft: p.draft, teaser: p.teaser, words: p.words }; if (p.topic) e.topic = p.topic; return e; };
    async function readIndex() {
      if (!store.list) return sortPosts(posts.slice());
      const files = (await store.list("content/posts")).filter(f => /\.md$/.test(f.name));
      let seen = {}; try { seen = JSON.parse(localStorage.getItem(SEEN) || "{}") || {}; } catch (e) { seen = {}; }
      const keep = {};
      const list = await Promise.all(files.map(async f => {
        const id = f.name.slice(0, -3), old = seen[id];
        if (old && old.sha === f.sha && old.post) { keep[id] = old; return old.post; }
        const post = entryOf(id, await store.read("content/posts/" + f.name));
        keep[id] = { sha: f.sha, post: post };
        return post;
      }));
      try { localStorage.setItem(SEEN, JSON.stringify(keep)); } catch (e) { /* storage is optional */ }
      return sortPosts(list);
    }
    const locked = !session && !B.preview, brand = (B.site().words || {}).brand || B.site().name || "";
    const steps =
      "<ol><li>Open <a href=\"https://github.com/settings/personal-access-tokens/new\" target=\"_blank\" rel=\"noopener\">GitHub’s new token page</a>.</li>" +
      "<li>Give the token a name and an expiry date.</li>" +
      "<li>Under Repository access, pick Only select repositories. Then pick this site’s repo.</li>" +
      "<li>Under Permissions, set Contents to Read and write.</li>" +
      "<li>Create the token, copy it, and paste it here.</li></ol>" +
      '<label><span class="lab">Repo</span><input type="text" id="s-repo" autocomplete="off" spellcheck="false"></label>' +
      '<label><span class="lab">Token</span><input type="password" id="s-token" autocomplete="off" spellcheck="false"></label>' +
      '<div class="c-actions"><button class="primary" type="button" id="s-go">Sign in</button></div><p class="c-msg" id="s-msg" role="status"></p>' +
      '<p class="aside">The token stays in this browser. It is sent to GitHub and nowhere else. Signing out forgets it.</p>';
    const home = '<p class="set-brand"><a href="/">' + esc(brand) + "</a></p>";
    root.innerHTML = locked
      ? '<div class="set-lock">' + home + '<h1 tabindex="-1">Settings</h1><p class="desk-day">This page is private.</p><p class="desk-status" id="desk-status" hidden></p>' +
        '<div class="sign locked" id="desk-sign"><p><b>Sign in with your GitHub token.</b> If you do not have one yet:</p>' + steps + "</div></div>"
      : '<aside class="set-side">' + home + '<p class="set-title">Settings</p>' +
        '<nav class="desk-tabs" role="tablist" aria-label="Settings">' + NAV.map(g => '<p class="set-group">' + g[0] + "</p>" + g[1].map(t => '<button type="button" role="tab" id="tab-' + t[0] + '" data-tab="' + t[0] + '" aria-selected="false"><span>' + t[1] + "</span></button>").join("")).join("") + "</nav>" +
        '<div class="set-foot"><p class="desk-status" id="desk-status"></p><a class="set-back" href="/">Back to the site</a></div></aside>' +
        '<div class="set-main">' + TABS.map(t => '<header class="set-head" id="head-' + t[0] + '" hidden><div><h1 tabindex="-1">' + t[1] + "</h1><p>" + t[3] + '</p></div><div class="set-act" id="act-' + t[0] + '"></div></header>' +
          '<section class="desk-panel" id="panel-' + t[0] + '" role="tabpanel" aria-labelledby="tab-' + t[0] + '" hidden></section>').join("") + "</div>";

    /* signing in and out */
    const status = $("#desk-status", root);
    async function restart() { root.dataset.ready = ""; document.documentElement.classList.remove("desk-focus"); B.overlay.clear(); try { await B.reload(); } catch (e) { /* keeps what is on screen */ } B.desk(root); }
    const signOut = b => twice(b, "Sign out and forget the token?", () => { keepSession(null); restart(); });
    if (!locked) {          // the Account part: the sign-in box, or a line that says where saves go
      const acc = $("#panel-account", root);
      if (store.demo) acc.innerHTML = '<div class="sign" id="desk-sign">' + (B.preview ? "<p><b>This is a preview.</b> Signing in works on the real site.</p>" : "") + steps + "</div>";
      else {
        acc.innerHTML = '<div class="sign"><p>You are signed in on this browser. Every save is one commit to <b>' + esc(session.repo) + '</b>.</p><p class="aside">The token stays in this browser. It is sent to GitHub and nowhere else. Signing out forgets it.</p><div class="c-actions"><button class="linkish" type="button" id="s-out2">Sign out</button></div></div>';
        $("#s-out2", acc).addEventListener("click", e => signOut(e.currentTarget));
        $("#tab-account span", root).textContent = "Account"; $("#head-account h1", root).textContent = "Account";
      }
    }
    const sign = $("#desk-sign", root);
    function drawStatus(extra) {
      if (store.demo) status.innerHTML = "This is a demo. Nothing you do here is saved." + (extra ? " " + esc(extra) : "") + ' <button class="linkish" type="button" id="s-open">Sign in to save</button>';
      else status.innerHTML = "Signed in. Saves go to " + esc(session.repo) + "." + (extra ? " " + esc(extra) : "") + ' <button class="linkish" type="button" id="s-out">Sign out</button>';
      const open = $("#s-open", status), out = $("#s-out", status);
      if (open) open.addEventListener("click", () => { openTab("account"); const t = $("#s-token", root); if (t) t.focus(); });
      if (out) out.addEventListener("click", () => signOut(out));
    }
    if (sign) {
      $("#s-repo", sign).value = (B.site().repo || "");
      $("#s-go", sign).addEventListener("click", async () => {
        const repo = $("#s-repo", sign).value.trim().replace(/^https?:\/\/github\.com\//, "").replace(/\/+$/, ""), token = $("#s-token", sign).value.trim(), m = $("#s-msg", sign);
        if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return say(m, "The repo looks like name/repo.");
        if (!token) return say(m, "Paste the token first.");
        const s = { repo: repo, token: token, branch: "main" };
        say(m, "Checking with GitHub.");
        try { s.branch = await githubStore(s).check(); } catch (e) { return say(m, e.status === 404 ? "GitHub does not show that repo to this token. Check the repo name and the token’s Repository access." : e.status === 401 ? "GitHub did not accept the token. Check that you copied all of it and that it has not expired." : why(e)); }
        keepSession(s); restart();
      });
    }
    if (locked) return;            // nothing else is built until the token is in
    drawStatus();

    /* the parts */
    const built = { account: true }, ready = {};
    const syncTabs = () => {};          // every part is always listed
    syncTabs();
    function openTab(name) {
      TABS.forEach(t => { const on = t[0] === name; $("#tab-" + t[0], root).setAttribute("aria-selected", on ? "true" : "false"); $("#panel-" + t[0], root).hidden = !on; $("#head-" + t[0], root).hidden = !on; });
      root.dataset.tab = name;
      const panel = $("#panel-" + name, root);
      if (!built[name]) { built[name] = true; if (name === "diary") openDiary(panel); else if (name === "brain") openBrain(panel); else if (name === "portrait") openPortrait(panel); else ready[name] = openForm(name, panel); }
      else $$("textarea", panel).forEach(t => { if (t.offsetParent) grow(t); });
    }
    $(".desk-tabs", root).addEventListener("click", e => {
      const b = e.target.closest("button[data-tab]"); if (!b) return;
      if (document.documentElement.classList.contains("desk-focus")) document.documentElement.classList.remove("desk-focus");
      openTab(b.dataset.tab); window.scrollTo(0, 0);
    });

    /* a part that is a form: the boxes, and one bar at the bottom that saves them */
    async function openForm(name, panel) {
      const sc = FORMS[name], act = $("#act-" + name, root);
      panel.innerHTML = '<p class="c-msg">Loading.</p>';
      let data;
      try { data = JSON.parse(await store.read(sc.file)); } catch (e) { if (sc.empty && e && e.status === 404) data = sc.empty(); else { built[name] = false; panel.innerHTML = ""; say(panel.appendChild(el("p", "c-msg")), why(e)); return; } }
      if (sc.fill) sc.fill(data);
      const form = build(sc.schema, data), holder = el("div", "form"), foot = el("div", "c-foot"), actions = el("div", "c-actions"), saveBtn = el("button", "primary", "Save"), m = el("p", "c-msg");
      panel.innerHTML = "";
      saveBtn.type = "button"; m.setAttribute("role", "status");
      holder.appendChild(form.node); actions.appendChild(saveBtn); foot.append(actions, m); panel.append(holder, foot);
      const due = () => { m.textContent = "Not saved yet."; foot.classList.add("due"); };
      holder.addEventListener("input", due);
      holder.addEventListener("click", e => { if (e.target.closest(".mini button, .add")) setTimeout(due, 0); });          // moving, removing and adding change the form too
      // the button beside the title adds one to the first list of the part
      const first = $$(".list", holder).filter(l => !l.parentNode.closest(".card"))[0];
      if (act && first && sc.add) {
        act.innerHTML = '<button class="primary" type="button">' + esc(sc.add) + "</button>";
        act.firstChild.addEventListener("click", () => { first.lastElementChild.click(); const card = first.firstElementChild.lastElementChild; if (card) card.scrollIntoView({ block: "center" }); });
      }
      saveBtn.addEventListener("click", async () => {
        let out = form.get();
        saveBtn.disabled = true; say(m, "Saving.");
        try {
          if (sc.schema.type === "object") {       // other parts may have changed the same file: take it fresh and replace only what this part holds
            let fresh;
            try { fresh = JSON.parse(await store.read(sc.file)); } catch (e) { if (sc.empty && e && e.status === 404) fresh = sc.empty(); else throw e; }
            sc.schema.fields.forEach(f => { if (!f.key) return; if (f.key in out) fresh[f.key] = out[f.key]; else delete fresh[f.key]; });
            if (sc.file === "content/site.json") delete fresh.paper;       // the paper colour lives under look now
            out = fresh;
          }
          if (sc.before) sc.before(out);
          await store.commit("Update " + sc.label.toLowerCase(), [{ path: sc.file, content: JSON.stringify(out, null, 2) + "\n" }]);
          if (sc.saved) sc.saved();
          await B.reload();
          syncTabs();
          foot.classList.remove("due");
          say(m, store.demo ? "Saved in the demo. Reload the page and it is gone." : "Saved. The site shows it in a minute or two.", true);
          B.say("saved");
        } catch (e) { say(m, why(e)); }
        saveBtn.disabled = false;
      });
      $$("textarea", panel).forEach(t => { if (t.offsetParent) grow(t); });
    }

    /* ---------- the portrait: a small pixel editor. Every square is ink, light or empty. ---------- */
    async function openPortrait(panel) {
      const N = 65, CELL = 8;
      panel.innerHTML = '<p class="c-msg">Loading.</p>';
      let rows;
      try { rows = JSON.parse(await store.read("content/portrait.json")).rows; } catch (e) { rows = null; }
      if (!rows || rows.length !== N) rows = Array.from({ length: N }, () => "-".repeat(N));
      let g = rows.map(r => r.split("")), tool = "1", brush = 1, undo = [], photo = null;
      panel.innerHTML =
        '<p class="desk-note">It is made smaller before it is saved, and nothing the camera wrote into the file is kept. It stands on the About me page.</p>' +
        '<div class="ph-now" id="ph-now"></div>' +
        '<div class="pix-tools ph-as" id="ph-as" role="group" aria-label="How the photo is shown"><span>Show it</span><button type="button" data-as="dots">As dots</button><button type="button" data-as="plain">As it is</button></div>' +
        '<p><button class="linkish" type="button" id="ph-pick">Choose a photo</button><input type="file" id="ph-file" accept="image/*" hidden></p><p class="c-msg" id="ph-msg" role="status"></p>' +
        '<div class="pix-old" hidden><h2 class="group-h">The pixel portrait</h2>' +
        '<p class="desk-note">Every square is ink, light or empty. Empty squares are outside the figure. Draw with the mouse or a finger. Under Look you choose which of the two shows.</p>' +
        '<div class="pix"><div><canvas id="pix" width="' + N * CELL + '" height="' + N * CELL + '" aria-label="The portrait, square by square"></canvas></div><div>' +
        '<div class="pix-tools" id="pix-tool" role="group" aria-label="What to draw"><button type="button" data-t="1">Ink</button><button type="button" data-t="0">Light</button><button type="button" data-t="-">Empty</button></div>' +
        '<div class="pix-tools" id="pix-brush" role="group" aria-label="Brush size"><button type="button" data-b="1">Fine</button><button type="button" data-b="3">Wide</button><button type="button" id="pix-undo">Undo</button></div>' +
        '<div class="pix-views" aria-hidden="true"><div class="pv-a" id="pv-a"></div><div class="pv-b" id="pv-b"></div></div>' +
        '<p><button class="linkish" type="button" id="pix-pick">Start from a photo</button><input type="file" id="pix-file" accept="image/*" hidden></p>' +
        '<div id="pix-photo" hidden><label><span class="lab">Lighter or darker</span><input type="range" id="pix-t" min="25" max="75" value="50"></label>' +
        '<label class="check"><input type="checkbox" id="pix-cut" checked> Cut out the background</label></div>' +
        '</div></div><div class="c-actions"><button class="primary" type="button" id="pix-save">Save</button></div><p class="c-msg" id="pix-msg" role="status"></p></div>';
      const cv = $("#pix", panel), ctx = cv.getContext("2d"), m = $("#pix-msg", panel);
      /* the photo: picked, made smaller, saved next to the other pictures, and switched on */
      const pm = $("#ph-msg", panel), showPhoto = () => {          // the photo the way the site shows it now, and which of the two buttons is on
        const at = B.site().photo, look = B.site().look || {}, on = !!at && look.side === "photo", dots = !(look.photoAs ? look.photoAs === "plain" : look.photoDots === false);
        $("#ph-now", panel).innerHTML = !at ? "" : on && dots ? '<canvas data-photo width="4" height="5" role="img" aria-label="The photo that is saved now, as dots"></canvas>' : '<img src="' + B.attr(B.imgSrc(at)) + '" alt="The photo that is saved now">';
        if (on && dots) B.inkPhoto();
        $("#ph-as", panel).hidden = !at;
        $$("#ph-as button", panel).forEach(b => b.setAttribute("aria-pressed", on && (b.dataset.as === "dots") === dots ? "true" : "false"));
      };
      const small = file => new Promise((ok, no) => {
        const fr = new FileReader();
        fr.onerror = () => no(new Error("could not read the picture"));
        fr.onload = () => {
          const img = new Image();
          img.onerror = () => no(new Error("that file is not a picture"));
          img.onload = () => {
            const k = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
            c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
            c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
            ok({ url: c.toDataURL("image/jpeg", 0.86), w: c.width, h: c.height });
          };
          img.src = fr.result;
        };
        fr.readAsDataURL(file);
      });
      showPhoto();
      $("#ph-as", panel).addEventListener("click", async e => {          // one click saves it, and puts the photo beside the description
        const b = e.target.closest("button[data-as]");
        if (!b) return;
        say(pm, "Saving.");
        try {
          const site = JSON.parse(await store.read("content/site.json"));
          site.look = Object.assign({}, site.look, { side: "photo", photoAs: b.dataset.as }); delete site.look.photoDots;
          await store.commit(b.dataset.as === "dots" ? "Show the photo as dots" : "Show the photo as it is", [{ path: "content/site.json", content: JSON.stringify(site, null, 2) + "\n" }]);
          built.look = false;
          await B.reload(); showPhoto();
          say(pm, store.demo ? "Saved in the demo. Reload the page and it is gone." : "Saved. The site shows it in a minute or two.", true);
        } catch (err) { say(pm, err.status === undefined ? "That did not work: " + err.message + "." : why(err)); }
      });
      $("#ph-pick", panel).addEventListener("click", () => $("#ph-file", panel).click());
      $("#ph-file", panel).addEventListener("change", async e => {
        const file = e.target.files[0]; e.target.value = "";
        if (!file) return;
        say(pm, "Saving the photo.");
        try {
          const pic = await small(file), site = JSON.parse(await store.read("content/site.json")), path = "content/img/me-" + Date.now().toString(36) + ".jpg";
          site.photo = path; site.photoSize = [pic.w, pic.h]; site.look = Object.assign({}, site.look, { side: "photo" });
          await store.commit("Change the photo", [{ path: path, base64: pic.url.split(",")[1], dataUrl: pic.url }, { path: "content/site.json", content: JSON.stringify(site, null, 2) + "\n" }]);
          built.look = false;          // the Look tab reads the file again, so it knows the photo is showing
          await B.reload(); showPhoto();
          say(pm, store.demo ? "Saved in the demo. Reload the page and it is gone." : "Saved. The site shows it in a minute or two.", true);
        } catch (err) { say(pm, err.status === undefined ? "That did not work: " + err.message + "." : why(err)); }
      });
      function paint() {
        const cs = getComputedStyle(document.documentElement), ink = cs.getPropertyValue("--a").trim(), paper = cs.getPropertyValue("--b").trim();
        ctx.fillStyle = paper; ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.fillStyle = ink;
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          if (g[y][x] === "1") ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
          else if (g[y][x] === "-") ctx.fillRect(x * CELL + 3, y * CELL + 3, 2, 2);          // a dot marks an empty square
        }
        const svg = B.portraitSvg(g.map(r => r.join("")));
        $("#pv-a", panel).innerHTML = svg; $("#pv-b", panel).innerHTML = svg;
        $$("#pix-tool button", panel).forEach(b => b.setAttribute("aria-pressed", b.dataset.t === tool ? "true" : "false"));
        $$("#pix-brush button[data-b]", panel).forEach(b => b.setAttribute("aria-pressed", Number(b.dataset.b) === brush ? "true" : "false"));
      }
      const keepUndo = () => { undo.push(g.map(r => r.join(""))); if (undo.length > 40) undo.shift(); };
      function dab(e) {
        const r = cv.getBoundingClientRect(), cx = Math.floor((e.clientX - r.left) / r.width * N), cy = Math.floor((e.clientY - r.top) / r.height * N), h = (brush - 1) / 2;
        for (let y = cy - h; y <= cy + h; y++) for (let x = cx - h; x <= cx + h; x++) if (y >= 0 && y < N && x >= 0 && x < N) g[y][x] = tool;
        paint(); m.textContent = "Not saved yet.";
      }
      let down = false;
      cv.addEventListener("pointerdown", e => { e.preventDefault(); down = true; keepUndo(); try { cv.setPointerCapture(e.pointerId); } catch (err) { /* not needed */ } dab(e); });
      cv.addEventListener("pointermove", e => { if (down) dab(e); });
      ["pointerup", "pointercancel"].forEach(t => cv.addEventListener(t, () => { down = false; }));
      $("#pix-tool", panel).addEventListener("click", e => { const b = e.target.closest("button[data-t]"); if (b) { tool = b.dataset.t; paint(); } });
      $("#pix-brush", panel).addEventListener("click", e => {
        const b = e.target.closest("button"); if (!b) return;
        if (b.id === "pix-undo") { const last = undo.pop(); if (last) { g = last.map(r => r.split("")); m.textContent = "Not saved yet."; } } else brush = Number(b.dataset.b);
        paint();
      });

      /* a photo becomes squares: the background is cut away, then each square is ink or light */
      function convert() {
        const K = 4, S = N * K, c = document.createElement("canvas"); c.width = c.height = S;
        const x2 = c.getContext("2d"), w = photo.naturalWidth, h = photo.naturalHeight, k = Math.max(S / w, S / h);
        x2.fillStyle = "#fff"; x2.fillRect(0, 0, S, S); x2.drawImage(photo, (S - w * k) / 2, (S - h * k) / 2, w * k, h * k);
        const d = x2.getImageData(0, 0, S, S).data, gray = new Float32Array(S * S), bg = new Uint8Array(S * S);
        for (let i = 0; i < S * S; i++) gray[i] = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255;
        const sorted = Array.from(gray).sort((a, b) => a - b), lo = sorted[Math.floor(S * S * 0.02)], hi = sorted[Math.floor(S * S * 0.98)], span = Math.max(0.05, hi - lo);
        if ($("#pix-cut", panel).checked) {           // squares like the top corners, reached from the edges, are background
          let r0 = 0, g0 = 0, b0 = 0, n = 0;
          [[2, 2], [S - 3, 2], [2, 12], [S - 3, 12], [12, 2], [S - 13, 2]].forEach(p => { const i = (p[1] * S + p[0]) * 4; r0 += d[i]; g0 += d[i + 1]; b0 += d[i + 2]; n++; });
          r0 /= n; g0 /= n; b0 /= n;
          const like = i => Math.abs(d[i * 4] - r0) + Math.abs(d[i * 4 + 1] - g0) + Math.abs(d[i * 4 + 2] - b0) < 60, stack = [];
          const seed = i => { if (!bg[i] && like(i)) { bg[i] = 1; stack.push(i); } };
          for (let x = 0; x < S; x++) seed(x);
          for (let y = 0; y < S; y++) { seed(y * S); seed(y * S + S - 1); }
          while (stack.length) { const i = stack.pop(), x = i % S, y = (i - x) / S; if (x > 0) seed(i - 1); if (x < S - 1) seed(i + 1); if (y > 0) seed(i - S); if (y < S - 1) seed(i + S); }
        }
        const dark = [], fig = [];
        for (let cy = 0; cy < N; cy++) { dark.push([]); fig.push([]); for (let cx = 0; cx < N; cx++) {
          let sum = 0, n = 0;
          for (let y = 0; y < K; y++) for (let x = 0; x < K; x++) { const i = (cy * K + y) * S + cx * K + x; if (!bg[i]) { sum += 1 - Math.min(1, Math.max(0, (gray[i] - lo) / span)); n++; } }
          fig[cy].push(n >= K * K / 2); dark[cy].push(n ? sum / n : 0);
        } }
        const t = Number($("#pix-t", panel).value) / 100;
        g = dark.map((row, cy) => row.map((v, cx) => {
          if (!fig[cy][cx]) return "-";
          let sum = 0, n = 0;           // a square a good deal darker than what is around it is ink too: that keeps eyes and mouth
          for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) if (y >= 0 && y < N && x >= 0 && x < N && fig[y][x]) { sum += dark[y][x]; n++; }
          return v >= 1 - t || v - sum / n > 0.11 ? "1" : "0";
        }));
        paint(); m.textContent = "Not saved yet.";
      }
      $("#pix-pick", panel).addEventListener("click", () => $("#pix-file", panel).click());
      $("#pix-file", panel).addEventListener("change", e => {
        const file = e.target.files[0]; e.target.value = ""; if (!file) return;
        const fr = new FileReader();
        fr.onload = () => { const img = new Image(); img.onload = () => { photo = img; keepUndo(); $("#pix-photo", panel).hidden = false; convert(); }; img.onerror = () => say(m, "That file is not a picture."); img.src = fr.result; };
        fr.readAsDataURL(file);
      });
      $("#pix-t", panel).addEventListener("input", () => { if (photo) convert(); });
      $("#pix-cut", panel).addEventListener("change", () => { if (photo) convert(); });
      $("#pix-save", panel).addEventListener("click", async () => {
        const btn = $("#pix-save", panel); btn.disabled = true; say(m, "Saving.");
        try {
          await store.commit("Update the portrait", [{ path: "content/portrait.json", content: JSON.stringify({ rows: g.map(r => r.join("")) }, null, 1) + "\n" }]);
          await B.reload();
          say(m, store.demo ? "Saved in the demo. Reload the page and it is gone." : "Saved. The site shows it in a minute or two.", true);
        } catch (e) { say(m, why(e)); }
        btn.disabled = false;
      });
      paint();
    }

    /* ---------- the diary ---------- */
    /* the second brain: the notes, one note open at a time, and how the second brain shows on the site.
       A note is a file in content/brain/notes. Its name is its title, and other notes link to it by that name. */
    async function openBrain(panel) {
      const K = B.brain, act = $("#act-brain", root);
      panel.innerHTML =
        '<div class="p-list" id="n-list"><p class="c-msg" id="n-msg" role="status"></p><p class="n-facts" id="n-facts"></p>' +
        '<div class="n-pick"><input type="search" id="n-find" placeholder="Find a note" aria-label="Find a note" autocomplete="off">' +
        '<label>Show <select id="n-show" aria-label="Which notes to show"></select></label><label>Topic <select id="n-topic" aria-label="Topic"></select></label><label>Order <select id="n-order" aria-label="Order"><option value="name">By name</option><option value="new">Newest first</option><option value="links">Most linked first</option><option value="words">Longest first</option></select></label></div>' +
        '<ul class="e-list" id="n-rows"></ul><p class="c-msg" id="n-none" hidden></p>' +
        '<div id="n-wanted"></div>' +
        '<p class="n-more"><button class="linkish" type="button" id="n-about">The About page of the second brain</button></p></div>' +
        '<div class="p-edit" id="n-edit" hidden><div class="c-bar"><button class="linkish c-back" type="button" id="n-back">All notes</button><p class="c-mode" id="n-mode"></p>' + WAYS("n-focus") + '</div>' +
        '<div class="form" id="n-form"></div><div class="form" id="n-back-links"></div>' +
        '<div class="c-foot"><div class="c-actions"><button class="primary" type="button" id="n-save">Save</button><button class="linkish" type="button" id="n-delete" hidden>Delete</button></div><p class="c-msg" id="n-say" role="status"></p></div></div>';
      act.innerHTML = '<button class="primary" type="button" id="n-new">New note</button><button class="linkish" type="button" id="n-options">Options</button>';
      const list = $("#n-list", panel), rows = $("#n-rows", panel), find = $("#n-find", panel), msg = $("#n-msg", panel), edit = $("#n-edit", panel), form = $("#n-form", panel), linked = $("#n-back-links", panel);
      const facts = $("#n-facts", panel), showSel = $("#n-show", panel), topicSel = $("#n-topic", panel), orderSel = $("#n-order", panel), none = $("#n-none", panel), wantedBox = $("#n-wanted", panel);
      const saveBtn = $("#n-save", panel), delBtn = $("#n-delete", panel), sayAt = $("#n-say", panel), foot = $(".c-foot", edit), mode = $("#n-mode", panel), back = $("#n-back", panel);
      const DAY = /^\d{4}-\d{2}-\d{2}$/, nameOf = path => path.split("/").pop().replace(/\.md$/i, ""), idOf = n => K.slug(nameOf(n.path));
      const plural = (n, one, many) => n + " " + (n === 1 ? one : many);
      // the names of the three stages are hers to set, under Options
      const stages = () => { const s = ((B.site().brain || {}).stages) || {}; return [["", "Not said"], ["seed", s.seed || "A first thought"], ["growing", s.growing || "Still growing"], ["settled", s.settled || "Settled"]]; };
      const label = s => (stages().find(x => x[0] === s) || ["", ""])[1];
      let notes = [], cur = null, f = null, dirty = false, view = "note";

      // what the list needs to know about a note, read from the text of its file
      const entry = (path, text) => {
        const p = K.front(text), m = p.meta, day = String(m.updated || m.date || "").slice(0, 10);
        return { path: path, title: String(m.title || nameOf(path)), date: DAY.test(day) ? day : "", status: String(m.status || ""), tags: K.listOf(m.tags), draft: String(m.draft) === "true", words: words(K.plain(p.body)), links: K.linksOf(p.body) };
      };
      // The notes there are. Signed in, the folder on GitHub says so, and a file is only read again when its text changed.
      // In the demo the list is the one the site was built with.
      async function readNotes() {
        if (!store.list) return (B.notes || []).map(n => Object.assign({ words: 0, links: [] }, n));
        const dir = K.NOTES.replace(/\/$/, ""), files = (await store.list(dir)).filter(x => /\.md$/i.test(x.name));
        let seen = {}; try { seen = JSON.parse(localStorage.getItem("desk-notes-2") || "{}") || {}; } catch (e) { seen = {}; }
        const keep = {};
        const got = await Promise.all(files.map(async x => {
          const old = seen[x.name];
          if (old && old.sha === x.sha && old.note) { keep[x.name] = old; return old.note; }
          const note = entry(K.NOTES + x.name, await store.read(K.NOTES + x.name));
          keep[x.name] = { sha: x.sha, note: note };
          return note;
        }));
        try { localStorage.setItem("desk-notes-2", JSON.stringify(keep)); } catch (e) { /* storage is optional */ }
        return got;
      }

      /* ---------- how the notes hang together: links in and out, and the names that have no note yet ---------- */
      let web = { ins: new Map(), outs: new Map(), wanted: [] };
      function weave() {
        const ids = new Map(notes.map(n => [idOf(n), n])), ins = new Map(notes.map(n => [n, []])), outs = new Map(), wanted = new Map();
        notes.forEach(n => {
          const there = [];
          (n.links || []).forEach(l => {
            const to = ids.get(l.id);
            if (to && to !== n) { there.push(to); ins.get(to).push(n); }
            else if (!to) { const w = wanted.get(l.id) || { name: l.name, from: [] }; if (w.from.indexOf(n) < 0) w.from.push(n); wanted.set(l.id, w); }
          });
          outs.set(n, there);
        });
        web = { ins: ins, outs: outs, wanted: Array.from(wanted.values()).sort((a, b) => b.from.length - a.from.length || a.name.localeCompare(b.name)) };
      }

      /* ---------- the list ---------- */
      function fillPickers() {
        const keepShow = showSel.value, keepTopic = topicSel.value, topics = Array.from(new Set(notes.reduce((all, n) => all.concat(n.tags), []))).sort((a, b) => a.localeCompare(b));
        showSel.innerHTML = [["", "All notes"]].concat(stages().slice(1), [["off", "Kept off the site"], ["loose", "With no topic"], ["alone", "With no links"]]).map(o => '<option value="' + B.attr(o[0]) + '">' + esc(o[1]) + "</option>").join("");
        topicSel.innerHTML = '<option value="">All topics</option>' + topics.map(t => '<option value="' + B.attr(t) + '">' + esc(t) + "</option>").join("");
        showSel.value = keepShow; if (showSel.selectedIndex < 0) showSel.selectedIndex = 0;
        topicSel.value = keepTopic; if (topicSel.selectedIndex < 0) topicSel.selectedIndex = 0;
      }
      function drawList() {
        weave(); fillPickers();
        const n = notes.length, alone = notes.filter(x => !web.ins.get(x).length && !web.outs.get(x).length).length;
        const links = notes.reduce((sum, x) => sum + web.outs.get(x).length, 0), topics = new Set(notes.reduce((all, x) => all.concat(x.tags), [])).size;
        facts.textContent = n ? [plural(n, "note", "notes"), plural(links, "link between them", "links between them"), plural(topics, "topic", "topics"), web.wanted.length ? web.wanted.length + " not written yet" : "", alone ? alone + " with no links" : "", notes.filter(x => x.draft).length ? notes.filter(x => x.draft).length + " kept off the site" : ""].filter(Boolean).join(". ") + "." : "";
        const q = find.value.trim().toLowerCase(), show = showSel.value, topic = topicSel.value, order = orderSel.value;
        const got = notes.filter(x => {
          if (q && (x.title + " " + x.tags.join(" ")).toLowerCase().indexOf(q) < 0) return false;
          if (topic && x.tags.indexOf(topic) < 0) return false;
          if (show === "off") return x.draft;
          if (show === "loose") return !x.tags.length;
          if (show === "alone") return !web.ins.get(x).length && !web.outs.get(x).length;
          return !show || x.status === show;
        }).sort((a, b) => order === "new" ? (a.date < b.date ? 1 : a.date > b.date ? -1 : 0) || a.title.localeCompare(b.title)
          : order === "links" ? (web.ins.get(b).length + web.outs.get(b).length) - (web.ins.get(a).length + web.outs.get(a).length) || a.title.localeCompare(b.title)
          : order === "words" ? b.words - a.words || a.title.localeCompare(b.title) : a.title.localeCompare(b.title));
        rows.hidden = !got.length;
        rows.innerHTML = got.map(x => {
          const about = [x.tags.join(", "), plural(web.ins.get(x).length, "link in", "links in") + ", " + web.outs.get(x).length + " out", x.words ? plural(x.words, "word", "words") : ""].filter(Boolean).join(" · ");
          return '<li data-path="' + B.attr(x.path) + '"><span class="e-main"><button class="e-open" type="button">' + esc(x.title) + '</button><span class="e-teaser">' + esc(about) + "</span></span>" +
            (x.draft ? '<span class="e-state draft">Kept off the site</span>' : x.status ? '<span class="e-state">' + esc(label(x.status)) + "</span>" : "<span></span>") +
            '<span class="when">' + (x.date ? B.niceDate(x.date) : "") + '</span><span class="e-do"><button class="linkish" type="button" data-do="delete">Delete</button></span></li>';
        }).join("");
        none.hidden = !!got.length;
        if (!got.length) say(none, n ? "No note fits. Change what is shown above." : "No notes yet. New note starts the first one.");
        // names that notes point to and that have no note yet: each can be started from here
        wantedBox.innerHTML = web.wanted.length ? '<h3 class="group-h">Not written yet</h3><p class="desk-note">Names that notes link to and that have no note. Write it starts one under that name.</p><ul class="e-list n-wanted">' +
          web.wanted.map(w => '<li><span class="e-main"><b>' + esc(w.name) + '</b><span class="e-teaser">from ' + esc(w.from.map(x => x.title).join(", ")) + '</span></span><span></span><span></span><span class="e-do"><button class="linkish" type="button" data-write="' + B.attr(w.name) + '">Write it</button></span></li>').join("") + "</ul>" : "";
      }
      [find, showSel, topicSel, orderSel].forEach(x => x.addEventListener("input", drawList));

      // a note is written on the same page as a post: Write, Side by side, Read and Focus work the same way
      const look = ways($(".c-bar", edit), () => ({ composer: $(".composer", form), title: f && f.title, text: f && f.text }));
      const show = which => { if (which !== "edit" && look.on()) look.focus(false); list.hidden = which !== "list"; edit.hidden = which !== "edit"; act.hidden = which !== "list"; root.dataset.note = which === "edit" ? "1" : ""; window.scrollTo(0, 0); };
      const due = () => { dirty = true; sayAt.textContent = "Not saved yet."; foot.classList.add("due"); };
      form.addEventListener("input", due);
      form.addEventListener("change", due);
      const fire = node => node.dispatchEvent(new Event("input", { bubbles: true }));

      /* ---------- one note open: its name, a few lines about it, its text, and what links to it ----------
         n is the note from the list, nothing for a new one, "about" for the About page.
         It is laid out as a post is: the title, the date and the rest in one row, the buttons, the text, and beside it how it will look. */
      function openNote(n, text, title) {
        const about = n === "about", note = about ? null : n, parsed = K.front(text || ""), m = parsed.meta;
        view = "note"; cur = { note: note, meta: m, about: about }; f = {}; dirty = false;
        form.className = "n-write"; edit.dataset.kind = "note"; linked.innerHTML = "";
        form.innerHTML = '<div class="composer"><div class="sheet">' +
          (about ? '<p class="c-about">The About page of the second brain. Links to notes work in it.</p>'
            : '<textarea class="c-title" id="n-title" rows="1" spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off" placeholder="Title" aria-label="Title. It is the name of the file, and other notes link to it by this name."></textarea>' +
              '<div class="c-row"><label>Date <input id="n-date" type="date" aria-label="Date. The day you last worked on it."></label><button class="linkish n-today" type="button" id="n-today">Today</button>' +
              '<label>Stage <select id="n-status" aria-label="How far along it is"></select></label></div>' +
              '<div class="c-row n-topics"><label>Topics <input id="n-tags" type="text" placeholder="with commas between them, a slash for a main category: Code puzzles/neetcode-250" autocomplete="off"></label></div><p class="n-chips" id="n-chips" hidden></p>') +
          '<div id="n-tools"></div>' +
          '<p class="c-hint">Type <kbd>/</kbd> on a new line to put something in. <kbd>[[</kbd>a name<kbd>]]</kbd> links to another note, written or not.</p>' +
          '<textarea class="c-text" id="n-text" spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off" aria-label="' + (about ? "The About page" : "The note") + '" placeholder="What did you learn?"></textarea>' +
          '<p class="n-count" id="n-count"></p>' +
          (about ? "" : '<label><span class="lab">One line that shows in lists. Optional. Without it, the first words of the note are used.</span><input id="n-summary" type="text" autocomplete="off"></label>' +
            '<label class="check"><input type="checkbox" id="n-draft"><span>Keep it off the site for now</span></label>') +
          '</div><div class="c-preview"><p class="c-label">How it will look</p><article class="reader"><h1 id="n-p-title"></h1><p class="meta" id="n-p-meta"></p><div class="body s-body" id="n-p-body"></div></article></div></div>';
        const t = $("#n-text", form), composer = $(".composer", form);
        t.value = parsed.body.replace(/\s+$/, "");
        if (!about) {
          f.title = $("#n-title", form); f.title.value = note ? note.title : title || "";
          f.title.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); t.focus(); } });
          f.title.addEventListener("input", () => { if (/\n/.test(f.title.value)) f.title.value = f.title.value.replace(/\s*\n\s*/g, " "); grow(f.title); });
          f.date = $("#n-date", form); f.date.value = note ? note.date : today();
          $("#n-today", form).addEventListener("click", () => { f.date.value = today(); fire(f.date); });
          f.status = $("#n-status", form); stages().forEach(o => { const op = el("option"); op.value = o[0]; op.textContent = o[1]; f.status.appendChild(op); });
          f.status.value = note ? note.status : "seed"; if (f.status.selectedIndex < 0) f.status.selectedIndex = 0;
          // the topics, and the ones other notes already have, to pick from
          f.tags = $("#n-tags", form); f.tags.value = note ? note.tags.join(", ") : "";
          const used = Array.from(new Set(notes.reduce((all, x) => all.concat(x.tags), []))).sort((a, b) => a.localeCompare(b)), chips = $("#n-chips", form);
          if (used.length) {
            const paint = () => { const have = K.listOf(f.tags.value); $$("button", chips).forEach(b => b.setAttribute("aria-pressed", have.indexOf(b.textContent) >= 0 ? "true" : "false")); };
            chips.innerHTML = used.map(x => '<button type="button">' + esc(x) + "</button>").join(""); chips.hidden = false;
            chips.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const have = K.listOf(f.tags.value), at = have.indexOf(b.textContent); if (at >= 0) have.splice(at, 1); else have.push(b.textContent); f.tags.value = have.join(", "); fire(f.tags); });
            f.tags.addEventListener("input", paint); paint();
          }
          f.summary = $("#n-summary", form); f.summary.value = String(m.summary || "");
          f.draft = $("#n-draft", form); f.draft.checked = String(m.draft) === "true";
        }
        // the text, with the same writing help as a post
        smart(t); f.text = t;
        $("#n-tools", form).replaceWith(toolbar(t, { links: true }).bar);
        $(".c-hint", form).insertAdjacentElement("afterend", fmtHelp());
        t.addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "s") { e.preventDefault(); saveNote(); } });
        // beside it, how it will read. Under it, how long it is, which notes it links to, and which names have no note yet.
        const there = id => notes.find(x => idOf(x) === id && x !== note);
        const known = id => (there(id) ? "#" : "");          // a link to a note that is there, or to one that is not written yet
        const pTitle = $("#n-p-title", form), pMeta = $("#n-p-meta", form), pBody = $("#n-p-body", form), count = $("#n-count", form);
        const paint = () => {
          pTitle.textContent = about ? "About" : f.title.value.trim() || "Title";
          pMeta.textContent = about ? "" : [DAY.test(f.date.value) ? B.niceDate(f.date.value) : "", f.status.value ? label(f.status.value) : ""].filter(Boolean).join(" · ");
          pBody.innerHTML = K.renderText(t.value, known).html || "<p>Your words show up here as you write.</p>";
          const out = K.linksOf(t.value), have = out.filter(l => there(l.id)).map(l => there(l.id).title), miss = out.filter(l => !there(l.id)).map(l => l.name);
          count.textContent = [plural(words(K.plain(t.value)), "word", "words"), have.length ? "Links to " + have.join(", ") : "No links to other notes yet", miss.length ? "Not written yet: " + miss.join(", ") : ""].filter(Boolean).join(". ") + ".";
        };
        composer.addEventListener("input", paint); composer.addEventListener("change", paint);
        pBody.addEventListener("click", e => e.preventDefault());          // its links lead nowhere here
        paint(); look.first();
        // the notes that link to this one: each can be opened from here
        if (note && web.ins.get(note) && web.ins.get(note).length) {
          linked.innerHTML = '<h3 class="group-h">Linked from</h3><p class="desk-note">The notes that link to this one. A new title would break these links.</p><ul class="e-list">' +
            web.ins.get(note).map(x => '<li><span class="e-main"><button class="e-open" type="button" data-go="' + B.attr(x.path) + '">' + esc(x.title) + "</button></span><span></span><span></span><span></span></li>").join("") + "</ul>";
        }
        mode.textContent = about ? "About" : note ? "Note" : "New note";
        delBtn.hidden = !note; saveBtn.hidden = false;
        sayAt.textContent = ""; foot.classList.remove("due");
        show("edit");
        requestAnimationFrame(() => { if (f.title) grow(f.title); (f.title && !note && !title ? f.title : t).focus({ preventScroll: true }); });
      }
      async function openFile(n) {
        const path = n === "about" ? K.ABOUT : n.path;
        say(msg, "Opening.");
        let text = "";
        try { text = await store.read(path); } catch (e) { if (!(n === "about" && e && e.status === 404)) { say(msg, why(e)); return; } }
        msg.textContent = "";
        openNote(n, text);
      }

      async function saveNote() {
        const about = cur.about, body = f.text.value;
        const meta = Object.assign({}, cur.meta), changes = [];
        let path = K.ABOUT, title = "";
        if (!about) {
          title = f.title.value.replace(/\s+/g, " ").trim();
          const name = K.fileName(title);
          if (!name) { say(sayAt, "The note needs a title."); f.title.focus(); return; }
          const clash = notes.find(x => x !== cur.note && idOf(x) === K.slug(name));
          if (clash) { say(sayAt, "Another note already has this name: " + clash.title + "."); f.title.focus(); return; }
          path = cur.note && K.fileName(cur.note.title) === name ? cur.note.path : K.NOTES + name + ".md";
          delete meta.updated;                                       // the date below is the one that counts
          if (name === title) delete meta.title; else meta.title = title;          // the name of the file is the title. A title with signs a file name cannot hold is written into the file as well.
          meta.date = DAY.test(f.date.value) ? f.date.value : today();
          meta.tags = K.listOf(f.tags.value);
          meta.status = f.status.value;
          meta.summary = f.summary.value.replace(/\s+/g, " ").trim();
          if (f.draft.checked) meta.draft = true; else delete meta.draft;
          if (cur.note && cur.note.path !== path) changes.push({ path: cur.note.path, content: null });          // a new name: the file with the old one goes
        }
        const text = K.joinNote(meta, body), renamed = changes.length > 0;
        changes.unshift({ path: path, content: text });
        saveBtn.disabled = true; say(sayAt, "Saving.");
        try {
          await store.commit(about ? "Update the About page of the second brain" : (cur.note ? "Update note: " : "Add note: ") + title, changes);
          if (!about) {
            const fresh = entry(path, text);
            if (cur.note) notes[notes.indexOf(cur.note)] = fresh; else notes.push(fresh);
            cur.note = fresh; delBtn.hidden = false; mode.textContent = "Note"; weave();
          }
          cur.meta = K.front(text).meta; dirty = false; foot.classList.remove("due");
          say(sayAt, (store.demo ? "Saved in the demo. Reload the page and it is gone." : "Saved. The site shows it in a minute or two.") + (renamed ? " Links that used the old name now lead to a note that is not written." : "") + (!about && K.fileName(title) !== title ? " Other notes link to it as [[" + K.fileName(title) + "]]." : ""), true);
        } catch (e) { say(sayAt, why(e)); }
        saveBtn.disabled = false;
      }

      /* ---------- options: how the second brain shows on the site. They are kept in site.json. ---------- */
      let opts = null;
      async function openOptions() {
        say(msg, "Opening.");
        let site, aboutIntro = "";
        try { site = JSON.parse(await store.read("content/site.json")); } catch (e) { say(msg, why(e)); return; }
        try { aboutIntro = String(K.front(await store.read(K.ABOUT)).meta.intro || ""); } catch (e) { /* no About page yet */ }
        msg.textContent = "";
        const o = site.brain || {}, st = o.stages || {};
        const data = { name: (site.words || {}).brain || B.defaults.words.brain || "Second brain", intro: o.intro != null ? o.intro : aboutIntro, map: o.map === true, latest: Number(o.latest) > 0 ? Number(o.latest) : 8, edit: o.edit !== false,
          stages: { seed: st.seed || "A first thought", growing: st.growing || "Still growing", settled: st.settled || "Settled" } };
        opts = build({ type: "object", fields: [
          H("On the site"),
          T("name", "Its name, in the links beside the pages and as the title of its overview"),
          T("intro", "The line under the title of the overview", { type: "area" }),
          T("latest", "How many notes the overview lists under Changed last"),
          T("map", "Show the map of notes on the overview", { type: "check" }),
          T("edit", "Under a note, show the link that opens its file on GitHub", { type: "check", on: true }),
          H("The stages of a note"), N("A note says how far along it is. These are the names of the three stages, on the site and here."),
          T("stages", "", { type: "object", fields: [T("seed", "The first stage. Its mark is a ring."), T("growing", "The second. Its mark is half a dot."), T("settled", "The third. Its mark is a full dot.")] })] }, data);
        view = "options"; cur = null; dirty = false;
        form.className = "form"; edit.dataset.kind = "options"; form.innerHTML = ""; linked.innerHTML = ""; form.appendChild(opts.node);
        mode.textContent = "Options"; delBtn.hidden = true; saveBtn.hidden = false;
        sayAt.textContent = ""; foot.classList.remove("due");
        show("edit");
        requestAnimationFrame(() => $$("textarea", form).forEach(grow));
      }
      async function saveOptions() {
        const out = opts.get(), latest = Math.max(1, Math.min(50, parseInt(out.latest, 10) || 8));
        saveBtn.disabled = true; say(sayAt, "Saving.");
        try {
          const fresh = JSON.parse(await store.read("content/site.json"));       // other parts may have changed the same file: take it fresh
          fresh.brain = { intro: String(out.intro || "").replace(/\s+/g, " ").trim(), map: !!out.map, latest: latest, edit: !!out.edit, stages: { seed: String(out.stages.seed || "").trim() || "A first thought", growing: String(out.stages.growing || "").trim() || "Still growing", settled: String(out.stages.settled || "").trim() || "Settled" } };
          fresh.words = Object.assign({}, fresh.words, { brain: String(out.name || "").trim() || "Second brain" });
          await store.commit("Update the second brain options", [{ path: "content/site.json", content: JSON.stringify(fresh, null, 2) + "\n" }]);
          try { await B.reload(); } catch (e) { /* the page keeps what it shows */ }
          dirty = false; foot.classList.remove("due");
          say(sayAt, store.demo ? "Saved in the demo. Reload the page and it is gone." : "Saved. The site shows it in a minute or two.", true);
        } catch (e) { say(sayAt, why(e)); }
        saveBtn.disabled = false;
      }

      const remove = (n, button, after) => twice(button, "Really delete?", async () => {
        try {
          await store.commit("Delete note: " + n.title, [{ path: n.path, content: null }]);
          notes.splice(notes.indexOf(n), 1);
          drawList(); if (after) after();
          say(msg, store.demo ? "Deleted in the demo. Reload the page and it is back." : "Deleted. The site shows it in a minute or two.", true);
        } catch (e) { say(after ? sayAt : msg, why(e)); }
      });
      const leave = () => { drawList(); msg.textContent = ""; show("list"); };
      // leaving a note or the options with something unsaved asks once more
      const sure = (button, then) => { if (dirty) twice(button, "Leave without saving?", then); else then(); };

      saveBtn.addEventListener("click", () => (view === "options" ? saveOptions() : saveNote()));
      delBtn.addEventListener("click", () => { if (cur && cur.note) remove(cur.note, delBtn, () => show("list")); });
      back.addEventListener("click", () => sure(back, leave));
      $("#n-new", act).addEventListener("click", () => { msg.textContent = ""; openNote(null, ""); });
      $("#n-options", act).addEventListener("click", openOptions);
      $("#n-about", panel).addEventListener("click", () => openFile("about"));
      rows.addEventListener("click", e => {
        const li = e.target.closest("li"); if (!li) return;
        const n = notes.find(x => x.path === li.dataset.path); if (!n) return;
        if (e.target.closest('[data-do="delete"]')) remove(n, e.target.closest("button"));
        else if (e.target.closest(".e-open")) openFile(n);
      });
      wantedBox.addEventListener("click", e => { const b = e.target.closest("[data-write]"); if (b) { msg.textContent = ""; openNote(null, "", b.dataset.write); } });
      linked.addEventListener("click", e => { const b = e.target.closest("[data-go]"); if (!b) return; const n = notes.find(x => x.path === b.dataset.go); if (n) sure(b, () => { show("list"); openFile(n); }); });

      say(msg, "Loading.");
      try { notes = await readNotes(); msg.textContent = ""; drawList(); }
      catch (e) { say(msg, why(e)); }
    }

    function openDiary(panel) {
      panel.innerHTML =
        '<div class="garden" id="garden" hidden></div><p class="garden-says" id="garden-says" hidden></p>' +
        '<div class="p-list" id="p-list"><p class="c-msg" id="p-msg" role="status"></p><div id="entries"></div></div>' +
        '<div class="p-edit" id="p-edit" hidden>' +
        '<div class="c-bar"><button class="linkish c-back" type="button" id="p-back">All posts</button><p class="c-mode" id="c-mode"></p>' +
        WAYS("c-focus") +
        '<span class="c-io"><button class="linkish" type="button" id="c-import">Bring in a note</button><input type="file" id="c-note" accept=".md,.markdown,.txt,text/markdown,text/plain" hidden><button class="linkish" type="button" id="c-export">Save as a note</button></span></div>' +
        '<div class="composer" data-view="both"><div class="sheet">' +
        '<textarea class="c-title" id="c-title" rows="1" spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off" placeholder="Title" aria-label="Title"></textarea>' +
        '<div class="c-row"><label>Date <input id="c-date" type="date" aria-label="Date"></label><label>Topic <select id="c-topic" aria-label="Topic"></select></label><span id="c-count"></span><span id="c-kept"></span></div>' +
        '<div id="c-tools"></div><input type="file" id="c-file" accept="image/png,image/jpeg,image/gif,image/webp" hidden>' +
        '<p class="c-hint">Type <kbd>/</kbd> on a new line to put something in. A picture can be pasted or dropped into the text.</p>' +
        '<textarea class="c-text" id="c-text" spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off" aria-label="The post" placeholder="' + PROMPTS[Math.floor(Date.now() / 864e5) % PROMPTS.length] + '"></textarea>' +
        '<label><span class="lab">One line under the title in the list of posts. Optional. A draft with this line shows on the Blog page under Half written.</span><input id="c-teaser" type="text" autocomplete="off"></label>' +
        '</div><div class="c-preview"><p class="c-label">How it will look</p><article class="reader"><h1 id="p-title"></h1><p class="meta" id="p-date"></p><div class="body" id="p-body"></div></article></div></div>' +
        '<div class="c-foot"><div class="c-actions"><button class="primary" type="button" id="c-publish">Publish</button><button class="linkish" type="button" id="c-draft">Save as draft</button><button class="linkish" type="button" id="c-new">Start over</button><button class="linkish" type="button" id="c-delete" hidden>Delete</button></div><p class="c-msg" id="c-msg" role="status"></p></div>' +
        "</div>";
      const garden = $("#garden", panel), gardenSays = $("#garden-says", panel), entries = $("#entries", panel);
      const title = $("#c-title", panel), date = $("#c-date", panel), text = $("#c-text", panel), teaser = $("#c-teaser", panel), topic = $("#c-topic", panel);
      // the topics come from Settings, Pages. A post keeps a topic that is no longer in that list.
      const setTopics = v => { const list = (B.site().topics || []).map(t => String(t || "").trim()).filter(Boolean); if (v && list.indexOf(v) < 0) list.push(v); topic.innerHTML = '<option value="">None</option>' + list.map(t => '<option value="' + B.attr(t) + '">' + esc(t) + "</option>").join(""); topic.value = v || ""; };
      const pub = $("#c-publish", panel), dr = $("#c-draft", panel), fresh = $("#c-new", panel), del = $("#c-delete", panel), msg = $("#c-msg", panel), mode = $("#c-mode", panel);
      let cur = { id: null, wasDraft: true }, dirty = false, keepTimer = null;

      /* the garden */
      function drawGarden(celebrate) {
        const have = new Set(posts.filter(p => !p.draft && p.date).map(p => p.date));
        const streakAt = d => { let n = 0; while (have.has(d) && n < 400) { n++; d = dayBefore(d); } return n; };
        const days = []; let d = today();
        for (let i = 0; i < 28; i++) { days.unshift(d); d = dayBefore(d); }
        garden.innerHTML = '<div class="plots">' + days.map((day, i) => {
          const n = streakAt(day), isToday = i === days.length - 1, nice = B.niceDate(day);
          const inner = (n ? px("grow" + stage(n), 3) : isToday ? px("here", 3) : "") + "<i>" + Number(day.slice(8)) + "</i>";
          return n || isToday
            ? '<button type="button" class="plot' + (isToday ? " today" : "") + '" data-d="' + day + '"' + (n ? ' data-has="1"' : "") + ' aria-label="' + (n ? "Open the entry of " + nice : "Write today’s entry") + '">' + inner + "</button>"
            : '<span class="plot" data-d="' + day + '">' + inner + "</span>";
        }).join("") + '</div><span class="gbot" id="gbot" aria-hidden="true"><span class="bot-says" id="gbot-says"></span>' + px("bot", 3) + "</span>";
        const t = today(), run = streakAt(t) || streakAt(dayBefore(t)), count = posts.filter(p => !p.draft && p.date).length;
        gardenSays.textContent = (have.has(t) ? "Today is written." : "Nothing written today yet.") + (run > 1 ? " " + run + " days in a row." : "") + " " + count + (count === 1 ? " entry" : " entries") + " so far.";
        garden.dataset.next = stage(streakAt(dayBefore(t)) + 1);
        if (celebrate) water(celebrate); else seed();
      }
      // while today's entry is being written, its plant waits in today's plot, dotted
      function seed() {
        const plot = $(".plot.today", garden);
        if (!plot || plot.dataset.has) return;
        const want = words(text.value) > 0 && date.value === today() && (!cur.id || cur.wasDraft);
        if (!!plot.dataset.ghost === want) return;
        plot.dataset.ghost = want ? "1" : ""; plot.classList.toggle("ghost", want);
        $("svg", plot).outerHTML = want ? px("wait" + garden.dataset.next, 3) : px("here", 3);
      }
      function cheer(line) {
        const bot = $("#gbot", garden), bubble = $("#gbot-says", garden);
        if (!bot || bot.classList.contains("walk")) return;
        bubble.textContent = line; bubble.classList.add("on"); bot.classList.add("glad");
        setTimeout(() => { bubble.classList.remove("on"); bot.classList.remove("glad"); }, 2200);
      }
      // after publishing, the robot walks to that day's plot and the plant comes up
      async function water(day) {
        const bot = $("#gbot", garden), bubble = $("#gbot-says", garden), plot = $('.plot[data-d="' + day + '"]', garden);
        const speak = t => { bubble.textContent = t; bubble.classList.add("on"); setTimeout(() => bubble.classList.remove("on"), 2400); };
        if (!plot || !plot.offsetParent || B.REDUCED) { speak("posted"); return; }
        plot.classList.add("new");
        const far = Math.max(0, bot.getBoundingClientRect().left - plot.getBoundingClientRect().right - 2), ms = Math.max(250, far / 260 * 1000);
        bot.classList.add("walk", "left"); bot.style.transitionDuration = ms + "ms"; bot.style.transform = "translateX(-" + far + "px)";
        await wait(ms + 60);
        bot.classList.remove("walk"); bot.classList.add("glad"); speak("posted");
        plot.classList.remove("new"); plot.classList.add("grow");
        await wait(1700);
        bot.classList.remove("glad", "left"); bot.classList.add("walk"); bot.style.transform = "translateX(0)";
        await wait(ms + 60);
        bot.classList.remove("walk");
      }
      garden.addEventListener("click", e => {
        const b = e.target.closest("button.plot"); if (!b) return;
        const p = posts.find(q => !q.draft && q.date === b.dataset.d);
        if (p) open(p.id, b); else { title.focus(); title.scrollIntoView({ block: "center", behavior: B.REDUCED ? "auto" : "smooth" }); }
      });

      /* the entry being written */
      function preview() {
        $("#p-title", panel).textContent = title.value.trim() || "Title";
        $("#p-date", panel).textContent = /^\d{4}-\d{2}-\d{2}$/.test(date.value) ? B.niceDate(date.value) : "";
        $("#p-body", panel).innerHTML = B.md(text.value) || "<p>Your words show up here as you write.</p>";
        const n = words(text.value); $("#c-count", panel).textContent = n + (n === 1 ? " word" : " words") + (n >= 230 ? ", " + Math.round(n / 230) + " min to read" : "");
      }
      function buttons() {
        const old = !!cur.id, live = old && !cur.wasDraft;
        mode.textContent = old ? (live ? "Published" : "Draft") : "New post";
        pub.textContent = live ? "Publish the changes" : "Publish";
        dr.textContent = live ? "Move back to drafts" : "Save as draft";
        del.hidden = !old;
      }
      function fill(e) {
        cur = { id: e.id || null, wasDraft: e.draft !== false };
        title.value = e.title || ""; date.value = e.date || today(); text.value = e.text || ""; teaser.value = e.teaser || ""; setTopics(String(e.topic || "").trim());
        dirty = false; counted = words(text.value); grow(text); grow(title); preview(); buttons(); seed();
      }
      function keep() {            // unsaved text is kept on this device
        clearTimeout(keepTimer);
        keepTimer = setTimeout(() => {
          try {
            localStorage.setItem(UNSAVED, JSON.stringify({ id: cur.id, wasDraft: cur.wasDraft, title: title.value, date: date.value, text: text.value, teaser: teaser.value, topic: topic.value }));
            const n = new Date(); $("#c-kept", panel).textContent = "Kept on this device at " + pad(n.getHours()) + ":" + pad(n.getMinutes()) + ".";
          } catch (e) { /* storage is optional */ }
        }, 500);
      }
      const forget = () => { clearTimeout(keepTimer); try { localStorage.removeItem(UNSAVED); } catch (e) { /* storage is optional */ } $("#c-kept", panel).textContent = ""; };
      let counted = 0;
      [title, date, text, teaser, topic].forEach(n => n.addEventListener("input", () => {
        dirty = true; grow(text); grow(title); preview(); keep(); seed();
        const n2 = words(text.value);
        [100, 250, 500, 1000].forEach(m => { if (counted < m && n2 >= m) cheer(m + " words"); });
        counted = n2;
      }));
      title.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); text.focus(); } });
      title.addEventListener("input", () => { if (/\n/.test(title.value)) title.value = title.value.replace(/\s*\n\s*/g, " "); });

      /* formatting: the buttons, and the shortcuts to save */
      const tools = toolbar(text, { picture: () => $("#c-file", panel).click() }), insert = tools.insert;
      $("#c-tools", panel).replaceWith(tools.bar);
      $(".c-hint", panel).insertAdjacentElement("afterend", fmtHelp());
      text.addEventListener("keydown", e => {
        if (!(e.ctrlKey || e.metaKey)) return;
        const k = e.key.toLowerCase();
        if (k === "s") { e.preventDefault(); save(true); } else if (k === "enter") { e.preventDefault(); save(false); }
      });

      /* pictures: made smaller if they are large, then saved next to the entries */
      function shrink(file) {
        return new Promise((ok, no) => {
          const fr = new FileReader();
          fr.onerror = () => no(new Error("could not read the picture"));
          fr.onload = () => {
            const img = new Image();
            img.onerror = () => no(new Error("that file is not a picture"));
            img.onload = () => {
              const max = 1600, big = Math.max(img.naturalWidth, img.naturalHeight);
              if (file.type === "image/gif" || (big <= max && file.size < 900000)) return ok(fr.result);
              const k = Math.min(1, max / big), c = document.createElement("canvas");
              c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
              c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
              const png = file.type === "image/png" ? c.toDataURL("image/png") : "";
              ok(png && png.length < 1600000 ? png : c.toDataURL("image/jpeg", 0.86));
            };
            img.src = fr.result;
          };
          fr.readAsDataURL(file);
        });
      }
      $("#c-file", panel).addEventListener("change", e => { const file = e.target.files[0]; e.target.value = ""; if (file) addPicture(file); });
      async function addPicture(file) {
        busy(true); say(msg, "Adding the picture.");
        try {
          const dataUrl = await shrink(file), ext = dataUrl.indexOf("data:image/png") === 0 ? ".png" : dataUrl.indexOf("data:image/gif") === 0 ? ".gif" : dataUrl.indexOf("data:image/webp") === 0 ? ".webp" : ".jpg";
          const stem = file.name.replace(/\.[^.]+$/, ""), path = "content/img/" + (date.value || today()) + "-" + slug(stem) + "-" + Date.now().toString(36).slice(-4) + ext;
          await store.commit("Add a picture", [{ path: path, base64: dataUrl.split(",")[1], dataUrl: dataUrl }]);
          insert((text.value && !/\n\n$/.test(text.value.slice(0, text.selectionStart)) ? "\n\n" : "") + "![" + stem.replace(/[-_]+/g, " ") + "](" + path + ")\n\n");
          say(msg, "Picture added.", true);
        } catch (err) { say(msg, err.status === undefined ? "That did not work: " + err.message + "." : why(err)); }
        busy(false);
      }

      /* saving */
      function busy(on) { [pub, dr, fresh, del].forEach(b => { b.disabled = on; }); }
      async function save(asDraft) {
        const t = title.value.trim(), body = text.value.replace(/\s+$/, "");
        if (!t && !body) return say(msg, "Write something first.");
        if (!asDraft && !t) { title.focus(); return say(msg, "Give it a title before you publish."); }
        const day = /^\d{4}-\d{2}-\d{2}$/.test(date.value) ? date.value : today();
        busy(true); say(msg, asDraft ? "Saving the draft." : "Publishing.");
        try {
          const list = await readIndex();
          const id = cur.id || uniqueId(day, t || "entry", list);
          const entry = { id: id, title: t || "Untitled", date: day, draft: asDraft, teaser: oneLine(teaser.value), words: words(body) };
          if (topic.value) entry.topic = oneLine(topic.value);
          const at = list.findIndex(p => p.id === id);
          if (at >= 0) list[at] = entry; else list.unshift(entry);      // a new entry goes above older ones of the same day
          sortPosts(list);
          await store.commit((asDraft ? "Draft: " : "Publish: ") + entry.title, [
            { path: "content/posts/" + id + ".md", content: B.joinPost({ title: oneLine(entry.title), date: day, draft: asDraft, teaser: entry.teaser, topic: entry.topic || "" }, body) }
          ]);
          posts = list; cur = { id: id, wasDraft: asDraft }; dirty = false; forget();
          await B.reload();
          drawGarden(asDraft ? null : day); drawEntries(); buttons();
          say(msg, asDraft ? (store.demo ? "Saved as a draft in the demo." : "Saved as a draft.") : store.demo ? "Published in the demo. Reload the page and it is gone." : "Published. The site shows it in a minute or two.", true);
          if (!asDraft) B.say("posted");
        } catch (e) { say(msg, why(e)); }
        busy(false);
      }
      async function remove(id, where) {
        busy(true); say(where, "Deleting.");
        try {
          const list = await readIndex(), gone = list.find(p => p.id === id), rest = list.filter(p => p.id !== id);
          await store.commit("Delete: " + (gone ? gone.title : id), [
            { path: "content/posts/" + id + ".md", content: null }
          ]);
          posts = rest;
          if (cur.id === id) { fill({}); forget(); show("list"); }
          await B.reload(); drawGarden(); drawEntries();
          say(editBox.hidden ? lmsg : msg, "Deleted.", true);
        } catch (e) { say(where, why(e)); }
        busy(false);
      }
      async function open(id, from) {
        const go = async () => {
          const p = posts.find(q => q.id === id); if (!p) return;
          say(msg, "Opening.");
          try {
            const got = B.splitPost(await store.read("content/posts/" + id + ".md"));
            fill({ id: id, title: p.title, date: p.date, text: got.body.replace(/\s+$/, ""), teaser: p.teaser, topic: p.topic, draft: p.draft });
            forget(); msg.textContent = ""; show("edit");
            title.scrollIntoView({ block: "center", behavior: B.REDUCED ? "auto" : "smooth" }); text.focus({ preventScroll: true });
          } catch (e) { say(msg, why(e)); }
        };
        if (dirty && from && from.matches(".plot")) say(msg, "The text here is not saved yet. Save it, or start a new entry, then open that day.");
        else if (dirty && from) twice(from, "Open it and lose the unsaved text?", go);
        else go();
      }
      pub.addEventListener("click", () => save(false));
      dr.addEventListener("click", () => save(true));
      fresh.addEventListener("click", () => { const go = () => { fill({}); forget(); msg.textContent = ""; title.focus(); }; if (dirty) twice(fresh, "Start over and lose the unsaved text?", go); else go(); });
      del.addEventListener("click", () => twice(del, "Really delete this entry?", () => remove(cur.id, msg)));

      /* writing help: the "/" menu, lists that carry on, pictures pasted or dropped in */
      const pen = smart(text, { picture: () => $("#c-file", panel).click(), addPicture: addPicture, note: bringIn });
      /* three views of the entry, and a focus view with nothing but the text */
      const composer = $(".composer", panel), look = ways($("#p-edit .c-bar", panel), () => ({ composer: composer, title: title, text: text }));
      look.first();
      /* a note from somewhere else comes in, and an entry goes out as a note */
      function bringIn(file) {
        const go = () => {
          const fr = new FileReader();
          fr.onerror = () => say(msg, "That file could not be read.");
          fr.onload = () => {
            const n = noteIn(file.name, fr.result);
            fill({ title: n.title, date: n.date || today(), text: n.text, teaser: n.teaser, topic: n.topic, draft: true });
            dirty = true; keep(); if (composer.dataset.view === "read") look.view("write");
            say(msg, "Brought in as a new entry. Read it through, then publish." + (n.pics.length ? " It names " + n.pics.length + (n.pics.length === 1 ? " picture" : " pictures") + ". Add them with Picture, where the marked lines are." : ""), true);
            title.scrollIntoView({ block: "center" });
          };
          fr.readAsText(file);
        };
        if (dirty) twice($("#c-import", panel), "Bring it in and lose the unsaved text?", go); else go();
      }
      $("#c-import", panel).addEventListener("click", () => $("#c-note", panel).click());
      $("#c-note", panel).addEventListener("change", e => { const f = e.target.files[0]; e.target.value = ""; if (f) bringIn(f); });
      $("#c-export", panel).addEventListener("click", () => {
        if (!title.value.trim() && !text.value.trim()) return say(msg, "Write something first.");
        const day = /^\d{4}-\d{2}-\d{2}$/.test(date.value) ? date.value : today();
        const note = B.joinPost({ title: oneLine(title.value), date: day, teaser: oneLine(teaser.value), topic: oneLine(topic.value) }, text.value);
        const a = el("a"); a.href = URL.createObjectURL(new Blob([note], { type: "text/markdown" })); a.download = day + "-" + slug(title.value || "entry") + ".md";
        a.hidden = true; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        say(msg, B.preview ? "Saved as a note. If no file came down, this preview blocked it. On the real site it works." : "Saved as a note on this device.", true);
      });
      /* finding an entry in a long list */
      const find = el("input"); find.type = "search"; find.id = "e-find"; find.placeholder = "Find a post"; find.setAttribute("aria-label", "Find a post"); entries.insertAdjacentElement("beforebegin", find);
      function sift() { const q = find.value.trim().toLowerCase(); $$(".e-list li", entries).forEach(li => { li.hidden = !!q && $(".t", li).textContent.toLowerCase().indexOf(q) < 0; }); find.hidden = posts.length < 7 && !q; }
      find.addEventListener("input", sift);

      /* the list of posts, or one post being written: one of the two shows */
      const listBox = $("#p-list", panel), editBox = $("#p-edit", panel), lmsg = $("#p-msg", panel), act = $("#act-diary", root);
      function show(m) {
        if (m !== "edit" && look.on()) look.focus(false);
        listBox.hidden = m !== "list"; editBox.hidden = m !== "edit"; root.dataset.edit = m === "edit" ? "1" : "";
        if (m === "edit") { grow(text); grow(title); } else lmsg.textContent = "";
      }
      act.innerHTML = '<button class="primary" type="button" id="p-new">New post</button>';
      $("#p-new", act).addEventListener("click", () => {
        if (!dirty) { fill({}); forget(); msg.textContent = ""; } else say(msg, "This is the text you had not saved. Save it, or start over.");
        show("edit"); window.scrollTo(0, 0); (title.value ? text : title).focus();
      });
      $("#p-back", panel).addEventListener("click", () => { show("list"); window.scrollTo(0, 0); });

      /* the list of entries */
      function drawEntries() {
        const row = p => '<li><span class="e-main"><button class="e-open t" type="button" data-open="' + B.attr(p.id) + '">' + esc(p.title) + "</button>" + (p.teaser || p.topic ? '<span class="e-teaser">' + esc([p.topic, p.teaser].filter(Boolean).join(". ")) + "</span>" : "") + '</span>' + (p.draft ? '<span class="e-state draft">Draft</span>' : "<span></span>") + '<span class="when">' + (p.date ? B.niceDate(p.date) : "No date") + '</span><span class="e-do"><button class="linkish" type="button" data-del="' + B.attr(p.id) + '">Delete</button></span></li>';
        const d = posts.filter(p => p.draft), live = posts.filter(p => !p.draft);
        entries.innerHTML = posts.length ? '<ul class="e-list">' + d.map(row).join("") + live.map(row).join("") + "</ul>" : '<p class="p-empty">No posts yet. New post starts the first one.</p>';
        sift();
      }
      entries.addEventListener("click", e => {
        const o = e.target.closest("button[data-open]"), x = e.target.closest("button[data-del]");
        if (o) open(o.dataset.open, o);
        if (x) twice(x, "Really delete?", () => remove(x.dataset.del, lmsg));
      });

      /* start */
      posts = sortPosts((B.site().posts || []).slice());
      fill({});
      try {
        const left = JSON.parse(localStorage.getItem(UNSAVED) || "null");
        if (left && (left.title || left.text)) { fill({ id: left.id, title: left.title, date: left.date, text: left.text, teaser: left.teaser, topic: left.topic, draft: left.wasDraft }); dirty = true; say(msg, "This is the text you had not saved."); }
      } catch (e) { /* storage is optional */ }
      drawGarden(); drawEntries(); show(dirty ? "edit" : "list");
      readIndex().then(list => { posts = list; drawGarden(); drawEntries(); })
        .catch(e => { drawStatus(why(e)); posts = sortPosts((B.site().posts || []).slice()); drawGarden(); drawEntries(); });
    }

    openTab("diary");
  };
  B.deskTools = { build: build, FORMS: FORMS };
}
