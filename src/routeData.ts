// Page data Starlight builds for each page, adjusted before the page is drawn.
import { defineRouteMiddleware } from '@astrojs/starlight/route-data';

export const onRequest = defineRouteMiddleware((context) => {
	const route = context.locals.starlightRoute;
	// a page with no headings gets no "On this page" column, so its text can use the room
	if (route.toc && route.toc.items.length <= 1) route.toc = undefined;
	// Previous and Next stay inside a section: from note to note, from project to project.
	// Home, About and the lists have none.
	const section = ['/notes/', '/research/'].find((s) => context.url.pathname.startsWith(s) && context.url.pathname !== s);
	const same = (link?: { href: string }) => (section && link && link.href.startsWith(section) && link.href !== section ? link : undefined);
	route.pagination = { prev: same(route.pagination.prev), next: same(route.pagination.next) };
});
