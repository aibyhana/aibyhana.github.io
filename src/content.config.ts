// Every page of the site is a Markdown file in src/content/docs:
//   notes/<name>.md     a note. Its topic decides where it sits in the sidebar.
//   research/<name>.md  a research project.
//   about.md            the About page.
//   fellowships.md      the page for AI safety fellowship reviewers, written like a letter.
// Settings (/settings/) writes these files. They can also be edited by hand.
import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { docsLoader } from '@astrojs/starlight/loaders';
import { docsSchema } from '@astrojs/starlight/schema';

export const collections = {
	docs: defineCollection({
		loader: docsLoader(),
		schema: docsSchema({
			extend: z.object({
				// notes
				date: z.coerce.date().optional(),
				topic: z.string().optional(), // "Code puzzles/neetcode-250": a topic and a subtopic
				status: z.enum(['seed', 'growing', 'settled']).optional(),
				// research
				where: z.string().optional(),
				facts: z.array(z.object({ label: z.string(), value: z.string() })).optional(),
				// a picture beside the text (the About page has Hana's photo)
				photo: z.string().optional(),
				// a page written like a letter (the fellowship page): links alone on a line show what they link to,
				// and a stamp with these words sits in the corner (src/lib/remark-letter.mjs)
				letter: z.boolean().optional(),
				stamp: z.string().optional(),
			}),
		}),
	}),
};
