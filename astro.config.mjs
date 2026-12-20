// The site: Astro with Starlight, the documentation theme. The sidebar is built from the notes'
// topics (src/lib/content.mjs), so a new note or topic shows up there without touching this file.
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import remarkBreaks from 'remark-breaks';
import rehypeKatex from 'rehype-katex';
import remarkNotes from './src/lib/remark-notes.mjs';
import { site, sidebar, redirects, noteIndex } from './src/lib/content.mjs';

// a link in Settings gets the matching icon in the top bar
const ICONS = [
	[/linkedin\./, 'linkedin'], [/github\./, 'github'], [/(twitter|x)\.com/, 'x.com'], [/bsky\./, 'blueSky'],
	[/^mailto:/, 'email'], [/scholar\.google|orcid|arxiv|semanticscholar/, 'open-book'],
];
const social = (site.links || []).map((l) => ({
	icon: (ICONS.find(([re]) => re.test(l.url)) || [, 'external'])[1],
	label: l.label,
	href: l.url,
}));

const keep = site.keepOut || {};
const head = [
	// Google: no snippets and no AI Overviews from these pages. Bing: no cached copy, no Copilot answers.
	...(keep.google ? [{ tag: 'meta', attrs: { name: 'googlebot', content: 'nosnippet' } }] : []),
	...(keep.bing ? [{ tag: 'meta', attrs: { name: 'bingbot', content: 'noarchive' } }] : []),
];

export default defineConfig({
	site: site.url,
	trailingSlash: 'always',
	redirects,
	markdown: {
		processor: unified({
			// remark-breaks: a line break typed in a note shows as one, as it did on the old site
			remarkPlugins: [remarkMath, remarkBreaks, [remarkNotes, { noteIndex }]],
			rehypePlugins: [rehypeKatex],
		}),
	},
	integrations: [
		starlight({
			title: site.title,
			description: site.headline,
			favicon: '/favicon.svg',
			social,
			sidebar,
			head,
			routeMiddleware: './src/routeData.ts',
			customCss: ['@fontsource-variable/nunito', 'katex/dist/katex.min.css', './src/styles/theme.css'],
			components: {
				PageTitle: './src/components/PageTitle.astro',
				MarkdownContent: './src/components/MarkdownContent.astro',
				Sidebar: './src/components/Sidebar.astro',
			},
			tableOfContents: { minHeadingLevel: 2, maxHeadingLevel: 3 },
			lastUpdated: false,
			credits: false,
			expressiveCode: {
				themes: ['dracula', 'github-light'],
				// long lines fold under themselves instead of scrolling sideways
				defaultProps: { wrap: true },
				styleOverrides: {
					borderRadius: '0.5rem',
					codeFontSize: '0.8125rem',
					frames: { editorActiveTabIndicatorTopColor: 'var(--sl-color-accent)' },
				},
			},
		}),
	],
});
