// Settings: where Hana writes and edits the site. It lives at /settings/ and is meant for her alone.
//
// It reads and writes the site's files on GitHub:
//   src/content/docs/notes/*.md      the notes
//   src/content/docs/research/*.md   the research projects
//   src/content/docs/about.md        the About page
//   src/data/site.json               the home page's words, the links, the crawler switches
//   public/images/                   pictures pasted into a note
// Every save is one commit, made with a GitHub token that stays in this browser.
import YAML from 'yaml';
import { liveText } from './live-editor.js';
import { github, why } from './github.js';

const DIR = { notes: 'src/content/docs/notes/', research: 'src/content/docs/research/' };
const ABOUT = 'src/content/docs/about.md';
const SITE = 'src/data/site.json';
const IMAGES = 'public/images/';
const KEY = 'desk'; // the sign-in. The same key as the old Settings, so a sign-in carries over.
const UNSAVED = 'settings-unsaved';
const STAGES = [['seed', 'First thought'], ['growing', 'Growing'], ['settled', 'Settled']];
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

function signIn(root) {
	const repo = root.dataset.repo || '';
	root.innerHTML = `<div class="sign">
		<p class="brand"><a href="/">${esc(root.dataset.title)}</a></p>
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

async function open(root, session) {
	const store = github(session);
	const S = { store, notes: [], research: [], site: {}, about: { fm: {}, body: '' }, view: 'notes', item: null, dirty: false, query: '' };
	root.innerHTML = `<header class="bar">
		<a class="brand" href="/">${esc(root.dataset.title)}</a><span class="here">Settings</span>
		<span class="grow"></span>
		<a class="btn ghost" href="/">View site</a>
		<button class="btn ghost" type="button" id="out">Sign out</button>
	</header>
	<div class="shell" data-view="notes">
		<nav class="views" aria-label="What to edit">
			<button type="button" data-view="notes">Notes <span class="count"></span></button>
			<button type="button" data-view="research">Research</button>
			<button type="button" data-view="home">Home and About</button>
		</nav>
		<section class="list" aria-label="List"><p class="empty">Loading your notes from GitHub.</p></section>
		<main class="editor" tabindex="-1"></main>
	</div>`;
	const shell = $('.shell', root), list = $('.list', root), editor = $('.editor', root);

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
		signIn(root);
	});
	window.addEventListener('beforeunload', (e) => {
		if (S.dirty) e.preventDefault();
	});

	/* ---------- reading everything ---------- */
	try {
		const files = await store.files();
		const want = files.filter((f) => ((f.path.startsWith(DIR.notes) || f.path.startsWith(DIR.research)) && /\.mdx?$/.test(f.path)) || f.path === ABOUT || f.path === SITE);
		const texts = await pool(want, 6, (f) => store.read(f.sha));
		want.forEach((f, i) => {
			const text = texts[i];
			if (f.path === SITE) S.site = JSON.parse(text);
			else if (f.path === ABOUT) S.about = splitDoc(text);
			else {
				const kind = f.path.startsWith(DIR.notes) ? 'notes' : 'research';
				const { fm, body } = splitDoc(text);
				S[kind].push({ kind, path: f.path, id: f.path.slice(DIR[kind].length).replace(/\.mdx?$/, ''), fm, body });
			}
		});
	} catch (err) {
		list.innerHTML = `<p class="empty">${esc(why(err))}</p>`;
		return;
	}

	/* ---------- the list on the left ---------- */
	const keyOf = (item) => item.path || 'new:' + item.kind;
	const sorted = (kind) =>
		kind === 'notes'
			? [...S.notes].sort((a, b) => isoOf(b.fm.date).localeCompare(isoOf(a.fm.date)) || String(a.fm.title).localeCompare(String(b.fm.title)))
			: [...S.research].sort((a, b) => (a.fm.sidebar?.order ?? 99) - (b.fm.sidebar?.order ?? 99));

	function drawList() {
		$$('.views button', root).forEach((b) => b.setAttribute('aria-current', String(b.dataset.view === S.view)));
		$('.views .count', root).textContent = S.notes.length;
		shell.dataset.view = S.view;
		if (S.view === 'home') {
			list.innerHTML = '';
			return;
		}
		const isNotes = S.view === 'notes';
		list.innerHTML = `<div class="list-top">
			${isNotes ? `<input type="search" class="find" placeholder="Search notes" value="${esc(S.query)}" ${OFF}>` : '<span class="grow"></span>'}
			<button class="btn primary" type="button" id="new">${isNotes ? 'New note' : 'New project'}</button>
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
	function drawItems() {
		const ul = $('.items', list);
		if (!ul) return;
		const q = S.query.trim().toLowerCase();
		const waiting = unsaved.all();
		const items = sorted(S.view).filter((it) => !q || (String(it.fm.title) + ' ' + String(it.fm.topic || '')).toLowerCase().includes(q));
		ul.innerHTML = items.length
			? items
					.map((it) => {
						const meta = it.kind === 'notes' ? [topicName(it.fm.topic), niceDate(isoOf(it.fm.date))] : [it.fm.where || ''];
						return `<li><button type="button" class="item" data-path="${esc(it.path)}" aria-current="${S.item && S.item.path === it.path}">
							<span class="t">${esc(it.fm.title || 'Untitled')}</span>
							<span class="m">${meta.filter(Boolean).map((m) => `<span>${esc(m)}</span>`).join('')}${it.fm.draft ? '<span class="tag">Draft</span>' : ''}${waiting[it.path] ? '<span class="tag warn">Not saved</span>' : ''}</span>
						</button></li>`;
					})
					.join('')
			: `<li class="empty">${q ? 'No note has that in its title or topic.' : 'Nothing here yet.'}</li>`;
		$$('.item', ul).forEach((b) => b.addEventListener('click', () => openItem(S[S.view].find((it) => it.path === b.dataset.path))));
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
		const site = item.kind === 'notes' ? '/notes/' + item.id + '/' : '/research/' + item.id + '/';
		const top = `<div class="doc-top">
			<button type="button" class="btn ghost back">Back</button>
			<p class="msg" role="status"></p>
			${!isNew && !fm.draft ? `<a class="btn ghost" href="${site}" target="_blank" rel="noopener">Open on site</a>` : ''}
			<button type="submit" class="btn primary">Save</button>
		</div>
		<div class="kept" hidden><span>Unsaved changes from earlier are back in the editor.</span><button type="button" class="btn ghost" id="drop">Discard them</button></div>`;
		let html;
		if (item.kind === 'notes')
			html = `${top}
			<input class="title" name="title" placeholder="Title" value="${esc(fm.title)}" aria-label="Title" ${OFF}>
			<div class="fields grid">
				${field('Topic', `<input name="topic" list="topics" placeholder="Topic/Subtopic" value="${esc(fm.topic)}" ${OFF}>`)}
				${field('Date', `<input name="date" type="date" value="${esc(isoOf(fm.date) || today())}">`)}
				${field('How far along', `<select name="status">${STAGES.map(([v, t]) => `<option value="${v}" ${(fm.status || 'seed') === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}
				<label class="check"><input type="checkbox" name="draft" ${fm.draft ? 'checked' : ''}><span>Draft: keep it off the site</span></label>
			</div>
			<datalist id="topics">${topicsList().map((t) => `<option value="${esc(t)}">`).join('')}</datalist>
			<textarea name="body" class="body" placeholder="Write the note. Paste a picture to add it." aria-label="Text">${esc(item.body)}</textarea>
			<p class="hint">Markdown. <code>[[Another note]]</code> links to a note. <code>&gt; [!TIP] Title</code> makes a box. <code>::: details Title</code> up to <code>:::</code> opens on a click. <code>$O(n)$</code> is a formula.</p>
			${isNew ? '' : '<div class="doc-end"><button type="button" class="btn danger" id="del">Delete note</button></div>'}`;
		else
			html = `${top}
			<input class="title" name="title" placeholder="Title of the project" value="${esc(fm.title)}" aria-label="Title" ${OFF}>
			<div class="fields">
				${field('Short name in the sidebar', `<input name="label" value="${esc(fm.sidebar?.label)}" placeholder="FlipRate" ${OFF}>`)}
				${field('One line on what it is', `<input name="description" value="${esc(fm.description)}" ${OFF}>`)}
				${field('Where and when', `<input name="where" value="${esc(fm.where)}" placeholder="Apart Research sprint, November 2026" ${OFF}>`)}
				${field('Facts, one per line as Label: value', `<textarea name="facts" rows="4" ${OFF}>${esc(linesFrom(fm.facts, 'label', 'value'))}</textarea>`)}
				<label class="check"><input type="checkbox" name="draft" ${fm.draft ? 'checked' : ''}><span>Draft: keep it off the site</span></label>
			</div>
			<textarea name="body" class="body" placeholder="What the project is, what you did, what you found." aria-label="Text">${esc(item.body)}</textarea>
			${isNew ? '' : '<div class="doc-end"><button type="button" class="btn danger" id="del">Delete project</button></div>'}`;
		editor.innerHTML = `<form class="doc">${html}</form>`;
		const form = $('form', editor);
		if (kept) {
			fill(form, kept.values);
			$('.kept', form).hidden = false;
			S.dirty = true;
		}
		wire(form, item);
		drawItems();
		(isNew ? F(form, 'title') : F(form, 'body')).focus({ preventScroll: true });
	}

	function openHome() {
		S.item = { kind: 'home', path: SITE };
		S.dirty = false;
		const s = S.site, keep = s.keepOut || {};
		const kept = unsaved.get(SITE);
		editor.innerHTML = `<form class="doc">
			<div class="doc-top"><p class="msg" role="status"></p><button type="submit" class="btn primary">Save</button></div>
			<div class="kept" hidden><span>Unsaved changes from earlier are back in the editor.</span><button type="button" class="btn ghost" id="drop">Discard them</button></div>
			<h2>Home page</h2>
			<div class="fields">
				${field('Headline', `<input name="headline" value="${esc(s.headline)}" ${OFF}>`)}
				${field('Introduction, under the headline. A blank line starts a new paragraph.', `<textarea name="intro" rows="4" ${OFF}>${esc(s.intro)}</textarea>`)}
				${field('Figure, in monospace as typed. Leave it empty for none.', `<textarea name="figure" class="mono" rows="5" ${OFF}>${esc(s.figure)}</textarea>`)}
				${field('Figure caption', `<input name="figureCaption" value="${esc(s.figureCaption)}" ${OFF}>`)}
				${field('Open questions, one per line', `<textarea name="questions" rows="4" ${OFF}>${esc((s.questions || []).join('\n'))}</textarea>`)}
			</div>
			<h2>Sidebar</h2>
			<div class="fields">
				${field('The card under "$ finger hana", one per line as label: text', `<textarea name="plan" class="mono" rows="4" placeholder="focus: model behavior" ${OFF}>${esc(linesFrom(s.plan, 'label', 'value'))}</textarea>`)}
				${field('Links under "elsewhere", one per line as Label: address', `<textarea name="links" rows="3" placeholder="LinkedIn: https://www.linkedin.com/in/..." ${OFF}>${esc(linesFrom(s.links, 'label', 'url'))}</textarea>`)}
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
		if (kept) {
			fill(form, kept.values);
			$('.kept', form).hidden = false;
			S.dirty = true;
		}
		wire(form, S.item);
	}

	const valuesOf = (form) => Object.fromEntries($$('[name]', form).map((el) => [el.name, el.type === 'checkbox' ? el.checked : el.value]));
	function fill(form, values) {
		$$('[name]', form).forEach((el) => {
			if (!(el.name in values)) return;
			if (el.type === 'checkbox') el.checked = values[el.name];
			else el.value = values[el.name];
		});
	}

	function wire(form, item) {
		const body = F(form, 'body');
		if (body) liveText(body);
		const msg = $('.msg', form);
		const say = (text) => (msg.textContent = text);
		form.addEventListener('input', () => {
			S.dirty = true;
			unsaved.set(keyOf(item), { values: valuesOf(form) });
			say('Not saved yet.');
		});
		form.addEventListener('change', () => form.dispatchEvent(new Event('input')));
		form.addEventListener('submit', (e) => {
			e.preventDefault();
			save(form, item, say);
		});
		form.addEventListener('keydown', (e) => {
			if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
				e.preventDefault();
				save(form, item, say);
			}
		});
		if (body) body.addEventListener('keydown', (e) => {
			if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
				e.preventDefault();
				save(form, item, say);
			}
		});
		const back = $('.back', form);
		if (back) back.addEventListener('click', () => shell.classList.remove('editing'));
		const drop = $('#drop', form);
		if (drop)
			drop.addEventListener('click', () => {
				unsaved.drop(keyOf(item));
				if (item.kind === 'home') openHome();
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
						del.textContent = item.kind === 'notes' ? 'Delete note' : 'Delete project';
					}, 4000);
					return;
				}
				say('Deleting.');
				try {
					await store.commit((item.kind === 'notes' ? 'Delete note: ' : 'Delete project: ') + item.fm.title, [{ path: item.path, remove: true }]);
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
		if (body) {
			// a picture pasted or dropped into the text is saved to the site and put in as Markdown
			const take = async (files, e) => {
				const pics = [...(files || [])].filter((f) => /^image\//.test(f.type));
				if (!pics.length) return;
				e.preventDefault();
				for (const f of pics) {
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
						return say(why(err));
					}
					body.setRangeText('![](/images/' + name + ')', body.selectionStart, body.selectionEnd, 'end');
					body.dispatchEvent(new Event('input', { bubbles: true }));
					say('Picture saved. It shows on the site with the next save of the note.');
				}
			};
			body.addEventListener('paste', (e) => take(e.clipboardData && e.clipboardData.files, e));
			body.addEventListener('drop', (e) => take(e.dataTransfer && e.dataTransfer.files, e));
		}
	}

	async function save(form, item, say) {
		const v = valuesOf(form);
		let changes, message, after;
		if (item.kind === 'home') {
			const site = {
				...S.site,
				headline: v.headline.trim(),
				intro: v.intro.trim(),
				plan: linesOf(v.plan, 'label', 'value').filter((l) => l.value),
				figure: v.figure.replace(/\s+$/, ''),
				figureCaption: v.figureCaption.trim(),
				questions: v.questions.split('\n').map((q) => q.trim()).filter(Boolean),
				links: linesOf(v.links, 'label', 'url').filter((l) => l.url),
				keepOut: { training: v.training, search: v.search, google: v.google, bing: v.bing },
			};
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
				say(item.kind === 'notes' ? 'Give the note a title first.' : 'Give the project a title first.');
				F(form, 'title').focus();
				return;
			}
			const fm = { ...item.fm, title };
			if (item.kind === 'notes') {
				Object.assign(fm, { date: v.date || today(), topic: v.topic.trim().replace(/\s*\/\s*/g, '/'), status: v.status });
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
				const taken = new Set(S[item.kind].map((it) => it.id));
				const base = slugify(title);
				id = base;
				for (let n = 2; taken.has(id); n++) id = base + '-' + n;
			}
			const path = DIR[item.kind] + id + '.md';
			changes = [{ path, content: joinDoc(fm, v.body) }];
			message = (item.path ? 'Update ' : 'Add ') + (item.kind === 'notes' ? 'note: ' : 'project: ') + title;
			after = () => {
				const isNew = !item.path;
				unsaved.drop(keyOf(item));
				Object.assign(item, { path, id, fm, body: v.body });
				if (isNew) S[item.kind].push(item);
			};
		}
		say('Saving.');
		$$('button', form).forEach((b) => (b.disabled = true));
		try {
			await store.commit(message, changes);
		} catch (err) {
			say(why(err));
			$$('button', form).forEach((b) => (b.disabled = false));
			return;
		}
		after();
		unsaved.drop(keyOf(item));
		S.dirty = false;
		$$('button', form).forEach((b) => (b.disabled = false));
		const kept = $('.kept', form);
		if (kept) kept.hidden = true;
		if (item.kind === 'home') say('Saved. The site shows it in about a minute.');
		else {
			// the form now belongs to a saved file: draw it again so the address and Delete appear
			const was = F(form, 'body') && F(form, 'body').selectionStart;
			openItem(item);
			const now = $('form', editor);
			if (was != null && F(now, 'body')) F(now, 'body').setSelectionRange(was, was);
			$('.msg', now).textContent = item.fm.draft ? 'Saved as a draft. It stays off the site.' : 'Saved. The site shows it in about a minute.';
		}
		drawItems();
	}

	/* ---------- switching between Notes, Research and Home ---------- */
	function show(view) {
		S.view = view;
		S.query = '';
		drawList();
		if (view === 'home') {
			shell.classList.add('editing');
			openHome();
		} else {
			shell.classList.remove('editing');
			editor.innerHTML = `<p class="empty">Pick ${view === 'notes' ? 'a note' : 'a project'} on the left, or start a new one.</p>`;
			S.item = null;
			S.dirty = false;
		}
	}
	$$('.views button', root).forEach((b) => b.addEventListener('click', () => show(b.dataset.view)));
	show('notes');
}
