// What the notes write that plain Markdown does not know, turned into what Starlight shows:
//   > [!TIP] Title          a box (Starlight's aside), as in GitHub and Obsidian
//   [[A note]]  [[A note|words]]   a link to another note. A note not written yet shows with a dashed line.
//   ```python solution.py   a code block with its file name on top
//   : A caption             a line right under a table is its caption
//   # Heading               sits under the page title, so it becomes a ## heading
//   ::: details Title ... ::: a part that opens on a click
import { visit, SKIP } from 'unist-util-visit';

const KINDS = {
	note: 'note', info: 'note', abstract: 'note', summary: 'note', example: 'note', question: 'note', quote: 'note', important: 'note',
	tip: 'tip', hint: 'tip', success: 'tip', check: 'tip', done: 'tip',
	warning: 'caution', caution: 'caution', attention: 'caution',
	danger: 'danger', error: 'danger', bug: 'danger', failure: 'danger',
};
const EXT = { py: 'python', js: 'javascript', mjs: 'javascript', ts: 'typescript', sh: 'bash', yml: 'yaml', md: 'markdown', rs: 'rust', rb: 'ruby', kt: 'kotlin' };
const WIKI = /\[\[([^[\]\n|#]+)(#[^[\]\n|]*)?(?:\|([^[\]\n]+))?\]\]/g;

const slugify = (s) =>
	String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');

const OPEN = /^:::[ \t]*(?:details)?[ \t]*([^\n]*)(?:\n|$)/i;
const CLOSE = /(?:^|\n):::[ \t]*$/;
const lastText = (p) => p && p.type === 'paragraph' && p.children[p.children.length - 1];

// "::: details Title" up to a line ":::" becomes <details><summary>Title</summary>...</details>
function folds(parent) {
	const kids = parent.children || [];
	for (let i = 0; i < kids.length; i++) {
		const n = kids[i];
		const first = n.type === 'paragraph' && n.children[0];
		const m = first && first.type === 'text' && OPEN.exec(first.value);
		if (!m || /^:::[ \t]*$/.test(first.value)) {
			folds(n);
			continue;
		}
		let j = i;
		while (j < kids.length && !(lastText(kids[j]) && lastText(kids[j]).type === 'text' && CLOSE.test(j === i ? lastText(kids[j]).value.slice(m[0].length) : lastText(kids[j]).value))) j++;
		if (j === kids.length) continue;
		first.value = first.value.slice(m[0].length);
		const end = lastText(kids[j]);
		end.value = end.value.replace(CLOSE, '');
		const inside = kids.slice(i, j + 1).filter((k) => !(k.type === 'paragraph' && k.children.every((c) => c.type === 'text' && !c.value.trim())));
		folds({ children: inside });
		kids.splice(i, j - i + 1, {
			type: 'blockquote',
			data: { hName: 'details' },
			children: [{ type: 'paragraph', data: { hName: 'summary' }, children: [{ type: 'text', value: m[1].trim() || 'Details' }] }, ...inside],
		});
	}
}

export default function remarkNotes(options = {}) {
	const index = options.noteIndex || {};
	return (tree) => {
		folds(tree);

		visit(tree, 'heading', (n) => {
			if (n.depth === 1) n.depth = 2;
		});

		visit(tree, 'code', (n) => {
			const meta = (n.meta || '').trim();
			if (/^[\w.\-/]+\.[A-Za-z0-9]+$/.test(meta)) n.meta = `title="${meta}"`;
			// ```solution.py with no language: the file name gives it
			else if (!meta && /^[\w\-/]+\.([A-Za-z0-9]+)$/.test(n.lang || '')) {
				const ext = n.lang.split('.').pop().toLowerCase();
				n.meta = `title="${n.lang}"`;
				n.lang = EXT[ext] || ext;
			}
		});

		visit(tree, 'table', (n, i, parent) => {
			if (!parent || n.children.length < 3) return;
			const row = n.children[n.children.length - 1];
			const [first, ...rest] = row.children;
			const lead = first && first.children[0];
			if (!lead || lead.type !== 'text' || !/^:\s/.test(lead.value) || rest.some((c) => c.children.length)) return;
			n.children.pop();
			lead.value = lead.value.replace(/^:\s+/, '');
			parent.children.splice(i + 1, 0, {
				type: 'paragraph',
				data: { hProperties: { className: ['table-caption'] } },
				children: first.children,
			});
		});

		visit(tree, 'blockquote', (n, i, parent) => {
			const p = n.children[0];
			const t = p && p.type === 'paragraph' && p.children[0];
			const m = t && t.type === 'text' && /^\[!(\w+)\][+-]?[ \t]*([^\n]*)\n?/.exec(t.value);
			if (!m || !parent) return;
			t.value = t.value.slice(m[0].length);
			if (!t.value) p.children.shift();
			const children = p.children.length ? n.children : n.children.slice(1);
			if (m[2].trim()) children.unshift({ type: 'paragraph', data: { directiveLabel: true }, children: [{ type: 'text', value: m[2].trim() }] });
			parent.children[i] = { type: 'containerDirective', name: KINDS[m[1].toLowerCase()] || 'note', attributes: {}, children };
			return SKIP;
		});

		visit(tree, 'text', (n, i, parent) => {
			if (!parent || !n.value.includes('[[')) return;
			const out = [];
			let last = 0;
			for (const m of n.value.matchAll(WIKI)) {
				if (m.index > last) out.push({ type: 'text', value: n.value.slice(last, m.index) });
				const target = m[1].trim(), words = (m[3] || target).trim();
				const id = index[target.toLowerCase()] || index[slugify(target)];
				if (id) out.push({ type: 'link', url: '/notes/' + id + '/' + (m[2] ? '#' + slugify(m[2].slice(1)) : ''), children: [{ type: 'text', value: words }] });
				else out.push({ type: 'emphasis', data: { hName: 'span', hProperties: { className: ['missing-link'], title: 'Not written yet' } }, children: [{ type: 'text', value: words }] });
				last = m.index + m[0].length;
			}
			if (!out.length) return;
			if (last < n.value.length) out.push({ type: 'text', value: n.value.slice(last) });
			parent.children.splice(i, 1, ...out);
			return [SKIP, i + out.length];
		});
	};
}
