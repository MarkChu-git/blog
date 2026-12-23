# The blog on Payload: an experiment

Payload 4 (beta) on TanStack Start, in one Worker with the site's own pages. The Astro site in the
parent folder is what is deployed; nothing here touches it, its database or its bucket.

The pages are the React components, scripts, styles and pictures of the parent folder (`../src`).
New here are only the content model (`src/collections`), the queries (`src/site/content.ts`), a
bridge from Payload's rich text to the form the site already reads (`src/site/portable.ts`) and the
renderers that were Astro components (`src/site/Prose.tsx`).

## Running it

Payload needs Node 24.22.3 or later. Install the parent folder first, whose packages are used.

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
  published by itself. Address, date, picture, series, category and tags are shared: they change for
  both languages when either is published.
- **Who reads what.** The API gives posts, notes and pages to whoever is signed in and to nobody
  else (`src/collections/access.ts` says why). The site's pages ask for what is published by
  themselves (`src/site/content.ts`), so every query there has to say so.
- **Two tabs.** The last save would win, and Payload's own warning is off where saving is automatic.
  So a save takes a numbered turn first (`src/collections/turn.ts`), and one from a tab that has not
  seen the last text is refused. A script or the restoring of a version is not asked. The rule is
  checked and proved in the parent's `tests/model`, and in a browser in `tests/payload`.
- **What is not saved** is said beside the publish button for as long as it is so, and leaving asks
  first (`src/admin/SaveState.tsx`).
- **The address** of a post follows its English title until it is published
  (`src/collections/address.ts`). Without one it cannot be published: a Chinese title gives none.
- **The Worker's entry** is `src/server.tsx`: it sends a page whole, or an error when a part of it
  could not be made.
- **Live preview.** The admin shows the real page beside the editor (`src/site/preview.ts`).
- `src/app/_payload/importMap.js` is generated and not committed: the repository has no JavaScript.

## Changing the collections

`bun run payload migrate:create <name>`, then read what it made before anything else.

**A migration that drops a table deletes content on D1**, and still ends with "Done". SQLite cannot
change much of a table in place, so the generated code makes a new one, copies the rows and drops the
old one with foreign keys switched off; D1 ignores that switch, and everything that refers to the
table is emptied. Making `alt` of Media optional took the picture off every post; making the cover of
a series required deleted the names of all series. `tests/unit/payload-migrations.test.ts` stops such
a migration. If it cannot be avoided (a new field is always fine, and a `validate` function does what
`required` does without touching the table), write it by hand, try it on an export of the real
database, compare the counts of rows, and say so in a comment (`tried on a copy: ...`).

There are no transactions either: a migration that fails stops half way. Before one runs on real
content, note a bookmark (`wrangler d1 time-travel info blog-payload`) to go back to.

Betas of Payload promise each other nothing. Move all of its packages together, read the release
notes, and treat it as a change of the collections.

## Putting it on Cloudflare

Not done yet, so these steps are untried from the third on. It needs the paid plan of Workers: a page
takes more than the 10 ms of the free one. Stay in this folder: the `deploy` script of
the parent publishes the real blog.

```bash
bunx wrangler d1 create blog-payload          # its id goes into wrangler.jsonc
bunx wrangler r2 bucket create blog-payload
echo "PAYLOAD_SECRET=$(openssl rand -hex 32)" > .dev.vars   # keep a copy
bun run build
bun run remote:migrate
bun run remote:seed                           # only for the demo content
# The owner, before there is an address: until there is a user, whoever opens /admin becomes it.
NODE_ENV=production PAYLOAD_CLOUDFLARE_REMOTE=true bun run payload createDocuments --slug users \
  --documents '[{"data":{"email":"...","password":"..."}}]'
bunx wrangler deploy --secrets-file .dev.vars --var SITE_URL:https://...
```

`SITE_URL` is the address of the site. With it the session's cookie is sent over https only, and
nothing but that address may act for whoever is signed in. If the first migration fails half way,
delete the new database and make it again.

## Not here yet

Docs, archive, search, category and tag pages, RSS, share cards, comments, resized pictures,
scheduled publishing, looking up links when an entry is saved, the page cache and its clearing, the
security headers, structured data, redirects from an address that was changed, and the smaller
stylesheet (`config/astryx-css.ts`). There is one kind of user, who may do everything. None of the
parent's browser tests run against it.

`database_id` in `wrangler.jsonc` is a placeholder: it has not been deployed.
