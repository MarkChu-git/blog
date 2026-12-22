# blog

A personal site for writing: posts, series of posts on one subject, short notes and docs, with full-text search, an RSS feed and a three-column reading view. Built on [EmDash](https://github.com/emdash-cms/emdash) (a CMS with a full admin UI) and [Astro](https://astro.build), rendered with React, [Astryx](https://www.npmjs.com/package/@astryxdesign/core) and StyleX, and deployed to Cloudflare Workers with D1 and R2.

It started as a fork of the [EmDash blog template for Cloudflare](https://github.com/emdash-cms/templates/tree/main/blog-cloudflare); the theme, UI, tests and tooling are this repository's own.

## What is in it

- **Content:** posts (with series, categories and tags), notes, docs (sectioned, with prev/next) and static pages, all server-rendered from the EmDash database. Content is edited in the admin UI at `/_emdash/admin`.
- **Reading:** the article page opens with its picture, if it has one, then has a meta column, a 680px body and a scroll-spying outline from 1100px up; code blocks have copy buttons; images zoom; selecting a passage offers a link straight to it.
- **Pictures:** upload a _Featured Image_ to a post and it shows beside the title in lists and under the title on its page. Without one there is none.
- **Navigation:** `/search` (works without JavaScript), a ⌘K command palette, RSS at `/rss.xml`, an archive by year and month, light/dark/system theme, single-key shortcuts (`?` lists them).
- **Two languages:** English, and Chinese under `/zh`: posts, notes, docs, tags, menus and the interface, with a switch in the masthead, a feed for each and `hreflang`. The title and introduction of each list are entries of Pages with the slug of the list (`posts`, `notes`, `series`, `docs`), and `home` holds the sentence on the home page. Translate an entry in the admin with "Translate"; what has no translation stays in its own language.
- **Look:** a precise, Linear-like finish (near-neutral canvas, hairlines, light from above, one accent colour), defined once in the Astryx theme `src/ui/theme/cat.ts`. The home page has a wall of keys, rendered with real lights and shadows (WebGL, `src/scripts/wall/`; plain CSS without a graphics card), with a painted cat in it that can be pulled out and thrown.
- **Quality gates:** Oxlint and Oxfmt, strict TypeScript with no JavaScript files, unit, component, property, worker, e2e, accessibility, visual and resilience tests, Lighthouse and bundle budgets, Semgrep and CodeQL, all run in CI. See [AGENTS.md](AGENTS.md) for the full table.

## Quick start

You need [Bun](https://bun.sh) (the version is pinned in `package.json`).

```bash
bun install
bun run dev
```

Open <http://localhost:4321>. On the first request EmDash runs its migrations and applies the schema, taxonomies and menu from `seed/seed.json`. Then open <http://localhost:4321/_emdash/admin>: a setup wizard asks for the site title and tagline and whether to start with the sample content (the posts, notes, docs and projects in the seed) or empty, and you create your account. **Do this before anyone else can.** (`bun run seed:local` skips the wizard for local development and the tests: it creates a throwaway dev admin and always loads the sample content.) Local data lives in `.cloudflare/state` and is ignored by git.

## Make it yours

1. **Names:** the Worker, database and bucket names are in [`cloudflare.config.ts`](cloudflare.config.ts), and so is the domain (`domains`: put yours there, or take the line out to use the address at workers.dev); the `name` in `package.json` must match the Worker's (a test fails when they drift). The title and tagline shown before the CMS has settings, and the footer credit, are in [`src/site.config.ts`](src/site.config.ts).
2. **Content:** replace `seed/seed.json` with your own collections and entries, or delete the demo content in the admin. Site title, tagline, logo and menu are settings in the admin. If you replace the seed, follow [`tests/README.md`](tests/README.md) so the tests know your content.
3. **Look:** change colours, type, radius and motion in `src/ui/theme/cat.ts`, then run `bun run theme:build`. Fonts are set in `astro.config.ts`. The cat is `public/favicon.png`: put your own picture there and take the accent (and the `--nose-*` colours in `src/styles/global.css`) from it. Do not hand-edit the generated `cat.css`, `cat.js` or `cat.d.ts`.
4. **Languages:** the words of the interface are in `src/i18n/`, the Chinese tagline in `src/site.config.ts`.
5. **Header and identity:** the masthead shows the site title with the logo from the admin settings, or the cat. Copy is written in the first person; keep it that way or change `src/ui/home`.
6. **Remove what you do not want:** the React Bits components (the article outline and the border glow) are third-party code under a restrictive licence, see [Licence](#licence).

## Deploy

```bash
bun run deploy
```

That builds the site and runs `cf deploy --prebuilt`, which provisions the D1 database and R2 bucket that `cloudflare.config.ts` declares. Authenticate first with the `cf` CLI (`bunx cf auth login`), or set `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The first visit to `/_emdash/admin` on the new site runs the setup wizard, so open it straight away and create your admin account. Public pages send HSTS with `includeSubDomains`; if other subdomains of your domain are not https-only, change it in `src/utils/security-headers.ts`.

To deploy from CI on every push to `main`, set the repository variables `DEPLOY_ENABLED=true` and `SITE_URL`, and the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The `deploy` job in `.github/workflows/ci.yml` stays off until they exist.

## Commands

| Command                             | What it does                                                                                |
| ----------------------------------- | ------------------------------------------------------------------------------------------- |
| `bun run dev`                       | Astro dev server                                                                            |
| `bun run build` / `bun run preview` | production build / preview of it                                                            |
| `bun run seed:local`                | seed the local database (needed once before e2e on a fresh checkout)                        |
| `bun run test`                      | Vitest: unit, component, property, schema, worker, tooling                                  |
| `bun run test:e2e`                  | Playwright against a running `preview` (also `test:aria`, `test:visual`, `test:resilience`) |
| `bun run lint` / `bun run fmt`      | Oxlint + Oxfmt                                                                              |
| `bun run typecheck`                 | `astro check`, kept at 0 errors                                                             |
| `bun run ci`                        | the fast checks CI runs                                                                     |

More in [AGENTS.md](AGENTS.md), which is also the instruction file for coding agents; `CLAUDE.md` is a symlink to it. Contribution workflow: [.github/CONTRIBUTING.md](.github/CONTRIBUTING.md).

## Layout

| Path                                         | What lives there                                                              |
| -------------------------------------------- | ----------------------------------------------------------------------------- |
| `src/pages/`                                 | thin Astro shells: fetch content, set cache hints, render one React component |
| `src/ui/`                                    | React, Astryx and StyleX; `theme/` holds the design tokens                    |
| `src/worker.ts`                              | the Cloudflare Worker entry: method guard and security headers                |
| `src/components/`, `plugins/blog-blocks/`    | Astro-only renderers: Portable Text, code, callouts                           |
| `seed/seed.json`                             | schema and demo content                                                       |
| `src/site.config.ts`, `cloudflare.config.ts` | fallback title and footer credit; Cloudflare names and bindings               |
| `tests/`                                     | every suite, see [`tests/README.md`](tests/README.md)                         |

## Licence

The code in this repository is licensed under the [Apache License 2.0](LICENSE) (see also [NOTICE](NOTICE)).

**Not everything here is Apache-2.0.** `src/ui/vendor/reactbits/` contains four components from [React Bits](https://reactbits.dev) under MIT + Commons Clause: you may use them in a site, but not redistribute them on their own, in a bundle or as a port. [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) says what that means and how to remove them.
