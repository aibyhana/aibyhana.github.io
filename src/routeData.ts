// Page data Starlight builds for each page, adjusted before the page is drawn.
import { defineRouteMiddleware } from '@astrojs/starlight/route-data';

export const onRequest = defineRouteMiddleware((context) => {
	const route = context.locals.starlightRoute;
	// a page with no headings gets no "On this page" column, so its text can use the room
	if (route.toc && route.toc.items.length <= 1) route.toc = undefined;
});
