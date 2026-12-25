// The formatted editor's idea of a note, and the way between it and Markdown.
//
// Settings shows a note as formatted text (src/settings/rich-editor.js) but the site keeps notes as
// Markdown files. This file holds the three pieces that join the two:
//   schema      what a note can contain: headings, lists, tables, code blocks with a file name,
//               boxes (> [!TIP] Title), fold-outs (::: details Title), formulas ($O(n)$), note links ([[Two Sum]])
//   parse(md)   Markdown to a document, with the same rules the site uses (src/lib/remark-notes.mjs)
//   write(doc)  a document back to Markdown, written the way the notes are already written
// It has no page code in it, so the round trip can be tested on every note outside a browser.
import { Schema } from 'prosemirror-model';
import { MarkdownParser, MarkdownSerializer, MarkdownSerializerState } from 'prosemirror-markdown';
import { tableNodes } from 'prosemirror-tables';
import MarkdownIt from 'markdown-it';
import container from 'markdown-it-container';

/* ---------- what a note can contain ---------- */
const cells = tableNodes({
	tableGroup: 'block',
	cellContent: 'inline*',
	cellAttributes: {
		align: {
			default: null,
			getFromDOM: (dom) => dom.style.textAlign || null,
			setDOMAttr: (value, attrs) => {
				if (value) attrs.style = (attrs.style || '') + `text-align: ${value};`;
			},
		},
	},
});

export const BOX_KINDS = [
	['NOTE', 'Note'],
	['TIP', 'Tip'],
	['IMPORTANT', 'Important'],
	['WARNING', 'Warning'],
	['CAUTION', 'Caution'],
];

export const schema = new Schema({
	nodes: {
		doc: { content: 'block+' },
		paragraph: {
			content: 'inline*',
			group: 'block',
			parseDOM: [{ tag: 'p' }],
			toDOM: () => ['p', 0],
		},
		heading: {
			attrs: { level: { default: 2 } },
			content: 'inline*',
			group: 'block',
			defining: true,
			parseDOM: [1, 2, 3, 4, 5, 6].map((level) => ({ tag: 'h' + level, attrs: { level } })),
			toDOM: (node) => ['h' + node.attrs.level, 0],
		},
		blockquote: {
			content: 'block+',
			group: 'block',
			defining: true,
			parseDOM: [{ tag: 'blockquote' }],
			toDOM: () => ['blockquote', 0],
		},
		// > [!TIP] Title, a box on the site
		callout: {
			attrs: { kind: { default: 'TIP' }, title: { default: '' } },
			content: 'block*',
			group: 'block',
			defining: true,
			parseDOM: [{ tag: 'div.callout', getAttrs: (d) => ({ kind: d.dataset.kind || 'TIP', title: d.dataset.title || '' }) }],
			toDOM: (node) => ['div', { class: 'callout', 'data-kind': node.attrs.kind, 'data-title': node.attrs.title }, 0],
		},
		// ::: details Title ... :::, a part that opens on a click
		details: {
			attrs: { title: { default: '' } },
			content: 'block+',
			group: 'block',
			defining: true,
			parseDOM: [{ tag: 'details', getAttrs: (d) => ({ title: d.querySelector('summary')?.textContent || '' }) }],
			toDOM: (node) => ['div', { class: 'details', 'data-title': node.attrs.title }, 0],
		},
		code_block: {
			attrs: { language: { default: '' }, title: { default: '' } },
			content: 'text*',
			marks: '',
			group: 'block',
			code: true,
			defining: true,
			parseDOM: [{ tag: 'pre', preserveWhitespace: 'full' }],
			toDOM: () => ['pre', ['code', 0]],
		},
		math_block: {
			attrs: { tex: { default: '' } },
			group: 'block',
			atom: true,
			selectable: true,
			parseDOM: [{ tag: 'div.math-block', getAttrs: (d) => ({ tex: d.dataset.tex || '' }) }],
			toDOM: (node) => ['div', { class: 'math-block', 'data-tex': node.attrs.tex }, node.attrs.tex],
		},
		horizontal_rule: {
			group: 'block',
			parseDOM: [{ tag: 'hr' }],
			toDOM: () => ['hr'],
		},
		bullet_list: {
			attrs: { tight: { default: true }, bullet: { default: '-' } },
			content: 'list_item+',
			group: 'block',
			parseDOM: [{ tag: 'ul' }],
			toDOM: () => ['ul', 0],
		},
		ordered_list: {
			attrs: { order: { default: 1 }, tight: { default: true } },
			content: 'list_item+',
			group: 'block',
			parseDOM: [{ tag: 'ol', getAttrs: (d) => ({ order: d.hasAttribute('start') ? +d.getAttribute('start') : 1 }) }],
			toDOM: (node) => (node.attrs.order === 1 ? ['ol', 0] : ['ol', { start: node.attrs.order }, 0]),
		},
		list_item: {
			content: 'paragraph block*',
			defining: true,
			parseDOM: [{ tag: 'li' }],
			toDOM: () => ['li', 0],
		},
		...cells,
		// ": A caption" right under a table
		caption: {
			content: 'inline*',
			group: 'block',
			parseDOM: [{ tag: 'p.table-caption' }],
			toDOM: () => ['p', { class: 'table-caption' }, 0],
		},
		text: { group: 'inline' },
		image: {
			inline: true,
			attrs: { src: {}, alt: { default: '' }, title: { default: null } },
			group: 'inline',
			draggable: true,
			parseDOM: [{ tag: 'img[src]', getAttrs: (d) => ({ src: d.getAttribute('src'), alt: d.getAttribute('alt') || '', title: d.getAttribute('title') }) }],
			toDOM: (node) => ['img', { src: node.attrs.src, alt: node.attrs.alt, title: node.attrs.title }],
		},
		math_inline: {
			inline: true,
			attrs: { tex: { default: '' } },
			group: 'inline',
			atom: true,
			parseDOM: [{ tag: 'span.math', getAttrs: (d) => ({ tex: d.dataset.tex || '' }) }],
			toDOM: (node) => ['span', { class: 'math', 'data-tex': node.attrs.tex }, node.attrs.tex],
		},
		// [[Another note]]
		wiki: {
			inline: true,
			attrs: { target: { default: '' } },
			group: 'inline',
			atom: true,
			parseDOM: [{ tag: 'span.wiki', getAttrs: (d) => ({ target: d.dataset.target || d.textContent }) }],
			toDOM: (node) => ['span', { class: 'wiki', 'data-target': node.attrs.target }, node.attrs.target],
		},
		hard_break: {
			inline: true,
			group: 'inline',
			selectable: false,
			parseDOM: [{ tag: 'br' }],
			toDOM: () => ['br'],
		},
	},
	marks: {
		link: {
			attrs: { href: {}, title: { default: null } },
			inclusive: false,
			parseDOM: [{ tag: 'a[href]', getAttrs: (d) => ({ href: d.getAttribute('href'), title: d.getAttribute('title') }) }],
			toDOM: (mark) => ['a', { href: mark.attrs.href, title: mark.attrs.title, rel: 'noopener' }],
		},
		em: {
			parseDOM: [{ tag: 'i' }, { tag: 'em' }, { style: 'font-style=italic' }],
			toDOM: () => ['em'],
		},
		strong: {
			parseDOM: [{ tag: 'strong' }, { tag: 'b', getAttrs: (d) => d.style.fontWeight !== 'normal' && null }],
			toDOM: () => ['strong'],
		},
		strike: {
			parseDOM: [{ tag: 's' }, { tag: 'del' }],
			toDOM: () => ['s'],
		},
		code: {
			code: true,
			parseDOM: [{ tag: 'code' }],
			toDOM: () => ['code'],
		},
	},
});

/* ---------- reading Markdown ---------- */
// $O(n)$ and $$...$$ inside a line
function mathInline(state, silent) {
	const src = state.src, start = state.pos;
	if (src.charCodeAt(start) !== 0x24) return false;
	let open = 1;
	while (src.charCodeAt(start + open) === 0x24) open++;
	if (open > 2) return false;
	let end = start + open;
	while ((end = src.indexOf('$'.repeat(open), end)) !== -1) {
		if (src.charCodeAt(end - 1) !== 0x5c && src.charCodeAt(end + open) !== 0x24) break;
		end += 1;
	}
	if (end === -1) return false;
	const tex = src.slice(start + open, end);
	if (!tex.trim()) return false;
	if (!silent) {
		const t = state.push('math_inline', 'math', 0);
		t.content = tex;
		t.markup = '$'.repeat(open);
	}
	state.pos = end + open;
	return true;
}
// $$ on a line of its own, a formula block
function mathBlock(state, startLine, endLine, silent) {
	const first = state.bMarks[startLine] + state.tShift[startLine];
	if (state.src.slice(first, first + 2) !== '$$') return false;
	const firstLine = state.src.slice(first + 2, state.eMarks[startLine]);
	if (firstLine.trim().endsWith('$$') && firstLine.trim().length > 2) {
		if (silent) return true;
		const t = state.push('math_block', 'math', 0);
		t.content = firstLine.trim().slice(0, -2).trim();
		t.map = [startLine, startLine + 1];
		state.line = startLine + 1;
		return true;
	}
	let line = startLine;
	const parts = firstLine.trim() ? [firstLine] : [];
	let closed = false;
	while (++line < endLine) {
		const s = state.bMarks[line] + state.tShift[line], text = state.src.slice(s, state.eMarks[line]);
		if (text.trim().endsWith('$$')) {
			const before = text.trim().slice(0, -2);
			if (before) parts.push(before);
			closed = true;
			break;
		}
		parts.push(state.src.slice(state.bMarks[line], state.eMarks[line]));
	}
	if (!closed) return false;
	if (silent) return true;
	const t = state.push('math_block', 'math', 0);
	t.content = parts.join('\n').trim();
	t.map = [startLine, line + 1];
	state.line = line + 1;
	return true;
}
// [[Another note]]
function wikiLink(state, silent) {
	const src = state.src, start = state.pos;
	if (src.charCodeAt(start) !== 0x5b || src.charCodeAt(start + 1) !== 0x5b) return false;
	const end = src.indexOf(']]', start + 2);
	if (end === -1) return false;
	const target = src.slice(start + 2, end);
	if (!target.trim() || target.includes('\n') || target.includes('[')) return false;
	if (!silent) {
		const t = state.push('wiki', 'span', 0);
		t.content = target;
	}
	state.pos = end + 2;
	return true;
}
// After the blocks are found and before the text inside them is read: boxes and table captions.
function notesBlocks(state) {
	const T = state.tokens;
	for (let i = 0; i < T.length; i++) {
		// > [!TIP] Title: a quote whose first line is the box's kind and title
		if (T[i].type === 'blockquote_open' && T[i + 1]?.type === 'paragraph_open' && T[i + 2]?.type === 'inline') {
			const m = /^\[!(\w+)\][+-]?[ \t]*([^\n]*)(?:\n|$)/.exec(T[i + 2].content);
			if (m) {
				T[i].type = 'callout_open';
				T[i].meta = { kind: m[1].toUpperCase(), title: m[2].trim() };
				let depth = 0;
				for (let j = i; j < T.length; j++) {
					if (T[j].type === 'blockquote_open' || T[j].type === 'callout_open') depth++;
					else if (T[j].type === 'blockquote_close' && --depth === 0) {
						T[j].type = 'callout_close';
						break;
					}
				}
				const rest = T[i + 2].content.slice(m[0].length);
				if (rest.trim()) T[i + 2].content = rest;
				else T.splice(i + 1, 3);
			}
		}
		// a last table row that starts with ": " is the table's caption
		if (T[i].type === 'table_close') {
			let k = i - 1;
			if (T[k]?.type === 'tbody_close') k--;
			if (T[k]?.type !== 'tr_close') continue;
			let s = k;
			while (s >= 0 && T[s].type !== 'tr_open') s--;
			const row = T.slice(s, k + 1);
			const inl = row.filter((t) => t.type === 'inline');
			if (!inl.length || !/^:\s/.test(inl[0].content) || inl.slice(1).some((t) => t.content.trim())) continue;
			const text = inl[0].content.replace(/^:\s+/, '');
			T.splice(s, k - s + 1);
			let close = s;
			while (T[close].type !== 'table_close') close++;
			// a body left with no rows goes too
			if (T[close - 1]?.type === 'tbody_close' && T[close - 2]?.type === 'tbody_open') {
				T.splice(close - 2, 2);
				close -= 2;
			}
			const open = new state.Token('caption_open', 'p', 1);
			const body = new state.Token('inline', '', 0);
			body.content = text;
			body.children = [];
			const shut = new state.Token('caption_close', 'p', -1);
			open.block = shut.block = true;
			T.splice(close + 1, 0, open, body, shut);
			i = close + 3;
		}
	}
}

export const md = new MarkdownIt('default', { html: false, breaks: true, linkify: false, typographer: false });
md.use(container, 'details', { validate: (params) => /^details(\s|$)/i.test(params.trim()) || !params.trim() });
md.inline.ruler.before('escape', 'math_inline', mathInline);
md.inline.ruler.before('link', 'wiki', wikiLink);
md.block.ruler.before('fence', 'math_block', mathBlock, { alt: ['paragraph', 'reference', 'blockquote', 'list'] });
md.core.ruler.after('block', 'notes_blocks', notesBlocks);

const align = (tok) => {
	const s = tok.attrGet('style') || '';
	const m = /text-align:\s*(left|right|center)/.exec(s);
	return { align: m ? m[1] : null };
};
const codeInfo = (info) => {
	const parts = String(info || '').trim().split(/\s+/);
	return { language: parts[0] || '', title: parts.slice(1).join(' ') };
};
const tight = (tok, tokens, i) => Boolean(tokens[i + 2] && tokens[i + 2].hidden);

const parser = new MarkdownParser(schema, md, {
	blockquote: { block: 'blockquote' },
	callout: { block: 'callout', getAttrs: (tok) => tok.meta },
	container_details: { block: 'details', getAttrs: (tok) => ({ title: tok.info.trim().replace(/^details\s*/i, '') }) },
	paragraph: { block: 'paragraph' },
	list_item: { block: 'list_item' },
	bullet_list: { block: 'bullet_list', getAttrs: (tok, tokens, i) => ({ tight: tight(tok, tokens, i), bullet: tok.markup || '-' }) },
	ordered_list: {
		block: 'ordered_list',
		getAttrs: (tok, tokens, i) => ({ order: +tok.attrGet('start') || 1, tight: tight(tok, tokens, i) }),
	},
	heading: { block: 'heading', getAttrs: (tok) => ({ level: +tok.tag.slice(1) }) },
	code_block: { block: 'code_block', noCloseToken: true },
	fence: { block: 'code_block', getAttrs: (tok) => codeInfo(tok.info), noCloseToken: true },
	math_block: { node: 'math_block', getAttrs: (tok) => ({ tex: tok.content }) },
	hr: { node: 'horizontal_rule' },
	table: { block: 'table' },
	thead: { ignore: true },
	tbody: { ignore: true },
	tr: { block: 'table_row' },
	th: { block: 'table_header', getAttrs: align },
	td: { block: 'table_cell', getAttrs: align },
	caption: { block: 'caption' },
	image: { node: 'image', getAttrs: (tok) => ({ src: tok.attrGet('src'), title: tok.attrGet('title') || null, alt: (tok.children[0] && tok.children[0].content) || '' }) },
	hardbreak: { node: 'hard_break' },
	softbreak: { node: 'hard_break' },
	math_inline: { node: 'math_inline', getAttrs: (tok) => ({ tex: tok.content }) },
	wiki: { node: 'wiki', getAttrs: (tok) => ({ target: tok.content }) },
	em: { mark: 'em' },
	strong: { mark: 'strong' },
	s: { mark: 'strike' },
	link: { mark: 'link', getAttrs: (tok) => ({ href: tok.attrGet('href'), title: tok.attrGet('title') || null }) },
	code_inline: { mark: 'code', noCloseToken: true },
});

export function parse(markdown) {
	const doc = parser.parse(String(markdown || ''));
	return doc;
}

/* ---------- writing Markdown ---------- */
// Escape only what would change how the line reads, so the Markdown stays easy to read and edit.
class NoteState extends MarkdownSerializerState {
	esc(str, startOfLine = false) {
		const start = startOfLine || this.lineStart;
		this.lineStart = false;
		const punct = /[!-/:-@[-`{-~]/;
		let out = '';
		for (let i = 0; i < str.length; i++) {
			const c = str[i], prev = str[i - 1], next = str[i + 1];
			const space = (ch) => ch === undefined || /\s/.test(ch);
			if (c === '\\' && next !== undefined && punct.test(next)) out += '\\\\';
			else if (c === '`' || c === '$') out += '\\' + c;
			else if (c === '*' && !(space(prev) && space(next))) out += '\\*';
			else if (c === '_' && !(/\w/.test(prev || '') && /\w/.test(next || '')) && !(space(prev) && space(next))) out += '\\_';
			else if (c === '~' && (next === '~' || prev === '~')) out += '\\~';
			else if (c === '[' && (next === '[' || /^[^\]]*\]\s*[([:]/.test(str.slice(i + 1)) || /^[^\]]*\]$/.test(str.slice(i + 1)))) out += '\\[';
			else if (c === '<' && next !== undefined && /[A-Za-z/!?]/.test(next)) out += '\\<';
			else if (c === '&' && /^&(#\d+|#x[\da-f]+|\w+);/i.test(str.slice(i))) out += '\\&';
			else out += c;
		}
		if (start)
			out = out
				.replace(/^(\s*)([-+*])(\s|$)/, '$1\\$2$3')
				.replace(/^(\s*)(>)/, '$1\\$2')
				.replace(/^(\s*)(#{1,6})(\s|$)/, '$1\\$2$3')
				.replace(/^(\s*\d+)([.)])(\s|$)/, '$1\\$2$3')
				.replace(/^(\s*)(:::)/, '$1\\$2')
				.replace(/^(\s*)([=-]+\s*)$/, '$1\\$2')
				.replace(/^(\s*)(\|)/, '$1\\$2');
		return out;
	}
}

function cellText(state, cell) {
	const s = new NoteState(state.nodes, state.marks, state.options);
	s.renderInline(cell, false);
	return s.out.replace(/\n/g, ' ').replace(/\|/g, '\\|').trim();
}

const nodes = {
	blockquote(state, node) {
		state.wrapBlock('> ', null, node, () => state.renderContent(node));
	},
	callout(state, node) {
		state.wrapBlock('> ', null, node, () => {
			state.write(`[!${node.attrs.kind || 'TIP'}]` + (node.attrs.title ? ' ' + node.attrs.title.replace(/\n/g, ' ') : ''));
			state.ensureNewLine();
			state.renderContent(node);
		});
	},
	details(state, node) {
		state.write('::: details' + (node.attrs.title ? ' ' + node.attrs.title.replace(/\n/g, ' ') : ''));
		state.ensureNewLine();
		state.renderContent(node);
		state.flushClose(1);
		state.write(':::');
		state.closeBlock(node);
	},
	code_block(state, node) {
		const ticks = node.textContent.match(/`{3,}/g);
		const fence = ticks ? ticks.sort().slice(-1)[0] + '`' : '```';
		const info = [node.attrs.language, node.attrs.title].filter(Boolean).join(' ');
		state.write(fence + info + '\n');
		// the text has no newline at its end (the reader takes it off), so one always goes before the fence
		state.text(node.textContent, false);
		state.write('\n');
		state.write(fence);
		state.closeBlock(node);
	},
	math_block(state, node) {
		state.write('$$\n');
		state.text(node.attrs.tex, false);
		state.write('\n');
		state.write('$$');
		state.closeBlock(node);
	},
	heading(state, node) {
		state.write(state.repeat('#', node.attrs.level) + ' ');
		state.renderInline(node, false);
		state.closeBlock(node);
	},
	horizontal_rule(state, node) {
		state.write('---');
		state.closeBlock(node);
	},
	bullet_list(state, node) {
		state.renderList(node, '  ', () => (node.attrs.bullet || '-') + ' ');
	},
	ordered_list(state, node) {
		const start = node.attrs.order || 1;
		const width = String(start + node.childCount - 1).length;
		const space = state.repeat(' ', width + 2);
		state.renderList(node, space, (i) => {
			const n = String(start + i);
			return state.repeat(' ', width - n.length) + n + '. ';
		});
	},
	list_item(state, node) {
		state.renderContent(node);
	},
	paragraph(state, node) {
		state.renderInline(node);
		state.closeBlock(node);
	},
	table(state, node) {
		const rows = [];
		node.forEach((row) => {
			const r = [];
			row.forEach((cell) => r.push({ text: cellText(state, cell), align: cell.attrs.align, head: cell.type.name === 'table_header' }));
			rows.push(r);
		});
		const width = Math.max(1, ...rows.map((r) => r.length));
		const line = (r) => '| ' + Array.from({ length: width }, (_, i) => (r[i] ? r[i].text : '')).join(' | ') + ' |';
		const rule = '| ' + Array.from({ length: width }, (_, i) => {
			const a = rows[0] && rows[0][i] ? rows[0][i].align : null;
			return a === 'center' ? ':---:' : a === 'right' ? '---:' : a === 'left' ? ':---' : '---';
		}).join(' | ') + ' |';
		const out = [line(rows[0] || []), rule, ...rows.slice(1).map(line)];
		out.forEach((l, i) => {
			if (i) state.ensureNewLine();
			state.write(l);
		});
		state.closeBlock(node);
	},
	caption(state, node, parent, index) {
		// right under its table, with no empty line between, the way the site reads it
		if (index > 0 && parent.child(index - 1).type.name === 'table' && state.closed) {
			state.closed = null;
			state.ensureNewLine();
		}
		state.write(': ');
		state.renderInline(node, false);
		state.closeBlock(node);
	},
	image(state, node) {
		state.write('![' + state.esc(node.attrs.alt || '') + '](' + node.attrs.src.replace(/[()]/g, '\\$&') + (node.attrs.title ? ' "' + node.attrs.title.replace(/"/g, '\\"') + '"' : '') + ')');
	},
	math_inline(state, node) {
		state.write('$' + node.attrs.tex + '$');
	},
	wiki(state, node) {
		state.write('[[' + node.attrs.target + ']]');
	},
	// the site turns a line break into a line break (remark-breaks), so a break is just a new line
	hard_break(state, node, parent, index) {
		for (let i = index + 1; i < parent.childCount; i++)
			if (parent.child(i).type !== node.type) {
				state.write('\n');
				state.lineStart = true;
				return;
			}
	},
	text(state, node) {
		state.text(node.text, !state.inAutolink);
	},
	table_row() {},
	table_cell() {},
	table_header() {},
};

const marks = {
	em: { open: '*', close: '*', mixable: true, expelEnclosingWhitespace: true },
	strong: { open: '**', close: '**', mixable: true, expelEnclosingWhitespace: true },
	strike: { open: '~~', close: '~~', mixable: true, expelEnclosingWhitespace: true },
	link: {
		open: '[',
		close: (state, mark) => '](' + String(mark.attrs.href).replace(/[()"]/g, '\\$&') + (mark.attrs.title ? ` "${mark.attrs.title.replace(/"/g, '\\"')}"` : '') + ')',
		mixable: true,
	},
	code: {
		open(state, mark, parent, index) {
			return backticks(parent.child(index), -1);
		},
		close(state, mark, parent, index) {
			return backticks(parent.child(index - 1), 1);
		},
		escape: false,
	},
};
function backticks(node, side) {
	const ticks = /`+/g;
	let m, len = 0;
	if (node.isText) while ((m = ticks.exec(node.text))) len = Math.max(len, m[0].length);
	let result = len > 0 && side > 0 ? ' `' : '`';
	for (let i = 0; i < len; i++) result += '`';
	if (len > 0 && side < 0) result += ' ';
	return result;
}

const serializer = new MarkdownSerializer(nodes, marks, { tightLists: true });

export function write(doc) {
	const state = new NoteState(serializer.nodes, serializer.marks, { tightLists: true, hardBreakNodeName: 'hard_break' });
	state.renderContent(doc);
	return state.out.replace(/\s+$/, '') + '\n';
}
