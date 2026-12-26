// The site: Astro with Starlight. Starlight reads the notes and builds search; the look and the layout
// are the site's own (src/components and src/styles/theme.css). The sidebar order used for Previous
// and Next comes from the notes' topics (src/lib/content.mjs).
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import remarkBreaks from 'remark-breaks';
import rehypeKatex from 'rehype-katex';
import remarkNotes from './src/lib/remark-notes.mjs';
import remarkLetter from './src/lib/remark-letter.mjs';
import { site, sidebar, redirects, noteIndex } from './src/lib/content.mjs';

const keep = site.keepOut || {};
const head = [
	// Google: no snippets and no AI Overviews from these pages. Bing: no cached copy, no Copilot answers.
	...(keep.google ? [{ tag: 'meta', attrs: { name: 'googlebot', content: 'nosnippet' } }] : []),
	...(keep.bing ? [{ tag: 'meta', attrs: { name: 'bingbot', content: 'noarchive' } }] : []),
];

export default defineConfig({
	// a page starts loading when a link to it is hovered or touched, so clicking feels instant
	prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
	site: site.url,
	trailingSlash: 'always',
	redirects,
	markdown: {
		processor: unified({
			// remark-breaks: a line break typed in a note shows as one, as it did on the old site
			remarkPlugins: [remarkMath, remarkBreaks, [remarkNotes, { noteIndex }], remarkLetter],
			rehypePlugins: [rehypeKatex],
		}),
	},
	integrations: [
		starlight({
			title: site.title,
			description: site.headline,
			favicon: '/favicon.svg',
			sidebar,
			head,
			routeMiddleware: './src/routeData.ts',
			customCss: [
				// Georgia's free look-alike, for phones and computers that have no Georgia
				'@fontsource/gelasio/400.css',
				'@fontsource/gelasio/400-italic.css',
				'@fontsource/gelasio/700.css',
				'@fontsource/gelasio/700-italic.css',
				'@fontsource-variable/jetbrains-mono',
				'katex/dist/katex.min.css',
				'./src/styles/theme.css',
			],
			components: {
				Head: './src/components/Head.astro',
				PageFrame: './src/components/PageFrame.astro',
				TwoColumnContent: './src/components/TwoColumnContent.astro',
				ContentPanel: './src/components/ContentPanel.astro',
				Sidebar: './src/components/Sidebar.astro',
				PageTitle: './src/components/PageTitle.astro',
				MarkdownContent: './src/components/MarkdownContent.astro',
				Footer: './src/components/Footer.astro',
			},
			tableOfContents: { minHeadingLevel: 2, maxHeadingLevel: 3 },
			lastUpdated: false,
			credits: false,
			expressiveCode: {
				// quiet code colours; long lines fold under themselves instead of scrolling sideways
				themes: ['github-dark-dimmed', 'github-light'],
				useStarlightDarkModeSwitch: true,
				defaultProps: { wrap: true },
				styleOverrides: {
					borderRadius: '0',
					borderColor: 'var(--hn-border)',
					codeBackground: 'var(--hn-code-bg)',
					codeFontFamily: 'var(--sl-font-mono)',
					uiFontFamily: 'var(--sl-font)',
					codeFontSize: '0.9375rem',
					uiFontSize: '0.9375rem',
					frames: {
						shadowColor: 'transparent',
						editorTabBarBackground: 'var(--hn-surface)',
						editorActiveTabBackground: 'var(--hn-code-bg)',
						editorActiveTabForeground: 'var(--hn-text)',
						editorActiveTabIndicatorTopColor: 'transparent',
						editorActiveTabIndicatorBottomColor: 'transparent',
						editorTabBarBorderBottomColor: 'var(--hn-border)',
						terminalTitlebarBackground: 'var(--hn-surface)',
						terminalBackground: 'var(--hn-code-bg)',
					},
				},
			},
		}),
	],
});
