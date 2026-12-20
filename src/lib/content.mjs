// Reads the notes and research files while the site is set up, to build the sidebar and the
// addresses that send old links to their new place. Used by astro.config.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DOCS = path.join(ROOT, 'src/content/docs');

export const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/site.json'), 'utf8'));

export function slugify(s) {
	return (
		String(s)
			.normalize('NFKD')
			.replace(/[\u0300-\u036f]/g, '')
			.toLowerCase()
			.replace(/[^\p{L}\p{N}]+/gu, '-')
			.replace(/^-+|-+$/g, '') || 'note'
	);
}

function readFolder(folder) {
	const dir = path.join(DOCS, folder);
	if (!fs.existsSync(dir)) return [];
	return fs
		.readdirSync(dir)
		.filter((f) => /\.mdx?$/.test(f))
		.map((f) => {
			const text = fs.readFileSync(path.join(dir, f), 'utf8');
			const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
			const data = (m && YAML.parse(m[1])) || {};
			return { id: f.replace(/\.mdx?$/, ''), data };
		});
}

const byName = (a, b) => a.localeCompare(b, 'en', { sensitivity: 'base', numeric: true });

// notes that are published: a draft is left out of the site
export const notes = readFolder('notes').filter((n) => !n.data.draft);
export const research = readFolder('research').filter((r) => !r.data.draft);

// a long title gets a shorter name in the sidebar: the part before the colon
const shortName = (title) => {
	const t = String(title || '');
	return t.length > 48 && t.includes(':') ? t.slice(0, t.indexOf(':')) : undefined;
};
const noteLink = (n) => {
	const label = n.data.sidebar?.label || shortName(n.data.title);
	return label ? { slug: 'notes/' + n.id, label } : { slug: 'notes/' + n.id };
};

// topics as folders: "Code puzzles/neetcode-250" is the folder neetcode-250 inside Code puzzles
function topicTree(list) {
	const root = { groups: new Map(), notes: [] };
	for (const n of list) {
		const parts = String(n.data.topic || 'Unsorted').split('/').map((p) => p.trim()).filter(Boolean);
		let at = root;
		for (const p of parts) {
			if (!at.groups.has(p)) at.groups.set(p, { groups: new Map(), notes: [] });
			at = at.groups.get(p);
		}
		at.notes.push(n);
	}
	const items = (node, depth) =>
		[...node.groups.keys()].sort(byName).map((label) => {
			const g = node.groups.get(label);
			return {
				label,
				collapsed: depth > 0,
				items: [
					...items(g, depth + 1),
					...g.notes.sort((a, b) => byName(String(a.data.title), String(b.data.title))).map(noteLink),
				],
			};
		});
	return items(root, 0);
}

// The sidebar has two columns (src/components/Sidebar.astro): the sections on the left, and on the right
// what is in the section you are in. Notes holds the topics, Research the projects.
export const sidebar = [
	{ label: 'Home', link: '/' },
	{ label: 'Notes', items: topicTree(notes) },
	{
		label: 'Research',
		items: research
			.sort((a, b) => (a.data.sidebar?.order ?? 99) - (b.data.sidebar?.order ?? 99) || byName(String(a.data.title), String(b.data.title)))
			.map((r) => ({ slug: 'research/' + r.id })),
	},
	{ label: 'About', slug: 'about' },
];

// links between notes, written [[Title]]: the title, or the file name, finds the note
export const noteIndex = Object.fromEntries(
	notes.flatMap((n) => [
		[String(n.data.title).toLowerCase(), n.id],
		[n.id, n.id],
	])
);

// the old site's addresses, so links already shared still arrive
const topicPaths = new Set();
for (const n of notes) {
	const parts = String(n.data.topic || '').split('/').map((p) => slugify(p.trim())).filter(Boolean);
	for (let i = 1; i <= parts.length; i++) topicPaths.add(parts.slice(0, i).join('/'));
}
export const redirects = {
	'/brain': '/',
	'/brain/notes': '/notes/',
	'/brain/about': '/about/',
	'/brain/topics': '/notes/',
	'/brain/search': '/',
	'/brain/graph': '/notes/',
	'/garden': '/notes/',
	'/blog': '/notes/',
	...Object.fromEntries(notes.map((n) => ['/brain/notes/' + n.id, '/notes/' + n.id + '/'])),
	...Object.fromEntries([...topicPaths].map((p) => ['/brain/topics/' + p, '/notes/'])),
};
