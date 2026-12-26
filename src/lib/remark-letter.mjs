// Pages written like a letter (front matter "letter: true", such as the fellowship page) stay plain Markdown,
// so Settings can edit them, and this turns parts of them into what the page shows:
//
//   stamp: AI Safety 2027        (front matter) a small ASCII stamp in the corner, with these words on it
//   a link alone on its line     the thing itself, shown in the page:
//     to a PDF                     a card that opens to its pages (pictures in public/files/<name>/page-N.webp
//                                  when there are some, else the PDF in a frame)
//     to a Google Drive file       the file in a frame (Drive's preview)
//     to Canva slides              a card that opens to the slides
//     to another page of the site  that page in a frame, such as /life-dashboard/ (not notes, research or About)
//   a section of ### headings     a grid of boxes, one per heading, when each heading has a list under it.
//     each with a list            Each box gets a small icon picked from its heading and the number of lines
//                                 in its list. A list line ending in (words, more words) gets those words as tags.
//
// The words of a link become the title of what it shows; words in brackets at the end, such as (June 2024),
// go on the line under the title.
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

const openSwitch = (closed, open) =>
	`<span class="open"><span class="closed-text">${closed}</span><span class="open-text">Close</span></span>`;

function pdfCard(url, words, root) {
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
	return `<details class="work"><summary>${thumb}<span class="t">${esc(title)}</span><span class="m">${esc(meta)}</span>${openSwitch('Read it here')}</summary>
<figure class="doc-embed">${inside}<figcaption><a href="${esc(url)}">Open the PDF</a></figcaption></figure></details>`;
}

function slidesCard(url, words, m) {
	const { title, note } = split(words);
	return `<details class="work"><summary><span class="thumb slide-thumb" aria-hidden="true"><span></span></span><span class="t">${esc(title)}</span><span class="m">${esc(note || 'Slides, on Canva')}</span>${openSwitch('View it here')}</summary>
<figure class="doc-embed"><div class="slides"><iframe src="https://www.canva.com/design/${m[1]}/${m[2]}/view?embed" title="${esc(title)}" loading="lazy" allowfullscreen allow="fullscreen"></iframe></div>
<figcaption><a href="${esc(url)}">Open it in Canva</a></figcaption></figure></details>`;
}

const driveFrame = (url, words, id) =>
	`<figure class="doc-embed"><iframe class="doc-frame cv" src="https://drive.google.com/file/d/${id}/preview" title="${esc(words)}" loading="lazy" allow="autoplay"></iframe>
<figcaption><a href="${esc(url)}">Open it in Google Drive</a></figcaption></figure>`;

const pageFrame = (url, words) =>
	`<figure class="doc-embed"><iframe class="doc-frame app" src="${esc(url)}" title="${esc(words)}" loading="lazy"></iframe>
<figcaption>${esc(words)}. <a href="${esc(url)}">Open it full size</a></figcaption></figure>`;

// what a link alone on its line becomes, or null to leave it a link
function embed(url, words, root) {
	let m;
	if (/\.pdf(?:[?#].*)?$/i.test(url)) return pdfCard(url, words, root);
	if ((m = url.match(/^https:\/\/drive\.google\.com\/file\/d\/([\w-]+)/))) return driveFrame(url, words, m[1]);
	if ((m = url.match(/^https:\/\/(?:www\.)?canva\.com\/design\/([\w-]+)\/([\w-]+)/))) return slidesCard(url, words, m);
	let local = url;
	for (const h of SITE_HOSTS) if (url.startsWith('https://' + h)) local = url.slice(('https://' + h).length) || '/';
	if (local.startsWith('/') && !CONTENT.test(local)) return pageFrame(local, words);
	return null;
}

// a small line icon for a box, picked from the words of its heading (the shapes are in theme.css)
function iconFor(words) {
	const w = String(words).toLowerCase();
	if (/read|book|paper/.test(w)) return 'book';
	if (/course|class|study|learn/.test(w)) return 'cap';
	if (/fellow|program|scholar/.test(w)) return 'award';
	if (/event|communit|meetup|conference/.test(w)) return 'people';
	if (/career|advis|mentor|coach/.test(w)) return 'compass';
	if (/research|review|hackathon|sprint/.test(w)) return 'flask';
	return 'star';
}

const STATUS = /^(accepted|attended|invited|live cohort|\d{4}|.*volunteer.*)$/i;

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
		const out = [...part.slice(0, first), html('<div class="cards">')];
		for (let k = first; k < j; k += 2) {
			tags(part[k + 1]);
			const n = (part[k + 1].children || []).length;
			out.push(html(`<section class="card" data-icon="${iconFor(textOf(part[k]))}" data-n="${n}">`), part[k], part[k + 1], html('</section>'));
		}
		out.push(html('</div>'), ...part.slice(j));
		kids.splice(i + 1, part.length, ...out);
		i += out.length;
	}
}

// "SPAR (not accepted)" -> SPAR with a tag; "(accepted, live cohort)" -> two tags
function tags(list) {
	for (const item of list.children || []) {
		const p = (item.children || [])[0];
		if (!p || p.type !== 'paragraph') continue;
		const last = p.children[p.children.length - 1];
		if (!last || last.type !== 'text') continue;
		const m = last.value.match(/^(.*?)\s*\(([^()]+)\)\s*$/s);
		if (!m) continue;
		last.value = m[1];
		const spans = m[2]
			.split(',')
			.map((t) => t.trim())
			.filter(Boolean)
			.map((t) => `<span class="tag${STATUS.test(t) ? ' yes' : ''}">${esc(t)}</span>`)
			.join(' ');
		p.children.push(html(` <span class="tags">${spans}</span>`));
	}
}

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

export default function remarkLetter() {
	return (tree, file) => {
		const fm = file.data?.astro?.frontmatter || {};
		if (!fm.letter) return;
		const root = file.cwd || process.cwd();
		// links alone on their line
		tree.children = tree.children.map((n) => {
			if (n.type !== 'paragraph') return n;
			const kids = n.children.filter((c) => !(c.type === 'text' && !c.value.trim()));
			if (kids.length !== 1 || kids[0].type !== 'link') return n;
			const made = embed(kids[0].url, textOf(kids[0]).trim(), root);
			return made ? html(made) : n;
		});
		grids(tree);
		tree.children.unshift(html('<div class="fellow">'), ...(fm.stamp ? [html(stamp(fm.stamp))] : []));
		tree.children.push(html('</div>'));
	};
}
