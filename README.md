# blog

A personal site for writing: posts, series of posts on one subject, short notes and docs, with search, an RSS feed and a three-column reading view. The texts are written in [Inkstone](https://inkstone.tuuhub.com); this repository is the site they are shown on, made with [Astro](https://astro.build), React, [Astryx](https://www.npmjs.com/package/@astryxdesign/core) and StyleX, and deployed to Cloudflare Workers. The site stores nothing: it asks Inkstone, and Cloudflare keeps its pages until something is published.

## What is in it

- **Content:** posts (with series, categories and tags), notes, docs (sectioned, with prev/next) and static pages, all server-rendered from three spaces in Inkstone. A draft can be seen on the site itself, in a frame beside what you write.
- **Reading:** the article page opens with its picture, if it has one, then has a meta column, a 680px body and a scroll-spying outline from 1100px up; code blocks have copy buttons; images zoom; selecting a passage offers a link straight to it.
- **Pictures:** give a post a share image in Inkstone and it shows beside the title in lists and under the title on its page. Without one there is none.
- **Navigation:** `/search` (works without JavaScript), a ⌘K command palette, RSS at `/rss.xml`, an archive by year and month, light/dark/system theme, single-key shortcuts (`?` lists them).
- **Two languages:** English, and Chinese under `/zh`: posts, notes, docs, tags and the interface, with a switch in the masthead, a feed for each and `hreflang`. The title and introduction of each list are pages in Inkstone with the slug of the list (`posts`, `notes`, `series`, `docs`), and `home` holds the sentence on the home page. A translation is another language of the same entry; what has none stays in its own language.
- **Look:** a precise, Linear-like finish (near-neutral canvas, hairlines, light from above, one accent colour), defined once in the Astryx theme `src/ui/theme/cat.ts`. The home page has a wall of keys, rendered with real lights and shadows (WebGL, `src/scripts/wall/`; plain CSS without a graphics card), with a painted cat in it that can be pulled out and thrown.
- **Quality gates:** Oxlint and Oxfmt, strict TypeScript with no JavaScript files, unit, component, property, worker, e2e, accessibility, visual and resilience tests, Lighthouse and bundle budgets, Semgrep and CodeQL, all run in CI. See [AGENTS.md](AGENTS.md) for the full table.

## Quick start

You need [Bun](https://bun.sh) (the version is pinned in `package.json`).

```bash
bun install
bun run demo    # an Inkstone on this computer, with the texts of demo/ in it
bun run dev     # the site, in a second terminal
```

Open <http://localhost:4321>. The local Inkstone is made anew from [`demo/`](demo) each time it starts, so change a file there and start it again; its data is in `.inkstone/` and its keys are in `.dev.vars`, both ignored by git. To work with the texts of a real Inkstone instead, put its site keys into `.dev.vars` and start with `INKSTONE_URL=https://your-inkstone bun run dev`.

## Make it yours

1. **Names:** the name of the Worker and the domain are in [`cloudflare.config.ts`](cloudflare.config.ts) (`domains`: put yours there, or take the line out to use the address at workers.dev). The title, the sentence under it, the menu and the address of your Inkstone are in [`src/site.config.ts`](src/site.config.ts). Give `package.json` the name of the Worker.
2. **Content:** write it in Inkstone. What the three spaces need there (addresses, the fields for series and category, the sort order) is in [`scripts/spaces.ts`](scripts/spaces.ts), and [Deploy](#deploy) sets it up.
3. **Look:** change colours, type, radius and motion in `src/ui/theme/cat.ts`, then run `bun run theme:build`. Fonts are set in `astro.config.ts`. The cat is `public/favicon.png`: put your own picture there and take the accent (and the `--nose-*` colours in `src/styles/global.css`) from it. Do not hand-edit the generated `cat.css`, `cat.js` or `cat.d.ts`.
4. **Languages:** the words of the interface are in `src/i18n/`, the tagline of each in `src/site.config.ts`.
5. **Header and identity:** the masthead shows the cat. Copy is written in the first person; keep it that way or change `src/ui/home`.
6. **Remove what you do not want:** the React Bits components (the article outline and the border glow) are third-party code under a restrictive licence, see [Licence](#licence).

## Deploy

The site needs an Inkstone that is on the web, and a key for each of its three spaces, before it can be deployed.

1. **Inkstone:** have one running ([how to](https://github.com/TuuHub/inkstone)), put its address into `src/site.config.ts`, and make an access key in it that may publish.
2. **The site's keys:** sign in to Cloudflare (`bunx wrangler login` for the keys and `bunx cf auth login` for the deploy, or `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` for both), then run

   ```bash
   INKSTONE_ACCESS_KEY=… bun scripts/setup-inkstone.ts https://your-site
   ```

   It makes the spaces, tells them where the site is and which address to call when something is published, and gives the keys to the Worker as secrets without showing them. Delete the access key afterwards.

3. **The site:** `bun run deploy` builds it and runs `cf deploy --prebuilt`. Without the three secrets the deploy is refused.
4. **Watching it** (Better Stack, UptimeRobot and the like): `/api/health` answers 200 when every space of Inkstone can be read and 503 when one cannot. Watch `/` as well: Cloudflare can go on showing pages while Inkstone is away. Inkstone has a `/health` of its own.

Public pages send HSTS with `includeSubDomains`; if other subdomains of your domain are not https-only, change it in `src/utils/security-headers.ts`.

To deploy from CI on every push to `main`, set the repository variables `DEPLOY_ENABLED=true` and `SITE_URL`, and the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The `deploy` job in `.github/workflows/ci.yml` stays off until they exist.

## Commands

| Command                             | What it does                                                                                |
| ----------------------------------- | ------------------------------------------------------------------------------------------- |
| `bun run demo`                      | a local Inkstone with the texts of `demo/`; leave it running                                |
| `bun run dev`                       | Astro dev server                                                                            |
| `bun run build` / `bun run preview` | production build / preview of it                                                            |
| `bun run build:demo`                | a build that asks the local Inkstone; the browser tests need it                             |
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
| `src/inkstone/`                              | everything that is asked of Inkstone, and what the site makes of it           |
| `src/components/`                            | Astro-only renderers: the pieces of a text, code, callouts, links             |
| `demo/`                                      | texts in Markdown for the local Inkstone and the tests                        |
| `scripts/spaces.ts`                          | what the site needs to find in Inkstone                                       |
| `src/site.config.ts`, `cloudflare.config.ts` | title, menu, footer credit and the address of Inkstone; the Worker            |
| `tests/`                                     | every suite, see [`tests/README.md`](tests/README.md)                         |

## Licence

The code in this repository is licensed under the [Apache License 2.0](LICENSE) (see also [NOTICE](NOTICE)).

**Not everything here is Apache-2.0.** `src/ui/vendor/reactbits/` contains two components from [React Bits](https://reactbits.dev) under MIT + Commons Clause: you may use them in a site, but not redistribute them on their own, in a bundle or as a port. [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) says what that means and how to remove them.
