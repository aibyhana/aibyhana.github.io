// Pages written like a letter (front matter "letter: true", such as the fellowship page) stay plain Markdown,
// so Settings can edit them, and this turns parts of them into what the page shows:
//
//   stamp: AI Safety 2027        (front matter) a small ASCII stamp in the corner, with these words on it
//   a link alone on its line     the thing itself, shown in the page:
//     to a PDF                     a card that opens to its pages (pictures in public/files/<name>/page-N.webp
//                                  when there are some, else the PDF in a frame)
//     to a Google Drive file       a card that opens to the file (Drive's preview), such as a CV
//     to Canva slides              a card that opens to the slides
//     to another page of the site  a card that opens to that page in a frame, such as /life-dashboard/
//     to a note                    a card that opens to the note, shown bare (no top bar or footer)
//   A card's picture is public/files/thumbs/<last part of the address>.webp when there is one.
//   a section of ### headings     a star chart: a constellation for each heading that has a list under it,
//     each with a list            a star for each line of the list, joined by a thin line. A list line ending in
//                                 (words, more words) gets those words written under it. The star says how it went:
//                                 bright for accepted or attended, a dot for read or taken, a ring for not accepted.
//
// The words of a link become the title of what it shows; words in brackets at the end, such as (June 2024),
// go on the line under the title. Words in brackets after the link, on the same line, such as
// [Handout (June 2024)](/files/handout.pdf) (without AI), go on a line of their own under that.
// The page also gets "Last updated" and the date of its newest commit at the top.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const html = (value) => ({ type: 'html', value });
const textOf = (n) => (n.type === 'text' || n.type === 'inlineCode' ? n.value : (n.children || []).map(textOf).join(''));

// the site's own pages that stay links: everything else on the site can be shown in a frame
const CONTENT = /^\/(notes|research|about|fellowships|settings|images|files|pagefind)(\/|$)|^\/?$|^#/;
const SITE_HOSTS = ['aibyhana.github.io'];

// a WebP file's width and height, read from its header, so the page pictures keep their place while they load
function webpSize(file) {
	try {
		const b = fs.readFileSync(file);
		if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP') return null;
		const kind = b.toString('ascii', 12, 16);
		if (kind === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
		if (kind === 'VP8L') {
			const bits = b.readUInt32LE(21);
			return { w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1 };
		}
		if (kind === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
	} catch {}
	return null;
}

// "Finding minima algorithms, handout (June 2024)" -> title and the words in brackets
function split(words) {
	const m = words.match(/^(.*\S)\s*\(([^()]*)\)\s*$/);
	return m ? { title: m[1], note: m[2] } : { title: words.trim(), note: '' };
}

const extraLine = (extra) => (extra ? `<span class="m x">${esc(extra)}</span>` : '');

const openSwitch = (closed, open) =>
	`<span class="open"><span class="closed-text">${closed}</span><span class="open-text">Close</span></span>`;

function pdfCard(url, words, root, extra) {
	const { title, note } = split(words);
	const m = url.match(/^\/files\/([^/]+)\.pdf$/i);
	const dir = m && path.join(root, 'public', 'files', m[1]);
	const pages = [];
	if (dir && fs.existsSync(dir)) for (let i = 1; fs.existsSync(path.join(dir, `page-${i}.webp`)); i++) pages.push(i);
	const meta = [note, pages.length ? `${pages.length} pages` : 'PDF'].filter(Boolean).join(', ');
	let thumb, inside;
	if (pages.length) {
		const size = webpSize(path.join(dir, 'page-1.webp')) || { w: 1200, h: 1650 };
		const img = (i, alt, lazy = true) =>
			`<img src="/files/${m[1]}/page-${i}.webp" alt="${esc(alt)}" width="${size.w}" height="${size.h}" loading="${lazy ? 'lazy' : 'eager'}" decoding="async">`;
		thumb = img(1, '').replace('<img ', '<img class="thumb" ');
		inside = `<div class="doc-pages" tabindex="0" role="region" aria-label="${esc(title)}, ${pages.length} pages. Scroll to read.">${pages
			.map((i) => img(i, `${title}, page ${i} of ${pages.length}`))
			.join('')}</div>`;
	} else {
		thumb = '<span class="thumb doc-thumb" aria-hidden="true"><span></span></span>';
		inside = `<iframe class="doc-frame" src="${esc(url)}" title="${esc(title)}" loading="lazy"></iframe>`;
	}
	return `<details class="work"><summary>${thumb}<span class="t">${esc(title)}</span><span class="m">${esc(meta)}</span>${extraLine(extra)}${openSwitch('Read it here')}</summary>
<figure class="doc-embed">${inside}<figcaption><a href="${esc(url)}">Open the PDF</a></figcaption></figure></details>`;
}

function slidesCard(url, words, m, extra) {
	const { title, note } = split(words);
	return `<details class="work"><summary><span class="thumb slide-thumb" aria-hidden="true"><span></span></span><span class="t">${esc(title)}</span><span class="m">${esc(note || 'Slides, on Canva')}</span>${extraLine(extra)}${openSwitch('View it here')}</summary>
<figure class="doc-embed"><div class="slides"><iframe src="https://www.canva.com/design/${m[1]}/${m[2]}/view?embed" title="${esc(title)}" loading="lazy" allowfullscreen allow="fullscreen"></iframe></div>
<figcaption><a href="${esc(url)}">Open it in Canva</a></figcaption></figure></details>`;
}

// a Google Drive file, such as a CV: a card that opens to Drive's own viewer
function driveCard(url, words, id, extra) {
	const { title, note } = split(words);
	return `<details class="work"><summary><span class="thumb doc-thumb" aria-hidden="true"><span></span></span><span class="t">${esc(title)}</span><span class="m">${esc(note || 'On Google Drive')}</span>${extraLine(extra)}${openSwitch('Read it here')}</summary>
<figure class="doc-embed"><iframe class="doc-frame cv" src="https://drive.google.com/file/d/${id}/preview" title="${esc(title)}" loading="lazy" allow="autoplay"></iframe>
<figcaption><a href="${esc(url)}">Open it in Google Drive</a></figcaption></figure></details>`;
}

// a card's picture: public/files/thumbs/<slug>.webp, or a plain page shape
function thumbFor(url, root) {
	const slug = url.replace(/[?#].*$/, '').split('/').filter(Boolean).pop() || '';
	const file = slug && path.join(root, 'public', 'files', 'thumbs', slug + '.webp');
	if (file && fs.existsSync(file)) {
		const size = webpSize(file) || { w: 600, h: 830 };
		return `<img class="thumb" src="/files/thumbs/${slug}.webp" alt="" width="${size.w}" height="${size.h}" loading="lazy" decoding="async">`;
	}
	return '<span class="thumb doc-thumb" aria-hidden="true"><span></span></span>';
}

// another page of the site, or a note: a card that opens to it in a frame
function pageCard(url, words, root, note, extra) {
	const { title, note: line } = split(words);
	const src = note ? url + (url.includes('?') ? '&' : '?') + 'bare' : url;
	return `<details class="work"><summary>${thumbFor(url, root)}<span class="t">${esc(title)}</span><span class="m">${esc(line || (note ? 'A note' : 'Live demo'))}</span>${extraLine(extra)}${openSwitch(note ? 'Read it here' : 'View it here')}</summary>
<figure class="doc-embed"><iframe class="doc-frame ${note ? 'note' : 'app'}" src="${esc(src)}" title="${esc(title)}" loading="lazy"></iframe>
<figcaption><a href="${esc(url)}">${note ? 'Open the note' : 'Open it full size'}</a></figcaption></figure></details>`;
}

// one of the site's own pages, such as /reading/: src/content/docs/reading.md
function isPage(local, root) {
	const slug = local.replace(/[?#].*$/, '').replace(/^\/|\/$/g, '');
	if (!slug || slug.includes('..')) return false;
	const base = path.join(root, 'src', 'content', 'docs', slug);
	return ['.md', '.mdx', '/index.md', '/index.mdx'].some((x) => fs.existsSync(base + x));
}

// what a link alone on its line becomes, or null to leave it a link
function embed(url, words, root, extra) {
	let m;
	if (/\.pdf(?:[?#].*)?$/i.test(url)) return pdfCard(url, words, root, extra);
	if ((m = url.match(/^https:\/\/drive\.google\.com\/file\/d\/([\w-]+)/))) return driveCard(url, words, m[1], extra);
	if ((m = url.match(/^https:\/\/(?:www\.)?canva\.com\/design\/([\w-]+)\/([\w-]+)/))) return slidesCard(url, words, m, extra);
	let local = url;
	for (const h of SITE_HOSTS) if (url.startsWith('https://' + h)) local = url.slice(('https://' + h).length) || '/';
	if (/^\/notes\/[^/?#]+\/?$/.test(local)) return pageCard(local, words, root, true, extra);
	if (local.startsWith('/') && !CONTENT.test(local) && !isPage(local, root)) return pageCard(local, words, root, false, extra);
	return null;
}

// each constellation's ink, picked from the words of its heading, so a part keeps its colour when lists move
function inkFor(words, i) {
	const w = String(words).toLowerCase();
	if (/read|book|paper/.test(w)) return 'amber';
	if (/course|class|study|learn/.test(w)) return 'blue';
	if (/fellow|program|scholar/.test(w)) return 'pink';
	if (/event|communit|meetup|conference/.test(w)) return 'teal';
	if (/career|advis|mentor|coach/.test(w)) return 'violet';
	if (/research|review|hackathon|sprint/.test(w)) return 'green';
	return ['amber', 'blue', 'pink', 'teal', 'violet', 'green'][i % 6];
}

const STATUS = /^(accepted|attended|invited|live cohort|\d{4}|.*volunteer.*)$/i;
const NOT = /not accepted|rejected|couldn|declined/i;

// a section of ### headings, each with a list under it, becomes a grid of boxes
function grids(tree) {
	const kids = tree.children;
	for (let i = 0; i < kids.length; i++) {
		if (kids[i].type !== 'heading' || kids[i].depth !== 2) continue;
		let end = i + 1;
		while (end < kids.length && !(kids[end].type === 'heading' && kids[end].depth <= 2)) end++;
		const part = kids.slice(i + 1, end);
		const first = part.findIndex((n) => n.type === 'heading' && n.depth === 3);
		if (first < 0) continue;
		let j = first, pairs = 0;
		while (j + 1 < part.length && part[j].type === 'heading' && part[j].depth === 3 && part[j + 1].type === 'list') {
			pairs++;
			j += 2;
		}
		if (pairs < 2) continue;
		const out = [...part.slice(0, first), html('<div class="cards sky">')];
		const seen = new Set();
		for (let k = first; k < j; k += 2) {
			stars(part[k + 1], seen);
			out.push(html(`<section class="card" data-ink="${inkFor(textOf(part[k]), (k - first) / 2)}">`), part[k], part[k + 1], html('</section>'));
		}
		out.push(html('</div>'), html(key(seen)), ...part.slice(j));
		charts++;
		kids.splice(i + 1, part.length, ...out);
		i += out.length;
	}
}

// the key under the chart, naming only the kinds of star the chart has
const KEY_PARTS = { yes: '<span><i class="yes"></i>accepted or attended</span>', plain: '<span><i></i>read or taken</span>', no: '<span><i class="no"></i>not accepted</span>' };
const key = (seen) => `<p class="sky-key" aria-hidden="true">${['yes', 'plain', 'no'].filter((k) => seen.has(k)).map((k) => KEY_PARTS[k]).join('')}</p>`;

// each line of a constellation: a star in front, its status as a class (s-yes, s-plain or s-no), and words in
// brackets at the end, such as (accepted, live cohort), written under it
function stars(list, seen) {
	for (const item of list.children || []) {
		const p = (item.children || [])[0];
		if (!p || p.type !== 'paragraph') continue;
		let words = [];
		const last = p.children[p.children.length - 1];
		const m = last && last.type === 'text' && last.value.match(/^(.*?)\s*\(([^()]+)\)\s*$/s);
		if (m) {
			last.value = m[1];
			words = m[2].split(',').map((t) => t.trim()).filter(Boolean);
		}
		const how = words.some((t) => STATUS.test(t)) ? 'yes' : words.some((t) => NOT.test(t)) ? 'no' : 'plain';
		seen.add(how);
		item.data = { ...(item.data || {}), hProperties: { className: ['s-' + how] } };
		p.children.unshift(html(`<span class="star" aria-hidden="true"></span>`));
		if (words.length)
			p.children.push(
				html(` <span class="tags">${words.map((t) => `<span class="tag${STATUS.test(t) ? ' yes' : ''}">${esc(t)}</span>`).join(', ')}</span>`)
			);
	}
}

// draws the thin line through each constellation's stars, and again whenever the page's width changes
const LINES = `<script>(()=>{const N='http://www.w3.org/2000/svg';const draw=()=>{for(const c of document.querySelectorAll('.fellow .sky > .card')){let s=c.querySelector(':scope > svg.links');if(!s){s=document.createElementNS(N,'svg');s.setAttribute('class','links');s.setAttribute('aria-hidden','true');c.prepend(s);s.appendChild(document.createElementNS(N,'polyline'))}const b=c.getBoundingClientRect();const pts=[...c.querySelectorAll('.star')].map(e=>{const r=e.getBoundingClientRect();return (r.left+r.width/2-b.left).toFixed(1)+','+(r.top+r.height/2-b.top).toFixed(1)});s.setAttribute('viewBox','0 0 '+b.width+' '+b.height);s.firstChild.setAttribute('points',pts.join(' '))}};draw();addEventListener('resize',draw);document.fonts&&document.fonts.ready.then(draw);})()</script>`;
let charts = 0;

// the stamp: a little network in the mind of stars' style, with the page's words at the bottom
function stamp(words) {
	const art = ['   o---@     *     ', '    \\   \\   /      ', '     @---*-+---o   ', '    /     \\        ', '   +   o---@       '];
	const label = String(words).replace(/\s+/g, ' ').trim();
	const w = Math.max(19, label.length + 4);
	const pad = (s) => s + ' '.repeat(w - s.length);
	const centre = (s) => {
		const left = Math.floor((w - s.length) / 2);
		return ' '.repeat(left) + s + ' '.repeat(w - s.length - left);
	};
	const edge = (a, b) => Array.from({ length: w + 2 }, (_, i) => (i % 2 ? b : a)).join('');
	const colour = (line) =>
		esc(line).replace(/[o@*+]/g, (c) => `<b class="${c === 'o' ? 's-a' : c === '@' ? 's-p' : 's-b'}">${c}</b>`);
	const rows = [edge('.', '·'), ':' + pad('') + ':', ...art.map((r) => ':' + colour(pad(r)) + ':'), ':' + pad('') + ':', ':' + esc(centre(label)) + ':', edge("'", '·')];
	return `<pre class="stamp" aria-hidden="true">${rows.join('\n')}</pre>`;
}

// when the page last changed: the date of its newest commit, or nothing if git can't say
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function lastChanged(file, root) {
	try {
		const where = file.path || file.history?.[0];
		if (!where) return '';
		const out = execFileSync('git', ['log', '-1', '--format=%cs', '--', where], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
		const m = out.match(/^(\d{4})-(\d{2})-(\d{2})$/);
		return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : '';
	} catch {
		return '';
	}
}

export default function remarkLetter() {
	return (tree, file) => {
		const fm = file.data?.astro?.frontmatter || {};
		if (!fm.letter) return;
		const root = file.cwd || process.cwd();
		// links alone on their line
		tree.children = tree.children.map((n) => {
			if (n.type !== 'paragraph') return n;
			const kids = n.children.filter((c) => !(c.type === 'text' && !c.value.trim()));
			if (!kids.length || kids[0].type !== 'link') return n;
			let extra = '';
			if (kids.length === 2) {
				const after = kids[1].type === 'text' && kids[1].value.match(/^\s*\(([^()]+)\)\s*$/);
				if (!after) return n;
				extra = after[1].trim();
			} else if (kids.length > 2) return n;
			const made = embed(kids[0].url, textOf(kids[0]).trim(), root, extra);
			return made ? html(made) : n;
		});
		charts = 0;
		grids(tree);
		const when = lastChanged(file, root);
		tree.children.unshift(
			html('<div class="fellow">'),
			...(fm.stamp ? [html(stamp(fm.stamp))] : []),
			...(when ? [html(`<p class="updated">Last updated ${esc(when)}</p>`)] : [])
		);
		tree.children.push(html('</div>'), ...(charts ? [html(LINES)] : []));
	};
}
