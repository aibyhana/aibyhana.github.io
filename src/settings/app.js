// Settings: where Hana writes and edits the site. It lives at /settings/ and is meant for her alone.
//
// It reads and writes the site's files on GitHub:
//   src/content/docs/notes/*.md      the notes
//   src/content/docs/research/*.md   the research projects
//   src/content/docs/about.md        the About page
//   src/content/docs/<name>.md       other pages, such as the fellowship page (fellowships.md), under Pages
//   src/data/site.json               the home page's words, the crawler switches, and the look:
//                                    whether the mind of stars shows, and the colour scheme
//   public/images/                   pictures pasted into a note
// Every save is one commit, made with a GitHub token that stays in this browser.
import YAML from 'yaml';
import { github, why } from './github.js';
import { SCHEMES, schemeById } from '../lib/schemes.mjs';
import { STARS_CAPTION } from '../lib/format.mjs';

const DIR = { notes: 'src/content/docs/notes/', research: 'src/content/docs/research/', pages: 'src/content/docs/' };
const ABOUT = 'src/content/docs/about.md';
const SITE = 'src/data/site.json';
const IMAGES = 'public/images/';
const KEY = 'desk'; // the sign-in. The same key as the old Settings, so a sign-in carries over.
const UNSAVED = 'settings-unsaved';
const CACHE = 'settings-files'; // this browser's copy of the notes, so Settings opens at once next time
const STAGES = [['seed', 'Seed'], ['growing', 'Growing'], ['settled', 'Settled']];
const FOLDERS = 'settings-closed-folders'; // the topic folders closed in the list
const PREVIEW = 'settings-preview'; // whether the preview shows, and in light or dark
const OFF = 'spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off"';

/* ---------- small helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
// a form's field by name (form.title would be the form's own title attribute)
const F = (form, name) => form.elements.namedItem(name);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const slugify = (s) =>
	String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'note';
const pad = (n) => String(n).padStart(2, '0');
const today = () => {
	const d = new Date();
	return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
};
const isoOf = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v || '').slice(0, 10));
const niceDate = (iso) => (iso ? new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const topicName = (t) => String(t || '').split('/').map((p) => p.trim()).filter(Boolean).join(' / ');

function splitDoc(text) {
	const m = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*\r?\n?/.exec(text);
	if (!m) return { fm: {}, body: text };
	let fm = {};
	try {
		fm = YAML.parse(m[1]) || {};
	} catch {
		fm = {};
	}
	return { fm, body: text.slice(m[0].length).replace(/^\s*\n/, '') };
}
function joinDoc(fm, body) {
	const clean = Object.fromEntries(Object.entries(fm).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== false));
	return '---\n' + YAML.stringify(clean, { lineWidth: 0 }) + '---\n\n' + String(body).trim() + '\n';
}
// "Label: value" lines, for links and facts
const linesOf = (text, a, b) =>
	String(text)
		.split('\n')
		.map((l) => l.trim())
		.filter(Boolean)
		.map((l) => {
			const i = l.indexOf(': ');
			return i > 0 ? { [a]: l.slice(0, i).trim(), [b]: l.slice(i + 2).trim() } : { [a]: l, [b]: '' };
		});
const linesFrom = (list, a, b) => (list || []).map((x) => x[a] + ': ' + x[b]).join('\n');

async function pool(list, n, fn) {
	const out = new Array(list.length);
	let next = 0;
	await Promise.all(
		Array.from({ length: Math.min(n, list.length) }, async () => {
			while (next < list.length) {
				const i = next++;
				out[i] = await fn(list[i]);
			}
		})
	);
	return out;
}

/* ---------- what stays in this browser ---------- */
const loadSession = () => {
	try {
		return JSON.parse(localStorage.getItem(KEY) || 'null');
	} catch {
		return null;
	}
};
const keepSession = (s) => {
	try {
		if (s) localStorage.setItem(KEY, JSON.stringify(s));
		else localStorage.removeItem(KEY);
	} catch {
		/* storage is optional */
	}
};
// text written but not saved yet, kept per note so nothing is lost when the page closes
const unsaved = {
	all() {
		try {
			return JSON.parse(localStorage.getItem(UNSAVED) || '{}') || {};
		} catch {
			return {};
		}
	},
	get(k) {
		return this.all()[k];
	},
	set(k, v) {
		const a = this.all();
		a[k] = { ...v, at: Date.now() };
		try {
			localStorage.setItem(UNSAVED, JSON.stringify(a));
		} catch {
			/* storage is optional */
		}
	},
	drop(k) {
		const a = this.all();
		delete a[k];
		try {
			localStorage.setItem(UNSAVED, JSON.stringify(a));
		} catch {
			/* storage is optional */
		}
	},
};

/* ---------- the page ---------- */
export function start(root) {
	const session = loadSession();
	if (!session || !session.token) signIn(root);
	else open(root, session);
}

const STEPS = `<ol>
<li>Open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">GitHub's new token page</a>.</li>
<li>Give the token a name and an expiry date.</li>
<li>Under Repository access, pick Only select repositories, then this site's repo.</li>
<li>Under Permissions, set Contents to Read and write.</li>
<li>Create the token, copy it, and paste it here.</li>
</ol>`;

// the site's name in Hana's handwriting, as on the site; the plain name if the drawing is missing
function brandArt(root) {
	const t = document.getElementById('title-art');
	return t ? `<span class="art" aria-hidden="true">${t.innerHTML}</span>` : esc(root.dataset.title);
}

function signIn(root) {
	const repo = root.dataset.repo || '';
	root.innerHTML = `<div class="sign">
		<p class="brand"><a href="/" aria-label="${esc(root.dataset.title)}">${brandArt(root)}</a></p>
		<h1>Settings</h1>
		<p>This page is private. Sign in with a GitHub token that can change the site's repo. If you do not have one yet:</p>
		${STEPS}
		<form class="fields" id="sign">
			<label>Repo<input name="repo" value="${esc(repo)}" ${OFF}></label>
			<label>Token<input name="token" type="password" ${OFF}></label>
			<div class="row"><button class="btn primary" type="submit">Sign in</button><p class="msg" role="status"></p></div>
		</form>
		<p class="aside">The token stays in this browser. It is sent to GitHub and nowhere else. Signing out forgets it.</p>
	</div>`;
	const form = $('#sign', root), msg = $('.msg', form);
	form.addEventListener('submit', async (e) => {
		e.preventDefault();
		const repo = F(form, 'repo').value.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\/+$/, '');
		const token = F(form, 'token').value.trim();
		if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return (msg.textContent = 'The repo looks like owner/name.');
		if (!token) return (msg.textContent = 'Paste the token first.');
		msg.textContent = 'Checking with GitHub.';
		const s = { repo, token, branch: 'main' };
		try {
			s.branch = await github(s).check();
		} catch (err) {
			msg.textContent =
				err.status === 404 ? "GitHub does not show that repo to this token. Check the repo name and the token's Repository access."
				: err.status === 401 ? 'GitHub did not accept the token. Check that you copied all of it and that it has not expired.'
				: why(err);
			return;
		}
		keepSession(s);
		open(root, s);
	});
}

// the editor is most of Settings' code, so it loads on its own: right after the list shows, before it is needed
let editorCode = null;
const loadEditor = () => (editorCode ||= import('./rich-editor.js'));
let previewCode = null;
const loadPreview = () => (previewCode ||= import('./preview.js'));

// the files Settings edits, and this browser's copy of them: { repo, branch, files: [{ path, sha }], texts: { sha: text } }
// a page of its own, such as the fellowship page: a file right in src/content/docs, but not About or the 404 page
const isPage = (p) => /^src\/content\/docs\/[^/]+\.mdx?$/.test(p) && p !== ABOUT && !/\/404\.mdx?$/.test(p);
// addresses a new page cannot take, because the site uses them
const RESERVED = new Set(['about', '404', 'notes', 'research', 'settings', 'files', 'images', 'pagefind', 'index', 'build.json']);
const wanted = (f) => ((f.path.startsWith(DIR.notes) || f.path.startsWith(DIR.research)) && /\.mdx?$/.test(f.path)) || isPage(f.path) || f.path === ABOUT || f.path === SITE;
function readCache(session) {
	try {
		const c = JSON.parse(localStorage.getItem(CACHE));
		return c && c.repo === session.repo && c.branch === (session.branch || 'main') ? c : null;
	} catch {
		return null;
	}
}
function writeCache(session, files, texts) {
	try {
		localStorage.setItem(CACHE, JSON.stringify({ repo: session.repo, branch: session.branch || 'main', files, texts }));
	} catch {
		// full or turned off: Settings still works, it just reads from GitHub each time
	}
}
// after a save, this browser's copy learns the new texts, under the mark GitHub gives them (a SHA-1 of
// "blob <bytes>\0<text>"), so the next opening needs nothing from GitHub
async function blobSha(text) {
	const bytes = new TextEncoder().encode(text);
	const head = new TextEncoder().encode('blob ' + bytes.length + '\0');
	const all = new Uint8Array(head.length + bytes.length);
	all.set(head);
	all.set(bytes, head.length);
	const hash = await crypto.subtle.digest('SHA-1', all);
	return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function rememberSaved(session, changes) {
	const c = readCache(session);
	if (!c) return;
	try {
		for (const ch of changes) {
			if (!wanted(ch)) continue;
			c.files = c.files.filter((f) => f.path !== ch.path);
			if (ch.remove) continue;
			const sha = await blobSha(ch.content);
			c.files.push({ path: ch.path, sha });
			c.texts[sha] = ch.content;
		}
		const used = new Set(c.files.map((f) => f.sha));
		for (const k of Object.keys(c.texts)) if (!used.has(k)) delete c.texts[k];
		writeCache(session, c.files, c.texts);
	} catch {
		// no SHA-1 here: the next opening reads the changed files from GitHub instead
	}
}
const sameFiles = (a, b) => {
	if (a.length !== b.length) return false;
	const marks = new Map(b.map((f) => [f.path, f.sha]));
	return a.every((f) => marks.get(f.path) === f.sha);
};

async function open(root, session) {
	const store = github(session);
	const S = { store, notes: [], research: [], pages: [], site: {}, about: { fm: {}, body: '' }, view: 'notes', item: null, dirty: false, query: '' };
	root.innerHTML = `<header class="bar">
		<a class="brand" href="/" aria-label="${esc(root.dataset.title)}">${brandArt(root)}</a><span class="here">Settings</span>
		<span class="grow"></span>
		<span class="status" id="status" role="status"></span>
		<button class="btn ghost" type="button" id="pv" aria-pressed="false">Preview</button>
		<a class="btn ghost site-link" href="/">View site</a>
		<button class="btn primary" type="button" id="publish" disabled>Publish</button>
		<button class="btn ghost" type="button" id="out">Sign out</button>
	</header>
	<div class="shell" data-view="notes">
		<nav class="side" aria-label="What to edit">
			<div class="views">
				<button type="button" data-view="notes">Notes <span class="count"></span></button>
				<button type="button" data-view="research">Research <span class="count rc"></span></button>
				<button type="button" data-view="pages">Pages <span class="count pc"></span></button>
				<button type="button" data-view="home">Home and About</button>
				<button type="button" data-view="look">Look</button>
			</div>
			<section class="list" aria-label="List"><p class="empty">Loading your notes from GitHub.</p></section>
		</nav>
		<main class="editor" tabindex="-1"></main>
		<aside class="preview" aria-label="Preview" hidden>
			<div class="pv-top"><span>Preview, as it will look on your site</span><span class="grow"></span>
				<button type="button" class="btn ghost" data-pv="light">Light</button><button type="button" class="btn ghost" data-pv="dark">Dark</button></div>
			<div class="pv-page"></div>
		</aside>
	</div>`;
	const shell = $('.shell', root), list = $('.list', root), editor = $('.editor', root);
	const statusEl = $('#status', root), publishBtn = $('#publish', root), pvBtn = $('#pv', root), pvPane = $('.preview', root), pvPage = $('.pv-page', root);
	const say = (text) => (statusEl.textContent = text);
	publishBtn.addEventListener('click', () => {
		const form = $('form', editor);
		if (form) form.requestSubmit();
	});
	// Ctrl+S or Cmd+S publishes, wherever the cursor is
	document.addEventListener('keydown', (e) => {
		if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
			e.preventDefault();
			if (!publishBtn.disabled) publishBtn.click();
		}
	});

	$('#out', root).addEventListener('click', (e) => {
		const b = e.currentTarget;
		if (!b.dataset.armed) {
			b.dataset.armed = '1';
			b.textContent = 'Sign out and forget the token?';
			setTimeout(() => {
				delete b.dataset.armed;
				b.textContent = 'Sign out';
			}, 4000);
			return;
		}
		keepSession(null);
		try {
			localStorage.removeItem(CACHE);
		} catch {}
		signIn(root);
	});

	/* ---------- the list on the left ---------- */
	const keyOf = (item) => item.path || 'new:' + item.kind;
	const sorted = (kind) =>
		kind === 'notes'
			? [...S.notes].sort((a, b) => isoOf(b.fm.date).localeCompare(isoOf(a.fm.date)) || String(a.fm.title).localeCompare(String(b.fm.title)))
			: kind === 'pages'
				? [...S.pages].sort((a, b) => String(a.fm.title).localeCompare(String(b.fm.title)))
				: [...S.research].sort((a, b) => (a.fm.sidebar?.order ?? 99) - (b.fm.sidebar?.order ?? 99));

	function drawList() {
		$$('.views button', root).forEach((b) => b.setAttribute('aria-current', String(b.dataset.view === S.view)));
		$('.views .count', root).textContent = S.notes.length;
		$('.views .rc', root).textContent = S.research.length;
		$('.views .pc', root).textContent = S.pages.length;
		shell.dataset.view = S.view;
		if (S.view === 'home' || S.view === 'look') {
			list.innerHTML = '';
			return;
		}
		const isNotes = S.view === 'notes';
		list.innerHTML = `<div class="list-top">
			${isNotes ? `<input type="search" class="find" placeholder="Search notes" value="${esc(S.query)}" ${OFF}>` : '<span class="grow"></span>'}
			<button class="btn primary" type="button" id="new">${isNotes ? 'New note' : S.view === 'pages' ? 'New page' : 'New project'}</button>
		</div><ul class="items"></ul>`;
		$('#new', list).addEventListener('click', () => openItem({ kind: S.view, path: null, id: null, fm: {}, body: '' }));
		const find = $('.find', list);
		if (find)
			find.addEventListener('input', () => {
				S.query = find.value;
				drawItems();
			});
		drawItems();
	}
	// which topic folders are closed, kept in this browser
	const closed = new Set((() => {
		try {
			return JSON.parse(localStorage.getItem(FOLDERS)) || [];
		} catch {
			return [];
		}
	})());
	const keepClosed = () => {
		try {
			localStorage.setItem(FOLDERS, JSON.stringify([...closed]));
		} catch {}
	};
	const partsOf = (topic) => String(topic || '').split('/').map((p) => p.trim()).filter(Boolean);
	// one row for a note or project in the list
	function itemRow(it, waiting, depth) {
		const marks = (it.fm.draft ? '<span class="tag">Draft</span>' : '') + (waiting[it.path] ? '<span class="tag warn">Not published</span>' : '');
		const meta =
			it.kind === 'research' && it.fm.where
				? `<span class="m"><span>${esc(it.fm.where)}</span>${marks}</span>`
				: it.kind === 'pages'
					? `<span class="m"><span>/${esc(it.id)}/</span>${marks}</span>`
					: marks
						? `<span class="m">${marks}</span>`
						: '';
		return `<li><button type="button" class="item" style="--d:${depth}" data-path="${esc(it.path)}" aria-current="${S.item && S.item.path === it.path}">
			<span class="t">${esc(it.fm.title || 'Untitled')}</span>${meta}</button></li>`;
	}
	function drawItems() {
		const ul = $('.items', list);
		if (!ul) return;
		const q = S.query.trim().toLowerCase();
		const waiting = unsaved.all();
		const items = sorted(S.view).filter((it) => !q || (String(it.fm.title) + ' ' + String(it.fm.topic || '')).toLowerCase().includes(q));
		if (!items.length) ul.innerHTML = `<li class="empty">${q ? 'No note has that in its title or topic.' : 'Nothing here yet.'}</li>`;
		else if (S.view !== 'notes') ul.innerHTML = items.map((it) => itemRow(it, waiting, 0)).join('');
		else {
			// the notes as folders, by topic, like the Notes page on the site; while searching, every folder is open
			const root = { dirs: new Map(), notes: [] };
			for (const it of items) {
				let at = root;
				const parts = partsOf(it.fm.topic);
				parts.forEach((p, i) => {
					if (!at.dirs.has(p)) at.dirs.set(p, { name: p, key: parts.slice(0, i + 1).join('/'), dirs: new Map(), notes: [] });
					at = at.dirs.get(p);
				});
				at.notes.push(it);
			}
			const byName = (a, b) => a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true });
			const count = (d) => d.notes.length + [...d.dirs.values()].reduce((n, x) => n + count(x), 0);
			const draw = (d, depth) =>
				[...d.dirs.values()]
					.sort((a, b) => byName(a.name, b.name))
					.map((x) => {
						const open = q || !closed.has(x.key);
						return `<li class="folder-li"><button type="button" class="folder" style="--d:${depth}" data-key="${esc(x.key)}" aria-expanded="${!!open}">
							<span class="chev" aria-hidden="true">${open ? '▾' : '▸'}</span><span class="fname">${esc(x.name)}</span><span class="n">${count(x)}</span></button>
							${open ? `<ul>${draw(x, depth + 1)}</ul>` : ''}</li>`;
					})
					.join('') +
				[...d.notes]
					.sort((a, b) => byName(String(a.fm.title), String(b.fm.title)))
					.map((it) => itemRow(it, waiting, depth))
					.join('');
			ul.innerHTML = draw(root, 0);
			$$('.folder', ul).forEach((b) =>
				b.addEventListener('click', () => {
					if (q) return;
					closed.has(b.dataset.key) ? closed.delete(b.dataset.key) : closed.add(b.dataset.key);
					keepClosed();
					drawItems();
					$(`.folder[data-key="${CSS.escape(b.dataset.key)}"]`, ul)?.focus();
				})
			);
		}
		$$('.item', ul).forEach((b) => b.addEventListener('click', () => openItem(S[S.view].find((it) => it.path === b.dataset.path))));
	}

	/* ---------- the preview beside the editor ---------- */
	// on a wide screen the preview starts on; on a phone it takes the editor's place, so it starts off
	const wide = () => matchMedia('(min-width: 60.01rem)').matches;
	let pvPrefs = (() => {
		try {
			return { show: wide(), dark: document.documentElement.dataset.theme !== 'light', ...JSON.parse(localStorage.getItem(PREVIEW)) };
		} catch {
			return { show: wide(), dark: document.documentElement.dataset.theme !== 'light' };
		}
	})();
	const keepPv = () => {
		try {
			localStorage.setItem(PREVIEW, JSON.stringify(pvPrefs));
		} catch {}
	};
	const previewable = () => !!(S.item && ['notes', 'research', 'pages'].includes(S.item.kind) && $('form', editor));
	function placePreview() {
		const on = pvPrefs.show && previewable();
		shell.classList.toggle('pv-on', on);
		pvPane.hidden = !on;
		pvBtn.hidden = !previewable();
		pvBtn.setAttribute('aria-pressed', String(on));
		$$('[data-pv]', pvPane).forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.pv === 'dark') === pvPrefs.dark)));
		if (on) drawPreview();
	}
	pvBtn.addEventListener('click', () => {
		pvPrefs.show = !pvPrefs.show;
		keepPv();
		placePreview();
	});
	$$('[data-pv]', pvPane).forEach((b) =>
		b.addEventListener('click', () => {
			pvPrefs.dark = b.dataset.pv === 'dark';
			keepPv();
			placePreview();
		})
	);
	let pvTimer = 0;
	const schedulePreview = () => {
		clearTimeout(pvTimer);
		pvTimer = setTimeout(drawPreview, 200);
	};
	async function drawPreview() {
		const form = $('form', editor);
		if (!form || pvPane.hidden) return;
		const v = valuesOf(form), item = S.item;
		const c = schemeById(S.site.scheme)[pvPrefs.dark ? 'dark' : 'light'];
		pvPage.classList.toggle('pv-dark', pvPrefs.dark);
		Object.entries({ bg: c.bg, text: c.text, head: c.head, muted: c.muted, link: c.link, band: c.surface, code: c.codeBg, line: c.border }).forEach(([k, val]) => pvPage.style.setProperty('--pv-' + k, val));
		const isNote = item.kind === 'notes', isPage = item.kind === 'pages';
		const trail = isNote ? ['Notes', ...partsOf(v.topic)] : isPage ? [] : ['Research'];
		const stage = (STAGES.find(([id]) => id === v.status) || [])[1];
		const facts = isNote ? [] : linesOf(v.facts || '', 'label', 'value');
		pvPage.innerHTML = `<div class="pv-band"><span class="pv-name">${brandArt(root)}</span><span class="pv-nav"><span>Home</span><span${item.kind === 'research' ? ' class="on"' : ''}>Research</span><span${isNote ? ' class="on"' : ''}>Notes</span><span>About</span><span>Search</span></span></div>
			${trail.length ? `<p class="pv-trail">${trail.map(esc).join(' › ')}</p>` : ''}
			<h1 class="pv-title">${esc(v.title || 'Untitled')}</h1>
			${isNote ? `<p class="pv-meta">${[stage, v.date ? niceDate(v.date) : ''].filter(Boolean).map(esc).join(' · ')}${v.draft ? ' · kept off the site' : ''}</p>${(partsOf(v.topic)[0] || '').toLowerCase() === 'ai projects' ? `<p class="pv-meta">This is an AI generated project. I don't use AI generation for anything else not labelled by a robot.</p>` : ''}` : isPage ? '' : `<p class="pv-meta">${esc(v.where || '')}</p>`}
			${facts.length ? `<dl class="pv-facts">${facts.map((f) => `<dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd>`).join('')}</dl>` : ''}
			<div class="pv-body"></div>`;
		const { drawBody } = await loadPreview();
		const target = $('.pv-body', pvPage);
		if (target) drawBody(target, v.body);
	}

	/* ---------- the editor ---------- */
	const field = (label, html, cls = '') => `<label class="${cls}"><span>${label}</span>${html}</label>`;
	function topicsList() {
		const all = new Set();
		S.notes.forEach((n) => {
			const parts = String(n.fm.topic || '').split('/').map((p) => p.trim()).filter(Boolean);
			for (let i = 1; i <= parts.length; i++) all.add(parts.slice(0, i).join('/'));
		});
		return [...all].sort((a, b) => a.localeCompare(b));
	}

	function openItem(item) {
		S.item = item;
		S.dirty = false;
		shell.classList.add('editing');
		const fm = item.fm, isNew = !item.path;
		const kept = unsaved.get(keyOf(item));
		const site = item.kind === 'notes' ? '/notes/' + item.id + '/' : item.kind === 'pages' ? '/' + item.id + '/' : '/research/' + item.id + '/';
		const top = `<button type="button" class="btn ghost back">Back to the list</button>
		<div class="kept" hidden><span>Your unpublished changes from earlier are back.</span><button type="button" class="btn ghost" id="drop">Discard them</button></div>`;
		const end = (what) =>
			isNew ? '' : `<div class="doc-end">${!fm.draft ? `<a class="btn ghost" href="${site}" target="_blank" rel="noopener">Open on the site</a>` : ''}<span class="grow"></span><button type="button" class="btn danger" id="del">Delete ${what}</button></div>`;
		let html;
		if (item.kind === 'notes')
			html = `${top}
			<div class="meta">
				<label class="m-topic"><span>Topic</span><input name="topic" list="topics" placeholder="Topic/Subtopic" value="${esc(fm.topic)}" ${OFF}></label>
				<span class="stages" role="radiogroup" aria-label="Stage">${STAGES.map(([v, t]) => `<label class="stage"><input type="radio" name="status" value="${v}" ${(fm.status || 'seed') === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</span>
				<label class="m-date"><span>Date</span><input name="date" type="date" value="${esc(isoOf(fm.date) || today())}"></label>
				<label class="check"><input type="checkbox" name="draft" ${fm.draft ? 'checked' : ''}><span>Keep off the site</span></label>
			</div>
			<input class="title" name="title" placeholder="Title" value="${esc(fm.title)}" aria-label="Title" ${OFF}>
			<datalist id="topics">${topicsList().map((t) => `<option value="${esc(t)}">`).join('')}</datalist>
			<textarea name="body" class="body" placeholder="Write the note. Type / for headings, code blocks, tables, boxes and more." aria-label="Text">${esc(item.body)}</textarea>
			<p class="hint">Your writing is kept on this computer as you type. Publish puts it on the site. Type <kbd>/</kbd> for a menu, <kbd>[[</kbd> for a note link, <kbd>$</kbd>…<kbd>$</kbd> for a formula. Focus mode: <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>F</kbd>.</p>
			${end('note')}`;
		else if (item.kind === 'pages')
			html = `${top}
			<div class="meta">
				<label class="m-topic m-stamp"><span>Stamp in the corner</span><input name="stamp" placeholder="AI Safety 2027" value="${esc(fm.stamp)}" ${OFF}></label>
				<label class="check"><input type="checkbox" name="draft" ${fm.draft ? 'checked' : ''}><span>Keep off the site</span></label>
			</div>
			<input class="title" name="title" placeholder="Title" value="${esc(fm.title)}" aria-label="Title" ${OFF}>
			<textarea name="body" class="body" placeholder="Write the page." aria-label="Text">${esc(item.body)}</textarea>
			<p class="hint">A link alone on its line becomes a card that opens to the thing itself: a PDF, a Google Drive file such as your CV, Canva slides, one of your notes, or another page of your site such as /life-dashboard/. Words in brackets at the end of the link's words go on the line under its title, and words in brackets after the link, such as (without AI), go on a line of their own. A section of ### headings, each with a list under it, becomes a star chart. Words in brackets at the end of a list line, such as (accepted, live cohort), become tags. The date the page last changed shows at the top by itself. Leave the stamp empty for no stamp.</p>
			${end('page')}`;
		else
			html = `${top}
			<input class="title" name="title" placeholder="Title of the project" value="${esc(fm.title)}" aria-label="Title" ${OFF}>
			<div class="fields">
				${field('Short name in the list', `<input name="label" value="${esc(fm.sidebar?.label)}" placeholder="FlipRate" ${OFF}>`)}
				${field('One line on what it is', `<input name="description" value="${esc(fm.description)}" ${OFF}>`)}
				${field('Where and when', `<input name="where" value="${esc(fm.where)}" placeholder="Apart Research sprint, November 2026" ${OFF}>`)}
				${field('Facts, one per line as Label: value', `<textarea name="facts" rows="4" ${OFF}>${esc(linesFrom(fm.facts, 'label', 'value'))}</textarea>`)}
				<label class="check"><input type="checkbox" name="draft" ${fm.draft ? 'checked' : ''}><span>Keep off the site</span></label>
			</div>
			<textarea name="body" class="body" placeholder="What the project is, what you did, what you found." aria-label="Text">${esc(item.body)}</textarea>
			${end('project')}`;
		editor.innerHTML = `<form class="doc">${html}</form>`;
		const form = $('form', editor);
		say('');
		if (kept) {
			fill(form, kept.values);
			$('.kept', form).hidden = false;
			S.dirty = true;
			say('Unpublished changes, kept on this computer');
		}
		if (item.kind === 'notes') partsOf(item.fm.topic).forEach((_, i, ps) => closed.delete(ps.slice(0, i + 1).join('/')));
		wire(form, item);
		drawItems();
		placePreview();
		const here = $('.item[aria-current="true"]', list);
		if (here) here.scrollIntoView({ block: 'nearest' });
		(isNew ? F(form, 'title') : F(form, 'body')).focus({ preventScroll: true });
	}

	function openHome() {
		S.item = { kind: 'home', path: SITE };
		S.dirty = false;
		const s = S.site, keep = s.keepOut || {};
		const kept = unsaved.get(SITE);
		editor.innerHTML = `<form class="doc">
			<div class="kept" hidden><span>Your unpublished changes from earlier are back.</span><button type="button" class="btn ghost" id="drop">Discard them</button></div>
			<h2>Home page</h2>
			<div class="fields">
				${field('Headline', `<input name="headline" value="${esc(s.headline)}" ${OFF}>`)}
				${field('Introduction, under the headline. A blank line starts a new paragraph.', `<textarea name="intro" rows="4" ${OFF}>${esc(s.intro)}</textarea>`)}
			</div>
			<h2>Sidebar</h2>
			<div class="fields">
			</div>
			<h2>About page</h2>
			<textarea name="body" class="body" aria-label="About page">${esc(S.about.body)}</textarea>
			<h2>Crawlers</h2>
			<div class="fields">
				<label class="check"><input type="checkbox" name="training" ${keep.training !== false ? 'checked' : ''}><span>Ask crawlers that train AI models to stay out</span></label>
				<label class="check"><input type="checkbox" name="search" ${keep.search !== false ? 'checked' : ''}><span>Ask crawlers that feed AI search to stay out</span></label>
				<label class="check"><input type="checkbox" name="google" ${keep.google ? 'checked' : ''}><span>Ask Google to show no snippets, which keeps the pages out of its AI Overviews</span></label>
				<label class="check"><input type="checkbox" name="bing" ${keep.bing ? 'checked' : ''}><span>Ask Bing to keep no cached copy</span></label>
			</div>
		</form>`;
		const form = $('form', editor);
		say('');
		if (kept) {
			fill(form, kept.values);
			$('.kept', form).hidden = false;
			S.dirty = true;
			say('Unpublished changes, kept on this computer');
		}
		wire(form, S.item);
		placePreview();
	}

	// a little page in a scheme's colours, for its button in Look
	const preview = (c) => `<span class="mini" style="background:${c.bg};color:${c.text}">
		<span class="mini-bar" style="background:${c.surface}"><b style="background:${c.head}"></b><i style="background:${c.link}"></i></span>
		<span class="mini-line" style="background:${c.head};width:55%"></span>
		<span class="mini-line" style="background:${c.muted};width:85%"></span>
		<span class="mini-line" style="background:${c.muted};width:70%"></span>
		<span class="mini-link" style="color:${c.link}">link</span>
	</span>`;

	function openLook() {
		S.item = { kind: 'look', path: SITE + '#look' };
		S.dirty = false;
		const s = S.site;
		const scheme = SCHEMES.some((x) => x.id === s.scheme) ? s.scheme : 'classic';
		const kept = unsaved.get(S.item.path);
		editor.innerHTML = `<form class="doc look">
			<div class="kept" hidden><span>Your unpublished changes from earlier are back.</span><button type="button" class="btn ghost" id="drop">Discard them</button></div>
			<h2>Mind of stars</h2>
			<div class="fields">
				<label class="switch"><input type="checkbox" role="switch" name="stars" ${s.stars !== false ? 'checked' : ''}><span class="knob" aria-hidden="true"></span><span>Show the mind of stars on the home page, under the introduction</span></label>
				${field('The line under the stars. Leave it empty for no line.', `<textarea name="starsCaption" rows="3">${esc(s.starsCaption ?? STARS_CAPTION)}</textarea>`)}
			</div>
			<h2>Color schemes</h2>
			<p class="hint">Each scheme has a light and a dark side. The Light, Dark and Auto switch at the bottom of the site picks between them.</p>
			<div class="schemes" role="radiogroup" aria-label="Color scheme">
				${SCHEMES.map(
					(x) => `<label class="scheme">
					<input type="radio" name="scheme" value="${x.id}" ${x.id === scheme ? 'checked' : ''}>
					<span class="pair">${preview(x.light)}${preview(x.dark)}</span>
					<span class="scheme-name">${esc(x.name)}${x.id === scheme ? '<span class="in-use"> (in use)</span>' : ''}</span>
					<span class="scheme-note">${esc(x.note)}</span>
				</label>`
				).join('')}
			</div>
		</form>`;
		const form = $('form', editor);
		say('');
		if (kept) {
			fill(form, kept.values);
			$('.kept', form).hidden = false;
			S.dirty = true;
			say('Unpublished changes, kept on this computer');
		}
		wire(form, S.item);
		placePreview();
	}

	const valuesOf = (form) =>
		Object.fromEntries(
			$$('[name]', form)
				.filter((el) => el.type !== 'radio' || el.checked)
				.map((el) => [el.name, el.type === 'checkbox' ? el.checked : el.value])
		);
	function fill(form, values) {
		$$('[name]', form).forEach((el) => {
			if (!(el.name in values)) return;
			if (el.type === 'checkbox') el.checked = values[el.name];
			else if (el.type === 'radio') el.checked = el.value === values[el.name];
			else el.value = values[el.name];
		});
	}

	function wire(form, item) {
		const body = F(form, 'body');
		publishBtn.disabled = false;
		if (body) {
			body.classList.add('loading');
			loadEditor().then(({ richText }) => {
				if (!body.isConnected) return;
				body.classList.remove('loading');
				richText(body, { upload: (f) => savePicture(f, say), notes: () => S.notes.map((n) => n.fm.title).filter(Boolean) });
			});
		}
		form.addEventListener('input', () => {
			const first = !S.dirty;
			S.dirty = true;
			unsaved.set(keyOf(item), { values: valuesOf(form) });
			say('Draft saved on this computer');
			if (first) drawItems();
			schedulePreview();
		});
		form.addEventListener('change', () => form.dispatchEvent(new Event('input')));
		form.addEventListener('submit', (e) => {
			e.preventDefault();
			save(form, item, say);
		});
		const back = $('.back', form);
		if (back) back.addEventListener('click', () => shell.classList.remove('editing'));
		const drop = $('#drop', form);
		if (drop)
			drop.addEventListener('click', () => {
				unsaved.drop(keyOf(item));
				if (item.kind === 'home') openHome();
				else if (item.kind === 'look') openLook();
				else if (item.path) openItem(item);
				else openItem({ kind: item.kind, path: null, id: null, fm: {}, body: '' });
				drawItems();
			});
		const del = $('#del', form);
		if (del)
			del.addEventListener('click', async () => {
				if (!del.dataset.armed) {
					del.dataset.armed = '1';
					del.textContent = 'Delete it for good?';
					setTimeout(() => {
						delete del.dataset.armed;
						del.textContent = item.kind === 'notes' ? 'Delete note' : item.kind === 'pages' ? 'Delete page' : 'Delete project';
					}, 4000);
					return;
				}
				say('Deleting.');
				try {
					await store.commit((item.kind === 'notes' ? 'Delete note: ' : item.kind === 'pages' ? 'Delete page: ' : 'Delete project: ') + item.fm.title, [{ path: item.path, remove: true }]);
					rememberSaved(session, [{ path: item.path, remove: true }]);
				} catch (err) {
					return say(why(err));
				}
				unsaved.drop(keyOf(item));
				S[item.kind] = S[item.kind].filter((it) => it !== item);
				S.item = null;
				S.dirty = false;
				editor.innerHTML = '<p class="empty">Deleted. The site drops it in about a minute.</p>';
				shell.classList.remove('editing');
				drawList();
			});
	}

	// a picture pasted, dropped or picked in the editor is saved to the site first; the editor puts it in
	async function savePicture(f, say) {
		const ext = (f.name.match(/\.\w+$/) || ['.' + (f.type.split('/')[1] || 'png')])[0].toLowerCase().replace('.jpeg', '.jpg');
		const name = today() + '-' + slugify(f.name.replace(/\.\w+$/, '') || 'picture') + '-' + Date.now().toString(36) + ext;
		say('Saving the picture.');
		try {
			const base64 = await new Promise((ok, no) => {
				const r = new FileReader();
				r.onload = () => ok(String(r.result).split(',')[1]);
				r.onerror = no;
				r.readAsDataURL(f);
			});
			await store.commit('Add picture: ' + name, [{ path: IMAGES + name, base64 }]);
		} catch (err) {
			say(why(err));
			return null;
		}
		say('Picture saved. It shows on the site with the next save of the note.');
		return '/images/' + name;
	}

	async function save(form, item, say) {
		const v = valuesOf(form);
		let changes, message, after;
		if (item.kind === 'look') {
			const site = { ...S.site, stars: v.stars, starsCaption: String(v.starsCaption ?? '').trim(), scheme: v.scheme || 'classic' };
			const name = (SCHEMES.find((x) => x.id === site.scheme) || SCHEMES[0]).name;
			changes = [{ path: SITE, content: JSON.stringify(site, null, 2) + '\n' }];
			message = `Update look: ${name} colors, stars ${site.stars ? 'on' : 'off'}`;
			after = () => {
				S.site = site;
			};
		} else if (item.kind === 'home') {
			const site = {
				...S.site,
				headline: v.headline.trim(),
				intro: v.intro.trim(),
				keepOut: { training: v.training, search: v.search, google: v.google, bing: v.bing },
			};
			// the home page no longer shows these, so they are dropped from the file
			for (const k of ['plan', 'figure', 'figureCaption', 'questions', 'links']) delete site[k];
			const about = { fm: { title: 'About', ...S.about.fm }, body: v.body };
			changes = [
				{ path: SITE, content: JSON.stringify(site, null, 2) + '\n' },
				{ path: ABOUT, content: joinDoc(about.fm, about.body) },
			];
			message = 'Update home and About';
			after = () => {
				S.site = site;
				S.about = about;
			};
		} else {
			const title = v.title.trim();
			if (!title) {
				say(item.kind === 'notes' ? 'Give the note a title first.' : item.kind === 'pages' ? 'Give the page a title first.' : 'Give the project a title first.');
				F(form, 'title').focus();
				return;
			}
			const fm = { ...item.fm, title };
			if (item.kind === 'notes') {
				Object.assign(fm, { date: v.date || today(), topic: v.topic.trim().replace(/\s*\/\s*/g, '/'), status: v.status });
			} else if (item.kind === 'pages') {
				// a page made here is written like a letter too: links alone on a line show what they link to
				if (fm.letter == null) fm.letter = true;
				fm.stamp = String(v.stamp || '').trim() || undefined;
			} else {
				const sidebar = { ...(fm.sidebar || {}) };
				sidebar.label = v.label.trim() || undefined;
				if (sidebar.order == null) sidebar.order = Math.min(1, ...S.research.map((r) => r.fm.sidebar?.order ?? 1)) - (item.path ? 0 : 1);
				Object.assign(fm, { sidebar, description: v.description.trim(), where: v.where.trim(), facts: linesOf(v.facts, 'label', 'value') });
				if (!fm.facts.length) delete fm.facts;
			}
			fm.draft = v.draft || undefined;
			let id = item.id;
			if (!id) {
				const taken = new Set([...S[item.kind].map((it) => it.id), ...(item.kind === 'pages' ? RESERVED : [])]);
				const base = slugify(title);
				id = base;
				for (let n = 2; taken.has(id); n++) id = base + '-' + n;
			}
			const path = DIR[item.kind] + id + '.md';
			changes = [{ path, content: joinDoc(fm, v.body) }];
			message = (item.path ? 'Update ' : 'Add ') + (item.kind === 'notes' ? 'note: ' : item.kind === 'pages' ? 'page: ' : 'project: ') + title;
			after = () => {
				const isNew = !item.path;
				unsaved.drop(keyOf(item));
				Object.assign(item, { path, id, fm, body: v.body });
				if (isNew) S[item.kind].push(item);
			};
		}
		say('Publishing…');
		$$('button', form).forEach((b) => (b.disabled = true));
		publishBtn.disabled = true;
		let made;
		try {
			made = await store.commit(message, changes);
			rememberSaved(session, changes);
		} catch (err) {
			say(why(err));
			$$('button', form).forEach((b) => (b.disabled = false));
			publishBtn.disabled = false;
			return;
		}
		after();
		unsaved.drop(keyOf(item));
		S.dirty = false;
		$$('button', form).forEach((b) => (b.disabled = false));
		publishBtn.disabled = false;
		const kept = $('.kept', form);
		if (kept) kept.hidden = true;
		const done = item.fm && item.fm.draft ? 'Saved, and kept off the site.' : 'Published. Building the site…';
		if (item.kind === 'home' || item.kind === 'look') say(done);
		else {
			// the form now belongs to a saved file: draw it again so the address and Delete appear
			const was = F(form, 'body') && F(form, 'body').selectionStart;
			openItem(item);
			const now = $('form', editor);
			if (was != null && F(now, 'body')) F(now, 'body').setSelectionRange(was, was);
			say(done);
		}
		if (!(item.fm && item.fm.draft)) watchLive(made);
		drawItems();
	}

	// after Publish: the site's /build.json says which commit it was built from, so Settings can say when
	// the change is live. Only the newest publish is watched; it gives up after five minutes.
	let watching = 0;
	async function watchLive(made) {
		if (!made || !made.sha) return;
		const mine = ++watching, since = Date.now(), ours = made.date ? Date.parse(made.date) : null;
		while (mine === watching && Date.now() - since < 5 * 60 * 1000) {
			await new Promise((r) => setTimeout(r, 3000));
			try {
				const b = await (await fetch('/build.json?t=' + Date.now(), { cache: 'no-store' })).json();
				const live = b.commit === made.sha || (ours && b.date && Date.parse(b.date) >= ours);
				if (!live) continue;
				if (mine === watching && !S.dirty) say(`Live on the site now (${Math.round((Date.now() - since) / 1000) + 1} seconds).`);
				return;
			} catch {
				// the site could not be reached just now: try again
			}
		}
		if (mine === watching && !S.dirty) say('Published. GitHub is taking longer than usual to build the site.');
	}

	/* ---------- switching between Notes, Research, Pages, Home and Look ---------- */
	function show(view) {
		if (!editorCode) setTimeout(loadEditor, 200);
		S.view = view;
		S.query = '';
		drawList();
		if (view === 'home' || view === 'look') {
			shell.classList.add('editing');
			view === 'home' ? openHome() : openLook();
		} else {
			shell.classList.remove('editing');
			editor.innerHTML = `<p class="empty">Pick ${view === 'notes' ? 'a note' : view === 'pages' ? 'a page' : 'a project'} on the left, or start a new one.</p>`;
			S.item = null;
			S.dirty = false;
			publishBtn.disabled = true;
			say('');
			placePreview();
		}
	}
	$$('.views button', root).forEach((b) => b.addEventListener('click', () => show(b.dataset.view)));

	/* ---------- reading everything: this browser's copy first, then only what changed on GitHub ---------- */
	// fill S from the files and their texts, keeping the same objects for notes already here, so an open
	// note stays the one in the list
	function take(files, texts) {
		const old = new Map([...S.notes, ...S.research, ...S.pages].map((it) => [it.path, it]));
		const next = { notes: [], research: [], pages: [] };
		for (const f of files) {
			const text = texts[f.sha];
			if (text == null) continue;
			if (f.path === SITE) S.site = JSON.parse(text);
			else if (f.path === ABOUT) S.about = splitDoc(text);
			else {
				const kind = f.path.startsWith(DIR.notes) ? 'notes' : f.path.startsWith(DIR.research) ? 'research' : 'pages';
				const { fm, body } = splitDoc(text);
				const fresh = { kind, path: f.path, id: f.path.slice(DIR[kind].length).replace(/\.mdx?$/, ''), fm, body };
				next[kind].push(old.has(f.path) ? Object.assign(old.get(f.path), fresh) : fresh);
			}
		}
		S.notes = next.notes;
		S.research = next.research;
		S.pages = next.pages;
	}
	const cached = readCache(session);
	if (cached) {
		take(cached.files, cached.texts);
		show('notes');
	}
	try {
		const files = (await store.files()).filter(wanted);
		if (cached && sameFiles(files, cached.files)) return;
		const have = cached ? cached.texts : {};
		const need = files.filter((f) => !(f.sha in have));
		const got = await pool(need, 12, (f) => store.read(f.sha));
		const texts = {};
		for (const f of files) if (f.sha in have) texts[f.sha] = have[f.sha];
		need.forEach((f, i) => (texts[f.sha] = got[i]));
		writeCache(session, files, texts);
		const openBefore = S.item && S.item.path && JSON.stringify([S.item.fm, S.item.body]);
		take(files, texts);
		if (!cached) return show('notes');
		// something changed elsewhere (another device, or GitHub itself): show it, without touching unsaved work
		drawList();
		if (S.item && !S.dirty) {
			if (S.item.kind === 'home') openHome();
			else if (S.item.kind === 'look') openLook();
			else if (S.item.path && JSON.stringify([S.item.fm, S.item.body]) !== openBefore) openItem(S.item);
		}
	} catch (err) {
		if (!cached) list.innerHTML = `<p class="empty">${esc(why(err))}</p>`;
	}
}
