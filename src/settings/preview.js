// The preview beside the editor: the note as it will look on the site, drawn from the same reading of
// Markdown the editor uses (rich-markdown.js), in the site's colour scheme. It loads with the editor.

import { DOMSerializer } from 'prosemirror-model';
import { schema, parse } from './rich-markdown.js';

let katex = null;
const katexReady = import('katex').then((m) => (katex = m.default));

const BOX_NAME = { NOTE: 'Note', TIP: 'Tip', IMPORTANT: 'Important', WARNING: 'Warning', CAUTION: 'Caution' };
const base = DOMSerializer.fromSchema(schema);
const serializer = new DOMSerializer(
	{
		...base.nodes,
		code_block: (n) => ['div', { class: 'pv-code' }, ...(n.attrs.title ? [['div', { class: 'pv-code-title' }, n.attrs.title]] : []), ['pre', ['code', 0]]],
		callout: (n) => ['aside', { class: 'pv-box', 'data-kind': n.attrs.kind }, ['p', { class: 'pv-box-title' }, n.attrs.title || BOX_NAME[n.attrs.kind] || 'Note'], ['div', 0]],
		details: (n) => ['details', ['summary', n.attrs.title || 'Details'], ['div', 0]],
		wiki: (n) => ['a', { href: '#', class: 'pv-wiki' }, n.attrs.target],
		// on the site a top-level heading in a note becomes a section heading, as # turns into ##
		heading: (n) => ['h' + Math.min(6, Math.max(2, n.attrs.level + (n.attrs.level === 1 ? 1 : 0))), 0],
	},
	base.marks
);

function drawMath(root) {
	root.querySelectorAll('[data-tex]').forEach((el) => {
		const tex = el.getAttribute('data-tex');
		if (!katex) return katexReady.then(() => drawMath(root));
		try {
			katex.render(tex, el, { throwOnError: false, displayMode: el.classList.contains('math-block') });
		} catch {
			el.textContent = tex;
		}
	});
}

// the body of a note, from its Markdown, into target
export function drawBody(target, markdown) {
	let doc;
	try {
		doc = parse(markdown || '');
	} catch {
		target.textContent = markdown || '';
		return;
	}
	target.replaceChildren(serializer.serializeFragment(doc.content));
	target.querySelectorAll('a[href]').forEach((a) => a.setAttribute('target', '_blank'));
	drawMath(target);
}
