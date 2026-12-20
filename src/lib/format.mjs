// Small helpers shared by the pages.

export const slugify = (s) =>
	String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'note';

export const STAGES = {
	seed: { text: 'First thought', variant: 'caution' },
	growing: { text: 'Growing', variant: 'default' },
	settled: { text: 'Settled', variant: 'success' },
};

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
export const niceDate = (d) => (d ? DAY.format(new Date(d)) : '');
export const isoDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

export const topicName = (t) => String(t || '').split('/').map((p) => p.trim()).filter(Boolean).join(' / ');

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
