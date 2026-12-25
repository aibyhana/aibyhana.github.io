// The site's colour schemes, picked in Settings under "Look". Each has a light and a dark set of colours,
// and the Light, Dark and Auto switch in the footer picks between them. Classic is the one already written
// out in src/styles/theme.css; any other scheme lays its colours over those (see schemeCss below).
// Settings draws its little previews from the same values.

export const SCHEMES = [
	{
		id: 'classic',
		name: 'Classic',
		note: 'White paper, black ink, blue links',
		light: { bg: '#ffffff', surface: '#f4f4f4', surfaceHover: '#ececec', border: '#cfcfcf', borderStrong: '#999999', head: '#000000', text: '#111111', textSoft: '#222222', muted: '#4d4d4d', link: '#0000ee', visited: '#551a8b', accentSoft: '#e4e4e4', codeBg: '#f4f4f4' },
		dark: { bg: '#121212', surface: '#1d1d1d', surfaceHover: '#262626', border: '#3a3a3a', borderStrong: '#5a5a5a', head: '#ffffff', text: '#ececec', textSoft: '#d6d6d6', muted: '#b3b3b3', link: '#a8c7fa', visited: '#d7aefb', accentSoft: '#333333', codeBg: '#1a1a1a' },
	},
	{
		id: 'ink',
		name: 'Ink',
		note: 'Blue-black ink, cool greys, charcoal at night',
		light: { bg: '#ffffff', surface: '#f2f4f7', surfaceHover: '#e8ecf1', border: '#d3d9e1', borderStrong: '#9aa4b2', head: '#0f1724', text: '#1b2431', textSoft: '#2a3442', muted: '#556070', link: '#1f4fd1', visited: '#6a3fb5', accentSoft: '#e3e8ef', codeBg: '#f2f4f7' },
		dark: { bg: '#16181d', surface: '#1e2128', surfaceHover: '#272b33', border: '#363b45', borderStrong: '#555c69', head: '#f3f5f8', text: '#e3e6eb', textSoft: '#cdd2da', muted: '#a3abb8', link: '#a5c3ff', visited: '#d6c2ff', accentSoft: '#2b3039', codeBg: '#1b1e24' },
	},
	{
		id: 'midnight',
		name: 'Midnight',
		note: 'Powder blue by day, midnight blue at night',
		light: { bg: '#f6f9fc', surface: '#e9f0f7', surfaceHover: '#dde7f2', border: '#c5d3e3', borderStrong: '#8ea3bd', head: '#0c1a2e', text: '#14233a', textSoft: '#1f3049', muted: '#4c5d75', link: '#1d5fbf', visited: '#6a45b8', accentSoft: '#dbe5f0', codeBg: '#e9f0f7' },
		dark: { bg: '#0d1526', surface: '#131d33', surfaceHover: '#1a2640', border: '#26355a', borderStrong: '#3d5080', head: '#f0f4fb', text: '#dde5f2', textSoft: '#c6d1e3', muted: '#9aa9c4', link: '#a6c8ff', visited: '#d4bfff', accentSoft: '#1d2a48', codeBg: '#101a2e' },
	},
	{
		id: 'sea',
		name: 'Sea teal',
		note: 'Blue-green greys with teal links',
		light: { bg: '#fbfdfd', surface: '#ecf4f3', surfaceHover: '#e1eeec', border: '#c7dbd8', borderStrong: '#8fb0ac', head: '#0b2725', text: '#12302e', textSoft: '#1d3d3a', muted: '#4a6664', link: '#0b6e66', visited: '#5b4a9a', accentSoft: '#dcebe9', codeBg: '#ecf4f3' },
		dark: { bg: '#0f1a1a', surface: '#172524', surfaceHover: '#1f302f', border: '#2e4442', borderStrong: '#4b6764', head: '#f0fbf9', text: '#dcefec', textSoft: '#c4e0dc', muted: '#93b5b0', link: '#86ecdc', visited: '#cfc3fa', accentSoft: '#22403d', codeBg: '#132120' },
	},
	{
		id: 'sage',
		name: 'Sage',
		note: 'A soft green tint with forest links',
		light: { bg: '#fafbf7', surface: '#eef2ea', surfaceHover: '#e4eadf', border: '#cfd8c8', borderStrong: '#98a68f', head: '#18241a', text: '#1f2b21', textSoft: '#2c392e', muted: '#56635a', link: '#2d6a38', visited: '#6b4f8f', accentSoft: '#e2e9dc', codeBg: '#eef2ea' },
		dark: { bg: '#131814', surface: '#1b221c', surfaceHover: '#232c24', border: '#334035', borderStrong: '#536455', head: '#f1f6f0', text: '#e1e9e1', textSoft: '#cad6ca', muted: '#9fb09f', link: '#aee6b8', visited: '#dccaf5', accentSoft: '#263428', codeBg: '#171d18' },
	},
	{
		id: 'sepia',
		name: 'Sepia',
		note: 'Old paper and brown ink, easy on the eyes',
		light: { bg: '#f7f1e3', surface: '#efe6d2', surfaceHover: '#e7dcc4', border: '#d6c8aa', borderStrong: '#a8956e', head: '#2a2015', text: '#33281c', textSoft: '#3f3326', muted: '#6b5b45', link: '#8b4513', visited: '#6d3f7a', accentSoft: '#e6dbc2', codeBg: '#efe6d2' },
		dark: { bg: '#1c1812', surface: '#25201a', surfaceHover: '#2e2820', border: '#3f3629', borderStrong: '#615440', head: '#f6ecdc', text: '#e8dcc8', textSoft: '#d6c8b0', muted: '#b0a088', link: '#f2c48f', visited: '#e3c1ee', accentSoft: '#352d22', codeBg: '#211c16' },
	},
	{
		id: 'dracula',
		name: 'Dracula',
		note: 'The Dracula colours at night, Alucard by day',
		light: { bg: '#fffbeb', surface: '#f5f0dc', surfaceHover: '#ede6cc', border: '#dcd3b3', borderStrong: '#a89f80', head: '#1f1f1f', text: '#1f1f1f', textSoft: '#2e2e2e', muted: '#5d5874', link: '#644ac9', visited: '#a3144d', accentSoft: '#ece5cc', codeBg: '#f5f0dc' },
		dark: { bg: '#282a36', surface: '#21222c', surfaceHover: '#343746', border: '#44475a', borderStrong: '#6272a4', head: '#f8f8f2', text: '#f8f8f2', textSoft: '#e6e6df', muted: '#a4abd0', link: '#d4b6ff', visited: '#ff9bd6', accentSoft: '#343746', codeBg: '#21222c' },
	},
];

export const schemeById = (id) => SCHEMES.find((s) => s.id === id) || SCHEMES[0];

// the CSS that lays a scheme's colours over the Classic ones in theme.css; empty for Classic.
// html:root is a little stronger than theme.css's :root[data-theme=...], so it wins wherever it sits.
export function schemeCss(id) {
	const s = schemeById(id);
	if (s.id === 'classic') return '';
	const vars = (c) =>
		[
			['--hn-bg', c.bg],
			['--hn-surface', c.surface],
			['--hn-surface-hover', c.surfaceHover],
			['--hn-border', c.border],
			['--hn-border-strong', c.borderStrong],
			['--hn-head', c.head],
			['--hn-text', c.text],
			['--hn-text-soft', c.textSoft],
			['--hn-muted', c.muted],
			['--hn-link', c.link],
			['--hn-visited', c.visited],
			['--hn-accent-soft', c.accentSoft],
			['--hn-code-bg', c.codeBg],
			['--hn-green', c.text],
			['--hn-amber', c.text],
			['--hn-red', c.text],
			['--sl-color-gray-1', c.text],
			['--sl-color-gray-2', c.textSoft],
			['--sl-color-gray-3', c.muted],
			['--sl-color-gray-4', c.borderStrong],
			['--sl-color-gray-5', c.border],
			['--sl-color-gray-6', c.surfaceHover],
			['--sl-color-gray-7', c.surface],
			['--sl-color-accent-low', c.accentSoft],
			['--sl-color-accent', c.head],
			['--sl-color-accent-high', c.head],
		]
			.map(([k, v]) => `${k}:${v};`)
			.join('');
	return `html:root:not([data-theme='dark']){${vars(s.light)}}html:root[data-theme='dark']{${vars(s.dark)}}`;
}
