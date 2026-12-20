// robots.txt: who is asked to stay out. A request: the large AI companies follow it for the crawlers they name.
// The switches are in Settings, under "Home and About". Names checked against the companies' own pages in November 2026.
import site from '../data/site.json';

// crawlers that collect text to train AI models (Google-Extended and Applebot-Extended tell Google and Apple
// not to train on what their search crawlers read)
const TRAINING = ['GPTBot', 'ClaudeBot', 'Google-Extended', 'Applebot-Extended', 'meta-externalagent', 'Amazonbot', 'MistralAI-Training', 'CCBot', 'AI2Bot', 'Bytespider', 'cohere-ai', 'cohere-training-data-crawler'];
// crawlers that build the index an AI search answers from
const SEARCH = ['OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot', 'meta-webindexer', 'Amzn-SearchBot', 'MistralAI-Index', 'YouBot'];

export function GET() {
	const keep = { training: true, search: true, ...site.keepOut };
	const group = (why, names) => '# ' + why + '\n' + names.map((n) => 'User-agent: ' + n).join('\n') + '\nDisallow: /\n\n';
	const text =
		'# Who may read this site.\n# People, search engines, and assistants that open a page because a person asked for it are welcome.\n\n' +
		(keep.training ? group('Crawlers that collect text to train AI models: please stay out.', TRAINING) : '') +
		(keep.search ? group('Crawlers that build an index for AI search: please stay out.', SEARCH) : '') +
		'User-agent: *\nDisallow: /settings/\nAllow: /\n\nSitemap: ' + new URL('sitemap-index.xml', site.url) + '\n';
	return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
