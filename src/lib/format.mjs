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

// Short text from Settings (the home intro, a project's facts): Markdown links, bold, italics and code,
// and also plain HTML links such as <a href="/about">more</a>. Any other HTML shows as typed.
const HTML_LINK = /&lt;a\s+href=(?:&quot;|')((?:https?:\/\/|\/|#|mailto:)(?:[^&'\s]|&amp;)*)(?:&quot;|')\s*&gt;(.+?)&lt;\/a&gt;/gi;
export function inline(md) {
	return esc(md)
		.replace(HTML_LINK, (_, u, t) => `<a href="${u}">${t}</a>`)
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

// a note in AI Projects is something built with AI: its page and every list mark it "AI generated",
// with a little robot (any note whose topic starts with AI Projects)
// the line under the mind of stars on the home page, until one is set in Settings (Look)
export const STARS_CAPTION = "A neural network drawn as a night sky. The stars are neurons in five layers, and the pulses are signals moving through it from left to right.";

export const isAiMade = (n) => (topicParts(n.data.topic)[0] || '').toLowerCase() === 'ai projects';
export const isAiTopic = (name) => String(name).trim().toLowerCase() === 'ai projects';
export const ROBOT =
	'<svg class="robot" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
	'<path d="M8 2.6v1.6"/><circle cx="8" cy="1.9" r="0.9" fill="currentColor" stroke="none"/>' +
	'<rect x="2.7" y="4.2" width="10.6" height="8.4" rx="2.2"/>' +
	'<circle cx="5.9" cy="8" r="1" fill="currentColor" stroke="none"/><circle cx="10.1" cy="8" r="1" fill="currentColor" stroke="none"/>' +
	'<path d="M6.3 10.6h3.4"/><path d="M1.2 7.3v2M14.8 7.3v2"/></svg>';
// what the robot means, in Hana's words
export const AI_NOTE = "This is an AI generated project. I don't use AI generation for anything else not labelled by a robot.";
// the robot after a title in a list, read out as "AI generated project"
export const AI_MARK = `<span class="ai-mark" title="${AI_NOTE}">${ROBOT}<span class="sr-only">AI generated project</span></span>`;
