# The blog on Payload: an experiment

Payload 4 (beta) on TanStack Start, in one Worker with the site's own pages. The Astro site in the
parent folder is what is deployed; nothing here touches it, its database or its bucket.

The pages are the React components, scripts, styles and pictures of the parent folder (`../src`).
New here are only the content model (`src/collections`), the queries (`src/site/content.ts`), a
bridge from Payload's rich text to the form the site already reads (`src/site/portable.ts`) and the
renderers that were Astro components (`src/site/Prose.tsx`).

## Running it

Payload needs Node 24.22 or later. Install the parent folder first, whose packages are used.

```bash
bun install && cd payload && bun install
cp .dev.vars.example .dev.vars   # and set PAYLOAD_SECRET
bun run payload generate:importmap
bun run payload migrate          # the local database
bun run seed                     # the demo content; fetches its pictures
bun run build && bun run preview
```

`bun run dev` works too; its first request takes a minute or two while Vite prepares Payload. The
admin is at `/admin`, and the first visit creates the user. Stop the server before running a
`payload` command: both open the same SQLite file.

## How it is put together

- **No React on the site's pages.** `src/app/__root.tsx` leaves out TanStack's `HeadContent` and
  `Scripts`, and `src/client.tsx` loads React for the admin only.
- **One entry, two languages.** Title, text and excerpt are localized fields, and each language is
  published by itself. The address is shared.
- **Live preview.** The admin shows the real page beside the editor (`src/site/preview.ts`).
- `src/app/_payload/importMap.js` is generated and not committed: the repository has no JavaScript.

## Not here yet

Docs, archive, search, category and tag pages, RSS, share cards, comments, resized pictures,
scheduled publishing, looking up links when an entry is saved, the page cache and its clearing, the
security headers, and the smaller stylesheet (`config/astryx-css.ts`). None of the parent's browser
tests run against it.

`database_id` in `wrangler.jsonc` is a placeholder: it has not been deployed.
