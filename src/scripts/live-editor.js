// The text box for posts and notes: Markdown that already looks the way it will read.
// Headings are large, **bold** is bold, ==marked== words are marked, `code` and links look like themselves,
// a list has dots and a to-do list has boxes to tick. The signs (# ** == ` [](...) >) show only on the line
// the caret is on, so they can still be changed. What is saved stays plain Markdown.
//
// The textarea it stands in for stays in the page, hidden. The rest of Settings keeps using it as before:
// its value, its selection, setRangeText, focus, and its input, keydown, paste and drop events all work.
import { EditorView, ViewPlugin, Decoration, WidgetType, keymap, placeholder } from "@codemirror/view";
import { EditorState, Annotation } from "@codemirror/state";
import { history, historyKeymap, defaultKeymap, insertNewline, insertNewlineAndIndent } from "@codemirror/commands";
import { Language, LanguageSupport, defineLanguageFacet, indentNodeProp, languageDataProp, syntaxTree, syntaxHighlighting, HighlightStyle } from "@codemirror/language";
import { parser, GFM } from "@lezer/markdown";
import { tags, Tag } from "@lezer/highlight";

// a change Settings makes itself (a button, the "/" menu, a list that carries on). Like a textarea,
// such a change sends no "input" event: the code that makes it sends one when it is ready.
const byCode = Annotation.define();

/* ---------- what the site writes that plain Markdown does not know: ==marked==, [[a note]], [^1] ---------- */
const markedTag = Tag.define(), wikiTag = Tag.define(), footTag = Tag.define();
const MARKED = { resolve: "Marked", mark: "MarkedSign" };
const EXTRA = {
  defineNodes: [
    { name: "Marked", style: { "Marked/...": markedTag } }, { name: "MarkedSign", style: tags.processingInstruction },
    { name: "WikiLink", style: { "WikiLink/...": wikiTag } }, { name: "WikiSign", style: tags.processingInstruction },
    { name: "FootRef", style: footTag }
  ],
  parseInline: [
    { name: "Marked", after: "Emphasis", parse(cx, next, pos) {
      if (next !== 61 || cx.char(pos + 1) !== 61 || cx.char(pos + 2) === 61) return -1;
      const before = cx.slice(pos - 1, pos), after = cx.slice(pos + 2, pos + 3);
      return cx.addDelimiter(MARKED, pos, pos + 2, !/\s|^$/.test(after), !/\s|^$/.test(before));
    } },
    { name: "WikiLink", before: "Link", parse(cx, next, pos) {
      if (next !== 91 || cx.char(pos + 1) !== 91) return -1;
      const m = /^\[\[[^[\]\n]+\]\]/.exec(cx.slice(pos, cx.end));
      if (!m) return -1;
      const end = pos + m[0].length;
      return cx.addElement(cx.elt("WikiLink", pos, end, [cx.elt("WikiSign", pos, pos + 2), cx.elt("WikiSign", end - 2, end)]));
    } },
    { name: "FootRef", before: "Link", parse(cx, next, pos) {
      if (next !== 91 || cx.char(pos + 1) !== 94) return -1;
      const m = /^\[\^[^\]\s]+\]/.exec(cx.slice(pos, Math.min(cx.end, pos + 40)));
      return m ? cx.addElement(cx.elt("FootRef", pos, pos + m[0].length)) : -1;
    } }
  ]
};

// Markdown as the site reads it: GitHub's tables, ~~struck~~ words and to-do lists, and the three above
const facet = defineLanguageFacet({});
const MARKDOWN = new LanguageSupport(new Language(facet, parser.configure([GFM, EXTRA, { props: [indentNodeProp.add({ Document: () => null }), languageDataProp.add({ Document: facet })] }]), [], "markdown"));

// the class each kind of text gets. How each looks is in src/styles/settings.css, under "the live text box".
const LOOK = HighlightStyle.define([
  { tag: tags.strong, class: "md-b" }, { tag: tags.emphasis, class: "md-i" }, { tag: tags.strikethrough, class: "md-s" },
  { tag: tags.monospace, class: "md-code" }, { tag: [tags.link, wikiTag], class: "md-link" }, { tag: tags.url, class: "md-url" },
  { tag: markedTag, class: "md-hl" }, { tag: footTag, class: "md-fn" },
  { tag: [tags.processingInstruction, tags.labelName, tags.comment], class: "md-sign" }
]);

/* ---------- small pieces drawn in place of signs ---------- */
class Dot extends WidgetType {
  eq() { return true; }
  toDOM() { const s = document.createElement("span"); s.className = "md-dot"; s.textContent = "•"; return s; }
}
class Box extends WidgetType {          // [ ] and [x]: a click ticks it
  constructor(on, at) { super(); this.on = on; this.at = at; }
  eq(o) { return o.on === this.on && o.at === this.at; }
  toDOM() { const s = document.createElement("span"); s.className = "md-box" + (this.on ? " on" : ""); s.dataset.at = this.at; s.title = this.on ? "Done. Click to undo." : "Click when it is done."; return s; }
  ignoreEvent() { return false; }
}
class Word extends WidgetType {          // [!NOTE] shows as "Note"
  constructor(w) { super(); this.w = w; }
  eq(o) { return o.w === this.w; }
  toDOM() { const s = document.createElement("span"); s.className = "md-callout-t"; s.textContent = this.w.charAt(0) + this.w.slice(1).toLowerCase(); return s; }
}
class Rule extends WidgetType {
  eq() { return true; }
  toDOM() { const s = document.createElement("span"); s.className = "md-rule"; return s; }
}
const DOT = new Dot(), RULE = new Rule();

/* ---------- how the text looks: worked out again when the text, the caret or the focus changes ---------- */
function looks(view) {
  const st = view.state, doc = st.doc, out = [], here = new Set(), code = new Set();
  if (view.hasFocus) for (const r of st.selection.ranges) for (let n = doc.lineAt(r.from).number, e = doc.lineAt(r.to).number; n <= e; n++) here.add(n);
  const open = pos => here.has(doc.lineAt(pos).number);          // the caret is on this line: its signs show
  const hide = (a, b) => { if (b > a) out.push(Decoration.replace({}).range(a, b)); };
  const put = (w, a, b) => out.push(Decoration.replace({ widget: w }).range(a, b));
  const mark = (c, a, b) => { if (b > a) out.push(Decoration.mark({ class: c }).range(a, b)); };
  const lines = (a, b, c) => { const last = doc.lineAt(Math.max(a, b)).number; for (let n = doc.lineAt(a).number; n <= last; n++) out.push(Decoration.line({ class: c }).range(doc.line(n).from)); };
  const space = p => (doc.sliceString(p, p + 1) === " " ? p + 1 : p);
  const tree = syntaxTree(st);
  for (const { from, to } of view.visibleRanges) {
    tree.iterate({ from, to, enter: n => {
      const name = n.name, node = n.node;
      let m = /^(?:ATX|Setext)Heading(\d)$/.exec(name);
      if (m) { lines(n.from, n.from, "md-h md-h" + m[1]); return; }
      switch (name) {
        case "HeaderMark": {
          if (open(n.from) || !/^ATX/.test(node.parent ? node.parent.name : "")) { mark("md-sign", n.from, n.to); break; }
          if (n.from === doc.lineAt(n.from).from) hide(n.from, space(n.to)); else hide(doc.sliceString(n.from - 1, n.from) === " " ? n.from - 1 : n.from, n.to);
          break;
        }
        case "EmphasisMark": case "MarkedSign": case "StrikethroughMark": case "WikiSign":
          if (!open(n.from)) hide(n.from, n.to);
          break;
        case "CodeMark":
          if (node.parent && node.parent.name === "InlineCode" && !open(n.from)) hide(n.from, n.to);
          break;
        case "Link": {          // [words](address): only the words, underlined, until the caret comes to the line
          const signs = node.getChildren("LinkMark");
          if (node.getChild("URL") && signs.length >= 3 && !open(n.from)) { hide(signs[0].from, signs[0].to); hide(signs[1].from, n.to); }
          break;
        }
        case "FootRef":          // [^1] shows as a small 1
          if (!open(n.from)) { hide(n.from, n.from + 2); hide(n.to - 1, n.to); }
          break;
        case "QuoteMark":
          if (!open(n.from)) hide(n.from, space(n.to));
          break;
        case "Blockquote": {
          lines(n.from, n.to, "md-quote");
          const first = doc.lineAt(n.from), c = /^(\s*>\s*)\[!(\w+)\][+-]?/.exec(first.text);
          if (c) {
            lines(n.from, n.to, "md-callout");
            const a = first.from + c[1].length, b = first.from + c[0].length;
            if (open(a)) mark("md-callout-t", a, b); else put(new Word(c[2]), a, b);
          }
          break;
        }
        case "ListMark": {
          const task = node.nextSibling && node.nextSibling.name === "Task", line = doc.lineAt(n.from);
          if (n.from > line.from && !/\S/.test(doc.sliceString(line.from, n.from))) mark("md-indent", line.from, n.from);          // a list inside a list: its spaces are made wider
          if (open(n.from)) mark("md-lm", n.from, n.to);
          else if (task) hide(n.from, space(n.to));
          else if (/^[-*+]$/.test(doc.sliceString(n.from, n.to))) put(DOT, n.from, n.to);
          else mark("md-lm", n.from, n.to);
          break;
        }
        case "TaskMarker": {
          const on = /x/i.test(doc.sliceString(n.from, n.to));
          if (!open(n.from)) put(new Box(on, n.from), n.from, n.to);
          if (on) lines(n.from, n.from, "md-done");
          break;
        }
        case "FencedCode": case "CodeBlock": {          // a code block: a dark box, as on the site
          const a = doc.lineAt(n.from).number, b = doc.lineAt(n.to).number;
          for (let i = a; i <= b; i++) {
            const l = doc.line(i);
            code.add(i);
            out.push(Decoration.line({ class: "md-pre" + (i === a ? " md-pre-a" : "") + (i === b ? " md-pre-b" : "") + (name === "FencedCode" && /^\s*(```|~~~)/.test(l.text) ? " md-fence" : "") }).range(l.from));
          }
          return false;
        }
        case "HorizontalRule":
          if (open(n.from)) mark("md-sign", n.from, n.to); else put(RULE, n.from, n.to);
          break;
        case "Table":
          lines(n.from, n.to, "md-table");
          break;
        case "HTMLBlock": case "CommentBlock":
          lines(n.from, n.to, "md-raw");
          return false;
      }
    } });
    // what the parser leaves alone: a fold (::: details) and formulas ($...$)
    for (let p = from; p <= to;) {
      const l = doc.lineAt(p);
      if (!code.has(l.number)) {
        if (/^:::/.test(l.text)) out.push(Decoration.line({ class: "md-fold" }).range(l.from));
        const re = /\$\$[^$]+\$\$|\$[^$\s][^$\n]*?\$/g; let f;
        while ((f = re.exec(l.text))) mark("md-math", l.from + f.index, l.from + f.index + f[0].length);
      }
      p = l.to + 1;
    }
  }
  return Decoration.set(out, true);
}

const live = ViewPlugin.fromClass(class {
  constructor(view) { this.decorations = looks(view); }
  update(u) { if (u.docChanged || u.viewportChanged || u.selectionSet || u.focusChanged || syntaxTree(u.startState) !== syntaxTree(u.state)) this.decorations = looks(u.view); }
}, {
  decorations: v => v.decorations,
  eventHandlers: {
    mousedown(e, view) {          // a tick in a to-do box
      const box = e.target.closest && e.target.closest(".md-box");
      if (!box) return false;
      const at = Number(box.dataset.at), on = /x/i.test(view.state.doc.sliceString(at + 1, at + 2));
      view.dispatch({ changes: { from: at + 1, to: at + 2, insert: on ? " " : "x" }, userEvent: "input" });
      return true;
    }
  }
});

// Enter: in a code block the next line keeps the indent, anywhere else it is a plain new line
function enter(view) {
  for (let n = syntaxTree(view.state).resolveInner(view.state.selection.main.head, -1); n; n = n.parent)
    if (n.name === "FencedCode" || n.name === "CodeBlock") return insertNewlineAndIndent(view);
  return insertNewline(view);
}

/* ---------- the textarea becomes a live text box ---------- */
export function liveText(t) {
  if (t.live) return t.live;
  const proto = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value");
  const start = proto.get.call(t), kinds = Array.from(t.classList);
  const fire = () => t.dispatchEvent(new Event("input", { bubbles: true }));
  const extensions = [
    history(), EditorView.lineWrapping, placeholder(t.getAttribute("placeholder") || ""),
    MARKDOWN,
    syntaxHighlighting(LOOK), live,
    keymap.of([{ key: "Enter", run: enter, shift: enter }].concat(historyKeymap, defaultKeymap)),
    EditorView.editorAttributes.of({ class: ["live"].concat(kinds).join(" ") }),
    // no autocorrect: the browser and the phone's keyboard leave the words as they are typed, with no red underlines and no capital letters put in
    EditorView.contentAttributes.of({ spellcheck: "false", autocorrect: "off", autocapitalize: "off", autocomplete: "off", "aria-label": t.getAttribute("aria-label") || "Text" }),
    EditorView.updateListener.of(u => { if (u.docChanged && !u.transactions.some(tr => tr.annotation(byCode))) fire(); })
  ];
  const view = new EditorView({ state: EditorState.create({ doc: start, extensions }) });
  t.classList.add("live-src"); t.tabIndex = -1; t.setAttribute("aria-hidden", "true");
  if (t.parentNode) t.after(view.dom); else queueMicrotask(() => { if (t.parentNode) t.after(view.dom); });

  // what is typed in the live box reaches the textarea's own listeners first: they can still take it over
  const KEYS = ["key", "code", "shiftKey", "ctrlKey", "metaKey", "altKey", "repeat", "isComposing", "clipboardData", "dataTransfer"];
  ["keydown", "paste", "dragover", "drop"].forEach(type => view.dom.addEventListener(type, e => {
    if (type === "keydown" && (e.isComposing || e.keyCode === 229)) return;
    const copy = new Event(type, { cancelable: true });
    KEYS.forEach(k => { if (k in e) Object.defineProperty(copy, k, { value: e[k] }); });
    t.dispatchEvent(copy);
    if (copy.defaultPrevented) { e.preventDefault(); e.stopPropagation(); }
  }, true));
  view.contentDOM.addEventListener("focus", () => t.dispatchEvent(new FocusEvent("focus")));
  view.contentDOM.addEventListener("blur", () => t.dispatchEvent(new FocusEvent("blur")));
  t.addEventListener("focus", e => { if (e.isTrusted) view.focus(); });          // a click on the label gives the focus to the textarea
  view.dom.addEventListener("click", e => { if (view.dom.closest("label")) e.preventDefault(); });          // inside a label, a click must not jump to the textarea

  // the textarea's own ways of reading and changing the text, done on the live box
  const len = () => view.state.doc.length, at = n => Math.max(0, Math.min(len(), Number(n) || 0));
  const own = (k, get, set) => Object.defineProperty(t, k, { configurable: true, get: get, set: set });
  own("value", () => view.state.doc.toString(), v => {          // a new text altogether (another entry was opened): it starts its own undo
    v = v == null ? "" : String(v);
    if (v !== view.state.doc.toString()) view.setState(EditorState.create({ doc: v, extensions }));
  });
  own("selectionStart", () => view.state.selection.main.from, v => t.setSelectionRange(v, Math.max(at(v), t.selectionEnd)));
  own("selectionEnd", () => view.state.selection.main.to, v => t.setSelectionRange(Math.min(t.selectionStart, at(v)), v));
  t.setSelectionRange = (a, b) => { a = at(a); b = at(b == null ? a : b); view.dispatch({ selection: { anchor: a, head: Math.max(a, b) }, scrollIntoView: true }); };
  t.select = () => view.dispatch({ selection: { anchor: 0, head: len() } });
  t.setRangeText = (words, a, b, how) => {
    const sel = view.state.selection.main;
    if (a == null) { a = sel.from; b = sel.to; how = "preserve"; }
    a = at(a); b = Math.max(a, at(b)); words = String(words);
    const grow = words.length - (b - a), end = a + words.length;
    let s = sel.from, e = sel.to;
    if (how === "select") { s = a; e = end; }
    else if (how === "start") s = e = a;
    else if (how === "end") s = e = end;
    else { s = s > b ? s + grow : s > a ? a : s; e = e > b ? e + grow : e > a ? end : e; }
    view.dispatch({ changes: { from: a, to: b, insert: words }, selection: { anchor: s, head: e }, annotations: byCode.of(true), scrollIntoView: true, userEvent: "input" });
  };
  t.focus = o => { view.focus(); if (!(o && o.preventScroll)) view.dispatch({ scrollIntoView: true }); };
  t.blur = () => view.contentDOM.blur();
  t.scrollIntoView = o => view.dom.scrollIntoView(o);
  t.getBoundingClientRect = () => view.dom.getBoundingClientRect();

  t.live = {
    view: view,
    caret() {          // where the caret is on the screen, for the "/" menu
      const c = view.coordsAtPos(view.state.selection.main.head), r = view.dom.getBoundingClientRect();
      return c ? { x: c.left, y: c.top, h: c.bottom - c.top } : { x: r.left, y: r.top, h: 20 };
    }
  };
  return t.live;
}
