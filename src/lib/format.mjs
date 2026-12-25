// Small helpers shared by the pages and the sidebar.

export const slugify = (s) =>
	String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'note';

// how far along a note is, and what each stage means (the colours are .tag in src/styles/theme.css)
export const STAGES = ['settled', 'growing', 'seed'];
export const STAGE_NAME = { settled: 'Settled', growing: 'Growing', seed: 'Seed' };
export const STAGE_TEXT = { settled: 'solid reference', growing: 'still changing', seed: 'early sketch' };

export const isoDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
const SHORT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
export const shortDate = (d) => (d ? SHORT.format(new Date(d)) : '');
const LONG = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
export const longDate = (d) => (d ? LONG.format(new Date(d)) : '');

export const topicParts = (t) => String(t || '').split('/').map((p) => p.trim()).filter(Boolean);
export const topicName = (t) => topicParts(t).join(' / ');
// a note on someone else's paper, read or replicated: its topic has a "Papers" part, such as AI Safety/Papers.
// These have their own section, "Notes on papers", on the home page and the Notes page (#papers).
export const isPaper = (n) => topicParts(n.data.topic).some((p) => p.toLowerCase() === 'papers');
// the place of a topic on the Notes page: "Code puzzles/neetcode-250" is #code-puzzles-neetcode-250
export const topicAnchor = (parts) => parts.map(slugify).join('-');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// one line of Markdown: [links](https://...), **bold**, *italic* and `code`. Enough for short texts from site.json.
export function inline(md) {
	return esc(md)
		.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => `<a href="${u}">${t}</a>`)
		.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
		.replace(/\*([^*]+)\*/g, '<em>$1</em>')
		.replace(/`([^`]+)`/g, '<code>$1</code>');
}

export const byNewest = (a, b) => new Date(b.data.date || 0) - new Date(a.data.date || 0) || String(a.data.title).localeCompare(String(b.data.title));
export const byOrder = (a, b) => (a.data.sidebar?.order ?? 99) - (b.data.sidebar?.order ?? 99) || String(a.data.title).localeCompare(String(b.data.title));
const byName = (a, b) => a.localeCompare(b, 'en', { sensitivity: 'base', numeric: true });

// the notes as folders: { dirs: [{ name, slug, parts, dirs, notes, count }], notes: [entries] }
export function noteTree(notes) {
	const root = { name: '', slug: '', parts: [], dirs: new Map(), notes: [] };
	for (const n of notes) {
		let at = root;
		const parts = topicParts(n.data.topic);
		parts.forEach((p, i) => {
			if (!at.dirs.has(p)) at.dirs.set(p, { name: p, slug: slugify(p), parts: parts.slice(0, i + 1), dirs: new Map(), notes: [] });
			at = at.dirs.get(p);
		});
		at.notes.push(n);
	}
	const finish = (d) => {
		const dirs = [...d.dirs.values()].sort((a, b) => byName(a.name, b.name)).map(finish);
		const notes = [...d.notes].sort((a, b) => byName(String(a.data.title), String(b.data.title)));
		return { ...d, dirs, notes, count: notes.length + dirs.reduce((s, x) => s + x.count, 0) };
	};
	return finish(root);
}

// the fact that says where a research project stands, if it has one
export const researchStatus = (r) => (r.data.facts || []).find((f) => /^status$/i.test(f.label))?.value || '';
