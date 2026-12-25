// The site's service worker. Browsers may keep a page of the site for up to ten minutes (GitHub Pages
// asks for that), so a change published from Settings could stay hidden that long. This asks GitHub on
// each visit whether a page has changed. When it hasn't, GitHub answers in a few bytes and the copy is used.
// Everything else (pictures, styles, scripts, fonts) loads as usual.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
	const req = event.request;
	if (req.method !== 'GET') return;
	const url = new URL(req.url);
	if (url.origin !== self.location.origin) return;
	const page = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
	if (!page && url.pathname !== '/build.json' && !url.pathname.startsWith('/pagefind/')) return;
	event.respondWith(
		(async () => {
			try {
				const res = await fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' });
				// a page that moved (/notes to /notes/): let the browser follow it itself
				return res.redirected ? Response.redirect(res.url, 302) : res;
			} catch {
				return fetch(req);
			}
		})()
	);
});
