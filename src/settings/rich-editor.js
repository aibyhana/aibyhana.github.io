// The writing box in Settings: formatted text, the way the note will read, with a toolbar and a "/" menu.
//
// It stands in for a textarea, which stays in the page, hidden. The rest of Settings keeps using that
// textarea as before: reading its value gives the note as Markdown, setting it opens another text, and
// every change sends it an "input" event. The Markdown itself is read and written in rich-markdown.js.
//
// The toolbar and the "/" menu give: headings, bold, italic, code, links, lists, quotes, code blocks
// (with a language and a file name), tables (with a caption), boxes, fold-outs, formulas, note links,
// pictures and lines. "Markdown" shows the plain Markdown instead. "Focus" hides everything but the text.
import { EditorState, Plugin, PluginKey, TextSelection } from 'prosemirror-state';
import { liftTarget } from 'prosemirror-transform';
import { EditorView, Decoration, DecorationSet } from 'prosemirror-view';
import { history, undo, redo } from 'prosemirror-history';
import { keymap } from 'prosemirror-keymap';
import { baseKeymap, toggleMark, setBlockType, wrapIn, lift, exitCode, chainCommands } from 'prosemirror-commands';
import { wrapInList, splitListItem, liftListItem, sinkListItem } from 'prosemirror-schema-list';
import { inputRules, wrappingInputRule, textblockTypeInputRule, InputRule } from 'prosemirror-inputrules';
import { dropCursor } from 'prosemirror-dropcursor';
import { gapCursor } from 'prosemirror-gapcursor';
import { tableEditing, goToNextCell, addRowAfter, addColumnAfter, deleteRow, deleteColumn, deleteTable, isInTable } from 'prosemirror-tables';
import 'katex/dist/katex.min.css';
import 'prosemirror-view/style/prosemirror.css';
import 'prosemirror-gapcursor/style/gapcursor.css';
import 'prosemirror-tables/style/tables.css';
import { schema, parse, write, BOX_KINDS } from './rich-markdown.js';

const N = schema.nodes, M = schema.marks;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const OFF = { spellcheck: 'false', autocorrect: 'off', autocapitalize: 'off', autocomplete: 'off' };
const MODE = 'settings-editor-mode';
const mac = typeof navigator !== 'undefined' && /Mac|iP(hone|ad)/.test(navigator.platform || '');
const MOD = mac ? '⌘' : 'Ctrl+';

/* ---------- small pieces of the page ---------- */
function el(tag, attrs = {}, ...kids) {
	const e = document.createElement(tag);
	for (const [k, v] of Object.entries(attrs)) {
		if (v == null || v === false) continue;
		if (k === 'class') e.className = v;
		else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
		else e.setAttribute(k, v === true ? '' : v);
	}
	for (const k of kids) if (k != null) e.append(k);
	return e;
}
// KaTeX and the Markdown view's editor are big, so they load on their own, after the editor shows
let katex = null;
const katexReady = import('katex').then((m) => (katex = m.default));
const tex = (target, src, display) => {
	if (src.trim() && !katex) {
		target.textContent = src;
		katexReady.then(() => tex(target, src, display));
		return;
	}
	if (!src.trim()) {
		target.textContent = display ? 'Formula' : 'formula';
		target.classList.add('blank');
		return;
	}
	target.classList.remove('blank');
	try {
		katex.render(src, target, { throwOnError: false, displayMode: display });
	} catch {
		target.textContent = src;
	}
};

/* ---------- what the buttons and the "/" menu do ---------- */
const inside = (state, type) => {
	const { $from } = state.selection;
	for (let d = $from.depth; d > 0; d--) if ($from.node(d).type === type) return true;
	return false;
};
const markOn = (state, type) => {
	const { from, $from, to, empty } = state.selection;
	return empty ? !!type.isInSet(state.storedMarks || $from.marks()) : state.doc.rangeHasMark(from, to, type);
};
const blockIs = (state, type, attrs = {}) => {
	const { $from } = state.selection;
	const n = $from.parent;
	return n.type === type && Object.entries(attrs).every(([k, v]) => n.attrs[k] === v);
};
// a new block after the one the caret is in (or instead of it, when that one is an empty paragraph)
function insertBlock(node, caretInside = true) {
	return (state, dispatch) => {
		const { $from } = state.selection;
		const p = $from.parent;
		let at = null, replace = false;
		if (p.type === N.paragraph && p.content.size === 0 && $from.depth >= 1) {
			const d = $from.depth, parent = $from.node(d - 1), i = $from.index(d - 1);
			if (parent.canReplaceWith(i, i + 1, node.type)) {
				at = $from.before(d);
				replace = true;
			}
		}
		if (at == null)
			for (let d = $from.depth; d >= 1; d--) {
				const parent = $from.node(d - 1), i = $from.indexAfter(d - 1);
				if (parent.canReplaceWith(i, i, node.type)) {
					at = $from.after(d);
					break;
				}
			}
		if (at == null) return false;
		if (!dispatch) return true;
		let tr = replace ? state.tr.replaceWith(at, at + p.nodeSize, node) : state.tr.insert(at, node);
		const after = at + node.nodeSize;
		// always somewhere to carry on writing after it
		const $after = tr.doc.resolve(after);
		if (!$after.nodeAfter && $after.parent.canReplaceWith($after.index(), $after.index(), N.paragraph)) tr = tr.insert(after, N.paragraph.create());
		const target = caretInside && !node.type.spec.atom && node.type !== N.horizontal_rule ? at + 1 : after;
		const sel = TextSelection.findFrom(tr.doc.resolve(Math.min(target, tr.doc.content.size)), 1, true);
		if (sel) tr = tr.setSelection(sel);
		dispatch(tr.scrollIntoView());
		return true;
	};
}
function codeBlock(state, dispatch) {
	const { $from, empty } = state.selection;
	if (inside(state, N.code_block)) return false;
	if (empty && $from.parent.type === N.paragraph && $from.parent.content.size === 0) return setBlockType(N.code_block)(state, dispatch);
	if (!empty && $from.sameParent(state.selection.$to)) {
		const text = state.doc.textBetween(state.selection.from, state.selection.to, '\n');
		if (dispatch) {
			const node = N.code_block.create({}, text ? schema.text(text) : null);
			const tr = state.tr.replaceSelectionWith(node);
			dispatch(tr.scrollIntoView());
		}
		return true;
	}
	return insertBlock(N.code_block.create())(state, dispatch);
}
function table(state, dispatch) {
	const cell = (head) => (head ? N.table_header : N.table_cell).create();
	const row = (head) => N.table_row.create(null, [cell(head), cell(head)]);
	return insertBlock(N.table.create(null, [row(true), row(false), row(false)]))(state, dispatch);
}
function addCaption(state, dispatch) {
	const { $from } = state.selection;
	for (let d = $from.depth; d > 0; d--) {
		if ($from.node(d).type !== N.table) continue;
		const after = $from.after(d);
		const next = state.doc.resolve(after).nodeAfter;
		if (next && next.type === N.caption) {
			if (dispatch) dispatch(state.tr.setSelection(TextSelection.create(state.doc, after + 1)).scrollIntoView());
			return true;
		}
		if (dispatch) {
			const tr = state.tr.insert(after, N.caption.create());
			dispatch(tr.setSelection(TextSelection.create(tr.doc, after + 1)).scrollIntoView());
		}
		return true;
	}
	return false;
}
const box = (kind) => (state, dispatch) => wrapIn(N.callout, { kind, title: '' })(state, dispatch);
const foldOut = (state, dispatch) => wrapIn(N.details, { title: 'More' })(state, dispatch);
const list = (type) => (state, dispatch) => (inside(state, type) ? liftListItem(N.list_item)(state, dispatch) : wrapInList(type)(state, dispatch));
const quote = (state, dispatch) => (inside(state, N.blockquote) ? lift(state, dispatch) : wrapIn(N.blockquote)(state, dispatch));
const line = (state, dispatch) => insertBlock(N.horizontal_rule.create(), false)(state, dispatch);
const hardBreak = (state, dispatch) => {
	if (dispatch) dispatch(state.tr.replaceSelectionWith(N.hard_break.create()).scrollIntoView());
	return true;
};
const inCode = (state) => state.selection.$from.parent.type === N.code_block;
const codeTab = (state, dispatch) => {
	if (!inCode(state)) return false;
	if (dispatch) dispatch(state.tr.insertText('    '));
	return true;
};
const codeNewline = (state, dispatch) => {
	if (!inCode(state)) return false;
	if (dispatch) dispatch(state.tr.insertText('\n'));
	return true;
};

/* ---------- typing Markdown still works: ## , - , 1. , > , ``` , **bold**, `code`, $x$, [[Note]] ---------- */
function markRule(re, type) {
	return new InputRule(re, (state, m, start, end) => {
		const text = m[2];
		if (!text) return null;
		const tr = state.tr;
		const from = start + m[0].indexOf(m[1]);
		tr.replaceWith(from, end, schema.text(text, [type.create()]));
		tr.removeStoredMark(type);
		return tr;
	});
}
const rules = inputRules({
	rules: [
		textblockTypeInputRule(/^(#{1,4})\s$/, N.heading, (m) => ({ level: Math.max(2, m[1].length) })),
		wrappingInputRule(/^\s*>\s$/, N.blockquote),
		wrappingInputRule(/^\s*([-+*])\s$/, N.bullet_list, (m) => ({ bullet: m[1] === '+' ? '-' : m[1] })),
		wrappingInputRule(/^(\d+)\.\s$/, N.ordered_list, (m) => ({ order: +m[1] }), (m, node) => node.childCount + node.attrs.order === +m[1]),
		textblockTypeInputRule(/^```([\w+#.-]*)\s$/, N.code_block, (m) => ({ language: m[1] })),
		new InputRule(/^---$/, (state, m, start, end) => {
			const $s = state.doc.resolve(start);
			if ($s.parent.type !== N.paragraph || $s.parent.textContent.length !== 2) return null;
			const tr = state.tr.replaceWith($s.before(), $s.after(), [N.horizontal_rule.create(), N.paragraph.create()]);
			return tr.setSelection(TextSelection.create(tr.doc, $s.before() + 2));
		}),
		markRule(/(\*\*([^*]+)\*\*)$/, M.strong),
		markRule(/(?:^|[^*])(\*([^*\s][^*]*)\*)$/, M.em),
		markRule(/(`([^`]+)`)$/, M.code),
		new InputRule(/(?:^|\s)(\$([^$\s][^$]*)\$)$/, (state, m, start, end) => {
			const from = start + m[0].indexOf(m[1]);
			return state.tr.replaceWith(from, end, N.math_inline.create({ tex: m[2] }));
		}),
		new InputRule(/(\[\[([^\]\n]+)\]\])$/, (state, m, start, end) => {
			const from = start + m[0].indexOf(m[1]);
			return state.tr.replaceWith(from, end, N.wiki.create({ target: m[2].trim() }));
		}),
	],
});

/* ---------- a placeholder in an empty note ---------- */
const placeholder = (text) =>
	new Plugin({
		props: {
			decorations(state) {
				const d = state.doc;
				if (d.childCount !== 1 || !d.firstChild.isTextblock || d.firstChild.content.size) return null;
				return DecorationSet.create(d, [Decoration.node(0, d.firstChild.nodeSize, { class: 'is-empty', 'data-placeholder': text })]);
			},
		},
	});

/* ---------- the little form that opens under a link, a formula or a note link ---------- */
let openPop = null;
if (typeof document !== 'undefined')
	document.addEventListener('mousedown', (e) => {
		if (openPop && !openPop.contains(e.target)) closePop();
	});
function closePop() {
	if (openPop) openPop.remove();
	openPop = null;
}
function popover(view, pos, { fields, apply, remove, preview, note }) {
	closePop();
	const form = el('form', { class: 'rich-pop' });
	const inputs = fields.map((f) => {
		const input = el('input', { name: f.name, value: f.value || '', placeholder: f.placeholder || '', list: f.list ? 'rich-pop-list' : null, ...OFF });
		form.append(el('label', {}, el('span', {}, f.label), input));
		return input;
	});
	if (fields.some((f) => f.list)) {
		const dl = el('datalist', { id: 'rich-pop-list' });
		fields.find((f) => f.list).list.forEach((t) => dl.append(el('option', { value: t })));
		form.append(dl);
	}
	const shown = preview ? el('div', { class: 'rich-pop-preview' }) : null;
	if (shown) {
		form.append(shown);
		const draw = () => preview(shown, inputs[0].value);
		inputs[0].addEventListener('input', draw);
		draw();
	}
	if (note) form.append(el('p', { class: 'rich-pop-note' }, note));
	const row = el('div', { class: 'rich-pop-row' }, el('button', { type: 'submit', class: 'btn primary' }, 'Apply'));
	if (remove) row.append(el('button', { type: 'button', class: 'btn ghost', onclick: () => (remove(), closePop(), view.focus()) }, 'Remove'));
	row.append(el('button', { type: 'button', class: 'btn ghost', onclick: () => (closePop(), view.focus()) }, 'Cancel'));
	form.append(row);
	form.addEventListener('submit', (e) => {
		e.preventDefault();
		e.stopPropagation();
		apply(Object.fromEntries(inputs.map((i) => [i.name, i.value])));
		closePop();
		view.focus();
	});
	form.addEventListener('keydown', (e) => {
		if (e.key === 'Escape') {
			e.preventDefault();
			e.stopPropagation();
			closePop();
			view.focus();
		}
		e.stopPropagation();
	});
	document.body.append(form);
	const c = view.coordsAtPos(Math.min(pos, view.state.doc.content.size));
	const w = Math.min(340, window.innerWidth - 16);
	form.style.width = w + 'px';
	form.style.left = Math.max(8, Math.min(c.left, window.innerWidth - w - 8)) + window.scrollX + 'px';
	form.style.top = c.bottom + 6 + window.scrollY + 'px';
	openPop = form;
	setTimeout(() => {
		inputs[0].focus();
		inputs[0].select();
	}, 0);
	return form;
}
function editLink(view) {
	const { state } = view;
	let { from, to, empty, $from } = state.selection;
	let href = '';
	const on = M.link.isInSet($from.marks()) || (state.selection.$to && M.link.isInSet(state.selection.$to.marks()));
	if (on) {
		href = on.attrs.href;
		// the whole linked text
		const start = $from.start(), parent = $from.parent;
		let s = $from.parentOffset, e = $from.parentOffset;
		parent.forEach((child, offset) => {
			if (on.isInSet(child.marks) && offset <= $from.parentOffset && offset + child.nodeSize >= $from.parentOffset) {
				s = Math.min(s, offset);
				e = Math.max(e, offset + child.nodeSize);
			}
		});
		from = start + s;
		to = start + e;
		empty = from === to;
	}
	popover(view, from, {
		fields: [
			{ name: 'href', label: 'Address', value: href, placeholder: 'https://' },
			...(empty ? [{ name: 'text', label: 'Text', value: '', placeholder: 'The words that link' }] : []),
		],
		apply: ({ href, text }) => {
			href = href.trim();
			if (!href) return;
			let tr = view.state.tr;
			if (empty) {
				const words = (text || href).trim();
				tr = tr.insert(from, schema.text(words, [M.link.create({ href })]));
			} else {
				tr = tr.removeMark(from, to, M.link).addMark(from, to, M.link.create({ href }));
			}
			view.dispatch(tr);
		},
		remove: on ? () => view.dispatch(view.state.tr.removeMark(from, to, M.link)) : null,
	});
}
function editWiki(view, pos, titles) {
	const node = pos != null ? view.state.doc.nodeAt(pos) : null;
	const at = pos != null ? pos : view.state.selection.from;
	popover(view, at, {
		fields: [{ name: 'target', label: 'Note', value: node ? node.attrs.target : '', placeholder: 'Title of a note', list: titles() }],
		note: 'Links to another note by its title.',
		apply: ({ target }) => {
			target = target.trim();
			if (!target) return;
			if (node) view.dispatch(view.state.tr.setNodeMarkup(pos, null, { target }));
			else view.dispatch(view.state.tr.replaceSelectionWith(N.wiki.create({ target })).scrollIntoView());
		},
		remove: node ? () => view.dispatch(view.state.tr.delete(pos, pos + node.nodeSize)) : null,
	});
}
function editMath(view, pos, display) {
	const node = pos != null ? view.state.doc.nodeAt(pos) : null;
	const type = display ? N.math_block : N.math_inline;
	const { from, to, empty } = view.state.selection;
	const start = node ? node.attrs.tex : empty ? '' : view.state.doc.textBetween(from, to, ' ');
	popover(view, pos != null ? pos : from, {
		fields: [{ name: 'tex', label: display ? 'Formula block (TeX)' : 'Formula (TeX)', value: start, placeholder: 'O(n \\log n)' }],
		preview: (target, v) => tex(target, v, display),
		apply: ({ tex: t }) => {
			if (node) view.dispatch(view.state.tr.setNodeMarkup(pos, null, { tex: t }));
			else if (display) insertBlock(N.math_block.create({ tex: t }), false)(view.state, view.dispatch);
			else view.dispatch(view.state.tr.replaceSelectionWith(N.math_inline.create({ tex: t })).scrollIntoView());
		},
		remove: node ? () => view.dispatch(view.state.tr.delete(pos, pos + node.nodeSize)) : null,
	});
}

/* ---------- how the special blocks look while writing ---------- */
// Enter in these little fields must not send the whole form (that would save)
const field = (attrs) => el('input', { ...OFF, ...attrs, onkeydown: (e) => e.key === 'Enter' && e.preventDefault() });
function headerNode(view, getPos, node, build) {
	const set = (key, value) => {
		const pos = getPos();
		if (pos == null) return;
		const cur = view.state.doc.nodeAt(pos);
		if (!cur || cur.attrs[key] === value) return;
		view.dispatch(view.state.tr.setNodeMarkup(pos, null, { ...cur.attrs, [key]: value }));
	};
	const unwrap = () => {
		const pos = getPos();
		if (pos == null) return;
		const cur = view.state.doc.nodeAt(pos);
		const $in = view.state.doc.resolve(pos + 1);
		const range = $in.blockRange(view.state.doc.resolve(pos + cur.nodeSize - 1));
		if (cur.type === N.code_block) view.dispatch(view.state.tr.setNodeMarkup(pos, N.paragraph, null));
		else if (range && cur.content.size && liftTarget(range) != null) view.dispatch(view.state.tr.lift(range, liftTarget(range)));
		else view.dispatch(view.state.tr.delete(pos, pos + cur.nodeSize));
		view.focus();
	};
	return build(set, unwrap);
}
class CodeBlockView {
	constructor(node, view, getPos) {
		this.node = node;
		headerNode(view, getPos, node, (set, unwrap) => {
			this.lang = field({ class: 'cb-lang', placeholder: 'language', value: node.attrs.language, 'aria-label': 'Language' });
			this.file = field({ class: 'cb-file', placeholder: 'file name (optional)', value: node.attrs.title, 'aria-label': 'File name' });
			this.lang.addEventListener('input', () => set('language', this.lang.value.trim()));
			this.file.addEventListener('input', () => set('title', this.file.value.trim()));
			this.head = el('div', { class: 'block-head', contenteditable: 'false' }, el('span', { class: 'block-name' }, 'Code'), this.lang, this.file, el('button', { type: 'button', class: 'block-x', title: 'Turn back into text', onclick: unwrap }, 'Remove'));
		});
		this.code = el('code');
		this.dom = el('div', { class: 'cb' }, this.head, el('pre', {}, this.code));
		this.contentDOM = this.code;
	}
	update(node) {
		if (node.type !== this.node.type) return false;
		this.node = node;
		if (document.activeElement !== this.lang) this.lang.value = node.attrs.language;
		if (document.activeElement !== this.file) this.file.value = node.attrs.title;
		return true;
	}
	stopEvent(e) {
		return this.head.contains(e.target);
	}
	ignoreMutation(m) {
		return this.head.contains(m.target);
	}
}
class CalloutView {
	constructor(node, view, getPos) {
		this.node = node;
		headerNode(view, getPos, node, (set, unwrap) => {
			this.kind = el('select', { class: 'box-kind', 'aria-label': 'Kind of box' }, ...BOX_KINDS.map(([v, t]) => el('option', { value: v, selected: v === node.attrs.kind }, t)));
			if (!BOX_KINDS.some(([v]) => v === node.attrs.kind)) this.kind.append(el('option', { value: node.attrs.kind, selected: true }, node.attrs.kind));
			this.title = field({ class: 'box-title', placeholder: 'Title (optional)', value: node.attrs.title, 'aria-label': 'Title of the box' });
			this.kind.addEventListener('change', () => set('kind', this.kind.value));
			this.title.addEventListener('input', () => set('title', this.title.value));
			this.head = el('div', { class: 'block-head', contenteditable: 'false' }, el('span', { class: 'block-name' }, 'Box'), this.kind, this.title, el('button', { type: 'button', class: 'block-x', title: 'Take the text out of the box', onclick: unwrap }, 'Remove'));
		});
		this.body = el('div', { class: 'block-body' });
		this.dom = el('div', { class: 'box', 'data-kind': node.attrs.kind }, this.head, this.body);
		this.contentDOM = this.body;
	}
	update(node) {
		if (node.type !== this.node.type) return false;
		this.node = node;
		this.dom.dataset.kind = node.attrs.kind;
		if (document.activeElement !== this.kind) this.kind.value = node.attrs.kind;
		if (document.activeElement !== this.title) this.title.value = node.attrs.title;
		return true;
	}
	stopEvent(e) {
		return this.head.contains(e.target);
	}
	ignoreMutation(m) {
		return this.head.contains(m.target);
	}
}
class DetailsView {
	constructor(node, view, getPos) {
		this.node = node;
		headerNode(view, getPos, node, (set, unwrap) => {
			this.title = field({ class: 'fold-title', placeholder: 'What the reader clicks', value: node.attrs.title, 'aria-label': 'Title of the fold-out' });
			this.title.addEventListener('input', () => set('title', this.title.value));
			this.head = el('div', { class: 'block-head', contenteditable: 'false' }, el('span', { class: 'block-name' }, 'Fold-out'), this.title, el('button', { type: 'button', class: 'block-x', title: 'Take the text out of the fold-out', onclick: unwrap }, 'Remove'));
		});
		this.body = el('div', { class: 'block-body' });
		this.dom = el('div', { class: 'fold' }, this.head, this.body);
		this.contentDOM = this.body;
	}
	update(node) {
		if (node.type !== this.node.type) return false;
		this.node = node;
		if (document.activeElement !== this.title) this.title.value = node.attrs.title;
		return true;
	}
	stopEvent(e) {
		return this.head.contains(e.target);
	}
	ignoreMutation(m) {
		return this.head.contains(m.target);
	}
}
class AtomView {
	constructor(node, view, getPos, draw, onOpen) {
		this.node = node;
		this.draw = draw;
		this.dom = draw(node);
		this.dom.addEventListener('click', (e) => {
			e.preventDefault();
			onOpen(getPos());
		});
	}
	update(node) {
		if (node.type !== this.node.type) return false;
		if (node.attrs !== this.node.attrs) {
			const fresh = this.draw(node);
			this.dom.replaceChildren(...fresh.childNodes);
			this.dom.className = fresh.className;
		}
		this.node = node;
		return true;
	}
	selectNode() {
		this.dom.classList.add('picked');
	}
	deselectNode() {
		this.dom.classList.remove('picked');
	}
	ignoreMutation() {
		return true;
	}
}

/* ---------- the "/" menu ---------- */
const slashKey = new PluginKey('slash');
function slashMenu(items) {
	let menu = null, shown = [], index = 0, match = null, dismissed = null;
	const hide = () => {
		if (menu) menu.remove();
		menu = null;
		match = null;
	};
	const find = (state) => {
		const { $from, empty } = state.selection;
		if (!empty || $from.parent.type.spec.code || !$from.parent.isTextblock) return null;
		const before = $from.parent.textBetween(0, $from.parentOffset, '\n', '\ufffc');
		const m = /(?:^|\s)\/([\w-]*(?: [\w-]*)?)$/.exec(before);
		if (!m) return null;
		const from = $from.pos - m[1].length - 1;
		return { from, to: $from.pos, query: m[1].toLowerCase() };
	};
	const run = (view, item) => {
		const m = match;
		hide();
		if (!m) return;
		view.dispatch(view.state.tr.delete(m.from, m.to));
		item.run(view);
		view.focus();
	};
	const draw = (view) => {
		if (!menu) {
			menu = el('div', { class: 'slash', role: 'listbox' });
			document.body.append(menu);
		}
		menu.replaceChildren(
			...shown.map((it, i) =>
				el('button', { type: 'button', class: 'slash-item', role: 'option', 'aria-selected': i === index ? 'true' : 'false', onmousedown: (e) => (e.preventDefault(), run(view, it)) }, el('span', { class: 'slash-t' }, it.label), el('span', { class: 'slash-h' }, it.hint || ''))
			)
		);
		const c = view.coordsAtPos(match.from);
		const h = Math.min(320, shown.length * 34 + 8);
		const below = c.bottom + 6 + h < window.innerHeight;
		menu.style.left = Math.max(8, Math.min(c.left, window.innerWidth - 268)) + window.scrollX + 'px';
		menu.style.top = (below ? c.bottom + 6 : c.top - h - 6) + window.scrollY + 'px';
		menu.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
	};
	return new Plugin({
		key: slashKey,
		view: () => ({
			update(view) {
				const m = find(view.state);
				if (!m || (dismissed && dismissed === m.from)) {
					if (!m) dismissed = null;
					return hide();
				}
				const q = m.query.trim();
				const next = items.filter((it) => !q || it.label.toLowerCase().split(' ').some((w) => w.startsWith(q)) || it.label.toLowerCase().startsWith(q) || (it.keys || '').includes(q));
				if (!next.length) return hide();
				if (!match || match.query !== m.query) index = 0;
				match = m;
				shown = next;
				draw(view);
			},
			destroy: hide,
		}),
		props: {
			handleKeyDown(view, e) {
				if (!menu || !match) return false;
				if (e.key === 'ArrowDown') index = (index + 1) % shown.length;
				else if (e.key === 'ArrowUp') index = (index - 1 + shown.length) % shown.length;
				else if (e.key === 'Enter' || e.key === 'Tab') {
					run(view, shown[index]);
					return true;
				} else if (e.key === 'Escape') {
					dismissed = match.from;
					hide();
					return true;
				} else return false;
				draw(view);
				return true;
			},
		},
	});
}

/* ---------- the writing box ---------- */
export function richText(t, opts = {}) {
	if (t.rich) return t.rich;
	const proto = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
	const titles = opts.notes || (() => []);
	let focusStats = null;
	let original = proto.get.call(t);
	let originalDoc = parse(original);
	let cache = { doc: null, md: '' };
	const fire = () => t.dispatchEvent(new Event('input', { bubbles: true }));
	const markdownOf = (doc) => {
		if (doc.eq(originalDoc)) return original;
		if (cache.doc !== doc) cache = { doc, md: write(doc) };
		return cache.md;
	};

	// pictures pasted or dropped in are saved to the site first, then put in where the caret is
	async function pictures(view, files, pos) {
		const pics = [...(files || [])].filter((f) => /^image\//.test(f.type));
		if (!pics.length || !opts.upload) return false;
		for (const f of pics) {
			const src = await opts.upload(f);
			if (!src) continue;
			const node = N.image.create({ src, alt: '' });
			const at = pos != null ? pos : view.state.selection.from;
			view.dispatch(view.state.tr.insert(Math.min(at, view.state.doc.content.size), node).scrollIntoView());
		}
		return true;
	}
	const pickPicture = () => {
		const input = el('input', { type: 'file', accept: 'image/*', multiple: true });
		input.addEventListener('change', () => pictures(view, input.files));
		input.click();
	};

	const items = [
		{ label: 'Text', hint: 'A plain paragraph', run: (v) => setBlockType(N.paragraph)(v.state, v.dispatch) },
		{ label: 'Heading', hint: 'A section heading', keys: 'h2 title', run: (v) => setBlockType(N.heading, { level: 2 })(v.state, v.dispatch) },
		{ label: 'Subheading', hint: 'A smaller heading', keys: 'h3', run: (v) => setBlockType(N.heading, { level: 3 })(v.state, v.dispatch) },
		{ label: 'Bullet list', hint: 'A list with dots', keys: 'ul', run: (v) => list(N.bullet_list)(v.state, v.dispatch) },
		{ label: 'Numbered list', hint: '1. 2. 3.', keys: 'ol', run: (v) => list(N.ordered_list)(v.state, v.dispatch) },
		{ label: 'Code block', hint: 'Code with a language and file name', keys: 'snippet ``` pre', run: (v) => codeBlock(v.state, v.dispatch) },
		{ label: 'Table', hint: 'Rows and columns', run: (v) => table(v.state, v.dispatch) },
		{ label: 'Tip box', hint: 'A box on the side', keys: 'callout aside', run: (v) => box('TIP')(v.state, v.dispatch) },
		{ label: 'Note box', hint: 'A box on the side', keys: 'callout aside', run: (v) => box('NOTE')(v.state, v.dispatch) },
		{ label: 'Warning box', hint: 'A box on the side', keys: 'callout caution', run: (v) => box('WARNING')(v.state, v.dispatch) },
		{ label: 'Fold-out', hint: 'Opens on a click', keys: 'details collapse toggle spoiler', run: (v) => foldOut(v.state, v.dispatch) },
		{ label: 'Quote', hint: 'Someone else\u2019s words', keys: 'blockquote', run: (v) => quote(v.state, v.dispatch) },
		{ label: 'Formula', hint: 'TeX in a line, like O(n)', keys: 'math latex tex equation', run: (v) => editMath(v, null, false) },
		{ label: 'Formula block', hint: 'TeX on its own line', keys: 'math latex tex equation', run: (v) => editMath(v, null, true) },
		{ label: 'Note link', hint: 'Link to another note', keys: 'wiki [[', run: (v) => editWiki(v, null, titles) },
		{ label: 'Link', hint: 'A web address', keys: 'url href', run: (v) => editLink(v) },
		{ label: 'Picture', hint: 'Upload an image', keys: 'image photo img', run: () => pickPicture() },
		{ label: 'Line', hint: 'A divider', keys: 'hr rule divider ---', run: (v) => line(v.state, v.dispatch) },
	];

	const plugins = [
		rules,
		slashMenu(items),
		keymap({
			'Mod-z': undo,
			'Mod-y': redo,
			'Shift-Mod-z': redo,
			'Mod-b': toggleMark(M.strong),
			'Mod-i': toggleMark(M.em),
			'Mod-e': toggleMark(M.code),
			'Mod-k': (s, d, v) => (editLink(v), true),
			Enter: chainCommands(codeNewline, splitListItem(N.list_item)),
			'Mod-Enter': exitCode,
			'Shift-Enter': chainCommands(codeNewline, hardBreak),
			Tab: chainCommands(codeTab, goToNextCell(1), sinkListItem(N.list_item)),
			'Shift-Tab': chainCommands(goToNextCell(-1), liftListItem(N.list_item)),
		}),
		keymap(baseKeymap),
		history(),
		dropCursor(),
		gapCursor(),
		tableEditing(),
		placeholder(t.getAttribute('placeholder') || 'Write here. Type / for headings, code, tables and more.'),
		new Plugin({ view: () => ({ update: (v) => paint(v) }) }),
	];
	const make = (doc) => EditorState.create({ doc, plugins });

	/* the toolbar */
	const B = (label, title, act, cls = '') => el('button', { type: 'button', class: 'tb ' + cls, title, onmousedown: (e) => e.preventDefault(), onclick: () => (act(view), view.focus()) }, label);
	const kind = el(
		'select',
		{ class: 'tb-kind', title: 'Kind of text', 'aria-label': 'Kind of text' },
		el('option', { value: 'p' }, 'Text'),
		el('option', { value: 'h2' }, 'Heading'),
		el('option', { value: 'h3' }, 'Subheading'),
		el('option', { value: 'h4' }, 'Small heading'),
		el('option', { value: 'code' }, 'Code block')
	);
	kind.addEventListener('change', () => {
		const v = kind.value, s = view.state, d = view.dispatch;
		if (v === 'p') setBlockType(N.paragraph)(s, d);
		else if (v === 'code') codeBlock(s, d);
		else setBlockType(N.heading, { level: +v[1] })(s, d);
		view.focus();
	});
	const btn = {
		bold: B('B', `Bold (${MOD}B)`, (v) => toggleMark(M.strong)(v.state, v.dispatch), 'b'),
		italic: B('I', `Italic (${MOD}I)`, (v) => toggleMark(M.em)(v.state, v.dispatch), 'i'),
		code: B('Code', `Code in a line (${MOD}E)`, (v) => toggleMark(M.code)(v.state, v.dispatch), 'mono'),
		link: B('Link', `Link (${MOD}K)`, (v) => editLink(v)),
		ul: B('List', 'Bullet list', (v) => list(N.bullet_list)(v.state, v.dispatch)),
		ol: B('1. List', 'Numbered list', (v) => list(N.ordered_list)(v.state, v.dispatch)),
		quote: B('Quote', 'Quote', (v) => quote(v.state, v.dispatch)),
		codeblock: B('Code block', 'Code block, with a language and a file name', (v) => codeBlock(v.state, v.dispatch)),
		table: B('Table', 'Table', (v) => table(v.state, v.dispatch)),
	};
	// the rest go in one menu, so the toolbar stays on one row
	const more = [
		['Table', (v) => table(v.state, v.dispatch)],
		['Quote', (v) => quote(v.state, v.dispatch)],
		['Box', (v) => box('TIP')(v.state, v.dispatch)],
		['Fold-out', (v) => foldOut(v.state, v.dispatch)],
		['Formula', (v) => editMath(v, null, false)],
		['Formula block', (v) => editMath(v, null, true)],
		['Note link', (v) => editWiki(v, null, titles)],
		['Picture', () => pickPicture()],
		['Line', (v) => line(v.state, v.dispatch)],
	];
	const insert = el('select', { class: 'tb-kind tb-insert', title: 'Insert a table, box, fold-out, formula, note link, picture or line', 'aria-label': 'Insert' }, el('option', { value: '' }, 'Insert…'), ...more.map(([t], i) => el('option', { value: String(i) }, t)));
	insert.addEventListener('change', () => {
		const pick = more[+insert.value];
		insert.value = '';
		if (!pick) return;
		view.focus();
		pick[1](view);
	});
	const modeBtn = el('button', { type: 'button', class: 'tb tb-mode', title: 'Show the plain Markdown', 'aria-pressed': 'false' }, 'Markdown');
	const focusBtn = el('button', { type: 'button', class: 'tb tb-focus', title: `Focus mode (${mac ? '⌘⇧F' : 'Ctrl+Shift+F'}). Esc to leave.` }, 'Focus');
	const sep = () => el('span', { class: 'tb-sep', 'aria-hidden': 'true' });
	const formatting = el('div', { class: 'tb-group' }, kind, sep(), btn.bold, btn.italic, btn.code, btn.link, sep(), btn.ul, btn.ol, sep(), btn.codeblock, insert);
	const bar = el('div', { class: 'rich-bar', role: 'toolbar', 'aria-label': 'Formatting' }, formatting, el('span', { class: 'tb-grow' }), modeBtn, focusBtn);
	const tableBar = el(
		'div',
		{ class: 'rich-table-bar', hidden: true },
		el('span', { class: 'block-name' }, 'Table'),
		B('Row +', 'Add a row below', (v) => addRowAfter(v.state, v.dispatch)),
		B('Row −', 'Delete this row', (v) => deleteRow(v.state, v.dispatch)),
		B('Column +', 'Add a column to the right', (v) => addColumnAfter(v.state, v.dispatch)),
		B('Column −', 'Delete this column', (v) => deleteColumn(v.state, v.dispatch)),
		B('Caption', 'A caption under the table', (v) => addCaption(v.state, v.dispatch)),
		B('Delete table', 'Delete the whole table', (v) => deleteTable(v.state, v.dispatch))
	);
	const surface = el('div', { class: 'rich-surface' });
	const source = el('div', { class: 'rich-source', hidden: true });
	const wrap = el('div', { class: 'rich' }, bar, tableBar, surface, source);

	function paint(v) {
		const s = v.state;
		const set = (b, on) => b.setAttribute('aria-pressed', on ? 'true' : 'false');
		set(btn.bold, markOn(s, M.strong));
		set(btn.italic, markOn(s, M.em));
		set(btn.code, markOn(s, M.code));
		set(btn.link, markOn(s, M.link));
		set(btn.ul, inside(s, N.bullet_list));
		set(btn.ol, inside(s, N.ordered_list));
		const p = s.selection.$from.parent;
		kind.value = p.type === N.heading ? 'h' + Math.min(4, Math.max(2, p.attrs.level)) : p.type === N.code_block ? 'code' : 'p';
		tableBar.hidden = !isInTable(s);
		if (focusStats) focusStats.count();
	}

	const view = new EditorView(surface, {
		state: make(originalDoc),
		attributes: { class: 'rich-text', ...OFF, 'aria-label': t.getAttribute('aria-label') || 'Text', role: 'textbox', 'aria-multiline': 'true' },
		nodeViews: {
			code_block: (n, v, g) => new CodeBlockView(n, v, g),
			callout: (n, v, g) => new CalloutView(n, v, g),
			details: (n, v, g) => new DetailsView(n, v, g),
			math_inline: (n, v, g) =>
				new AtomView(n, v, g, (node) => {
					const s = el('span', { class: 'math', title: 'Formula. Click to change.' });
					tex(s, node.attrs.tex, false);
					return s;
				}, (pos) => editMath(v, pos, false)),
			math_block: (n, v, g) =>
				new AtomView(n, v, g, (node) => {
					const s = el('div', { class: 'math-block', title: 'Formula. Click to change.' });
					tex(s, node.attrs.tex, true);
					return s;
				}, (pos) => editMath(v, pos, true)),
			wiki: (n, v, g) =>
				new AtomView(n, v, g, (node) => el('span', { class: 'wiki', title: 'Link to the note "' + node.attrs.target + '". Click to change.' }, node.attrs.target), (pos) => editWiki(v, pos, titles)),
		},
		handlePaste(v, e) {
			const files = e.clipboardData && e.clipboardData.files;
			if (files && [...files].some((f) => /^image\//.test(f.type))) {
				e.preventDefault();
				pictures(v, files);
				return true;
			}
			return false;
		},
		handleDrop(v, e) {
			const files = e.dataTransfer && e.dataTransfer.files;
			if (files && [...files].some((f) => /^image\//.test(f.type))) {
				e.preventDefault();
				const at = v.posAtCoords({ left: e.clientX, top: e.clientY });
				pictures(v, files, at ? at.pos : null);
				return true;
			}
			return false;
		},
		dispatchTransaction(tr) {
			const before = view.state.doc;
			view.updateState(view.state.apply(tr));
			if (!before.eq(view.state.doc)) fire();
		},
	});

	/* Markdown, for when the plain text is easier */
	let mode = 'rich', src = null;
	function toSource() {
		if (mode === 'source') return;
		const text = markdownOf(view.state.doc);
		if (!src) {
			src = el('textarea', { class: 'body', 'aria-label': 'Markdown' });
			source.append(src);
			src.value = text;
			import('./live-editor.js').then(({ liveText }) => liveText(src));
			src.addEventListener('paste', async (e) => {
				const files = e.clipboardData && e.clipboardData.files;
				const pics = [...(files || [])].filter((f) => /^image\//.test(f.type));
				if (!pics.length || !opts.upload) return;
				e.preventDefault();
				for (const f of pics) {
					const s = await opts.upload(f);
					if (s) {
						src.setRangeText('![](' + s + ')', src.selectionStart, src.selectionEnd, 'end');
						fire();
					}
				}
			});
		} else src.value = text;
		mode = 'source';
		surface.hidden = true;
		tableBar.hidden = true;
		formatting.hidden = true;
		source.hidden = false;
		modeBtn.setAttribute('aria-pressed', 'true');
		modeBtn.textContent = 'Formatted';
		modeBtn.title = 'Show the formatted text';
		remember('source');
		src.focus();
	}
	function toRich() {
		if (mode === 'rich') return;
		const text = src.value;
		mode = 'rich';
		if (text !== markdownOf(view.state.doc)) {
			const doc = parse(text);
			view.dispatch(view.state.tr.replaceWith(0, view.state.doc.content.size, doc.content));
		}
		surface.hidden = false;
		formatting.hidden = false;
		source.hidden = true;
		modeBtn.setAttribute('aria-pressed', 'false');
		modeBtn.textContent = 'Markdown';
		modeBtn.title = 'Show the plain Markdown';
		remember('rich');
		paint(view);
		view.focus();
	}
	const remember = (m) => {
		try {
			localStorage.setItem(MODE, m);
		} catch {
			/* optional */
		}
	};
	modeBtn.addEventListener('click', () => (mode === 'rich' ? toSource() : toRich()));

	/* Focus: only the words on the page, a quiet count in the corner, Esc to leave */
	function words() {
		const text = mode === 'source' ? src.value : view.state.doc.textBetween(0, view.state.doc.content.size, ' ', ' ');
		return (text.match(/[\p{L}\p{N}][\p{L}\p{N}'’_-]*/gu) || []).length;
	}
	function enterFocus() {
		if (focusStats) return;
		document.body.classList.add('focus-mode');
		wrap.classList.add('in-focus');
		const started = Date.now();
		const out = el('span', { class: 'focus-count' });
		const leave = el('button', { type: 'button', class: 'focus-leave', onclick: () => leaveFocus() }, 'Leave focus (Esc)');
		const box = el('div', { class: 'focus-stats', 'aria-live': 'off' }, out, leave);
		document.body.append(box);
		const show = () => {
			const s = Math.floor((Date.now() - started) / 1000);
			const time = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
			const n = words();
			out.textContent = `${n} ${n === 1 ? 'word' : 'words'} · ${time}`;
		};
		const tick = setInterval(show, 1000);
		focusStats = { box, tick, count: show };
		show();
		(mode === 'source' ? src : view).focus();
		window.scrollTo({ top: 0 });
	}
	function leaveFocus() {
		if (!focusStats) return;
		clearInterval(focusStats.tick);
		focusStats.box.remove();
		focusStats = null;
		document.body.classList.remove('focus-mode');
		wrap.classList.remove('in-focus');
	}
	focusBtn.addEventListener('click', () => (focusStats ? leaveFocus() : enterFocus()));
	const onKey = (e) => {
		if (!wrap.isConnected) return document.removeEventListener('keydown', onKey, true);
		if (e.key === 'Escape' && focusStats && !openPop && !document.querySelector('.slash')) {
			e.preventDefault();
			leaveFocus();
		} else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f' && wrap.offsetParent) {
			e.preventDefault();
			focusStats ? leaveFocus() : enterFocus();
		}
	};
	document.addEventListener('keydown', onKey, true);

	/* the textarea it stands in for */
	t.classList.add('rich-src');
	t.tabIndex = -1;
	t.setAttribute('aria-hidden', 'true');
	t.after(wrap);
	const own = (k, get, set) => Object.defineProperty(t, k, { configurable: true, get, set });
	own('value', () => (mode === 'source' ? src.value : markdownOf(view.state.doc)), (v) => {
		original = v == null ? '' : String(v);
		originalDoc = parse(original);
		cache = { doc: null, md: '' };
		view.updateState(make(originalDoc));
		if (src) src.value = original;
	});
	t.focus = (o) => (mode === 'source' ? src.focus(o) : view.focus());
	t.blur = () => view.dom.blur();
	t.scrollIntoView = (o) => wrap.scrollIntoView(o);

	let start = 'rich';
	try {
		start = localStorage.getItem(MODE) || 'rich';
	} catch {
		/* optional */
	}
	if (start === 'source') toSource();
	paint(view);
	t.rich = { view, enterFocus, leaveFocus, toSource, toRich };
	return t.rich;
}
