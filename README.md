# Hana's Notes

The site at https://aibyhana.github.io: notes on what I learn, my research, and an About page.
It is built with [Astro](https://astro.build) and [Starlight](https://starlight.astro.build). Starlight reads the notes and runs the search; the layout and the look are the site's own.

## Writing

Open `/settings/` on the site and sign in with a GitHub token (the page explains how to make one).
Every save there is one commit to this repo. GitHub then builds the site again, which takes about a minute.

The files can also be edited by hand:

| What | Where |
| --- | --- |
| Notes | `src/content/docs/notes/<name>.md` |
| Research projects | `src/content/docs/research/<name>.md` |
| About page | `src/content/docs/about.md` |
| Home page words, figure, open questions, the sidebar card, links, crawler switches | `src/data/site.json` |
| Pictures | `public/images/` |

A note starts like this:

```md
---
title: Two Sum
date: 2026-12-14
topic: Code puzzles/neetcode-250
status: settled
---
```

`topic` puts the note in the sidebar: `Code puzzles/neetcode-250` is the folder neetcode-250 inside Code puzzles.
`status` is `seed`, `growing` or `settled`. `draft: true` keeps a note off the site.

A line break in a note shows as a line break. Besides plain Markdown, a note can use:

- `[[Another note]]` or `[[Another note|other words]]` to link to a note. The note linked to lists it under "Linked from".
- `> [!TIP] Title` (or NOTE, WARNING, DANGER) for a box.
- `::: details Title` up to a line `:::` for a part that opens on a click.
- `$O(n)$` and `$$ ... $$` for formulas.
- ```` ```python solution.py ```` for a code block with its file name on top.
- A line `: Caption` right under a table for its caption.

## Running it on a computer

```sh
npm install
npm run dev     # http://localhost:4321
npm run build   # the finished site, in dist/
```

## How it fits together

- `astro.config.mjs`: the site's settings. The sidebar comes from the notes' topics (`src/lib/content.mjs`).
- `src/lib/remark-notes.mjs`: the Markdown extras listed above.
- `src/components/`: the page layout (PageFrame), the sidebar, the top of each page, the note tree and tables, the research list, the "Linked from" list, Previous and Next.
- `src/pages/`: the home page (with the lab log, read from the commit history), Notes, Research, Settings and robots.txt. Every other page comes from `src/content/docs`.
- `src/settings/`: the Settings editor.
- `.github/workflows/deploy.yml`: builds and publishes the site after every change on `main`.
