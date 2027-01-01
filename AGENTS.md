This is a personal site whose texts are written in [Inkstone](https://github.com/TuuHub/inkstone) and shown here: Astro pages are thin shells around a UI in **React + Astryx + StyleX**. Deployed to Cloudflare Workers. It stores nothing itself.

## Commands

```bash
bun run demo          # A local Inkstone with the texts of demo/ in it; leave it running, and start it again after changing them
bun run dev           # Start the Astro dev server (asks the local Inkstone, or INKSTONE_URL)
bun run typecheck     # astro check -- must stay at 0 errors
bun run check:no-js   # fails if any .js/.jsx/.mjs/.cjs file is tracked (pre-commit hook + CI)
bun run build         # Production build (output in .cloudflare/output/)
bun run build:demo    # The same, but it asks the local Inkstone: for a preview and the browser tests
bun run preview       # Preview the production build
bun run deploy        # astro build && cf deploy --prebuilt
bun run lint          # vp check: Oxfmt + Oxlint (every category, type-aware) -- config is the `fmt`/`lint` blocks in vite.config.ts
bun run fmt           # vp fmt: format everything (also `bunx vp check --fix`)
bun run semgrep       # Semgrep: every rule file in .semgrep/ + registry packs (needs `pip install semgrep` and network)
bun run check:no-coauthor  # fails if a tracked file carries a model-named co-author trailer
bun run knip          # unused files, exports and dependencies
bun run test          # vp test run: every Vitest project (unit, component, property, schema, astro, worker, tooling; config in vite.config.ts)
bunx vp test run --project tooling  # only the repository-tooling tests (hooks, workflows, scanners, gates); needs semgrep, gitleaks, actionlint, shellcheck or skips with a warning
bun run check:bundle  # JS/CSS budgets for the built site (run after `bun run build`; config/bundle-budget.json)
bun run audit:gate    # bun audit with expiring, reasoned waivers in config/audit-exceptions.json (needs network)
bun run check:licenses  # production dependency licences against config/license-policy.json
bun run test:mutation # Stryker mutation testing of what decides something without a browser: src/inkstone, src/link, src/utils and the pure modules of src/ui and src/features (about 10 minutes; daily in CI, fails under 95)
bun run test:models   # model checking (tla-ts) and simulated journeys (tear) of what depends on the order of things, and a planted mistake for each model; about a minute
bun run test:load     # autocannon smoke against a running preview (LOAD_URL), thresholds in config/load-budget.json
bun run check:renovate  # renovate-config-validator on .github/renovate.json (downloads renovate)
bun run test:e2e      # Playwright (desktop + phone projects) against a running preview (`bun run build:demo`, then `./scripts/preview-demo.sh`)
bun run test:aria     # Playwright ARIA snapshots of every route and widget (all pages, so that a change is accepted for all); accept a change with `-- --update-snapshots=changed`
bun run test:visual   # Playwright pixel comparison (needs baselines recorded by CI; see tests/visual/README.md)
bun run test:resilience  # Playwright resilience scenarios: offline/slow networks, blocked resources, hostile input, devices, preferences
bun run test:cross-browser  # the smoke and SEO specs on Firefox and WebKit (opt-in: `BROWSERS=all`; run `bunx playwright install firefox webkit` once)
bun run ci            # the fast checks CI runs: no-js, no-coauthor, vp check, knip, typecheck, unit tests, build
bun run theme:build   # Rebuild the Astryx theme (src/ui/theme/cat.{css,js,d.ts}) after editing cat.ts
bun scripts/setup-inkstone.ts https://site  # Set up a real Inkstone for the site and give its keys to the Worker (README, Deploy)
```

What is written is not in this repository. In development it comes from `demo/`, Markdown files that `bun run demo` puts into an Inkstone on this computer.

## Where the rest is

What only one part needs is in an `AGENTS.md` in its folder (`CLAUDE.md` is a link to it). Some agents are given it when they open a file there, and others are not: **read it before you change that part, or answer a question about it.**

| Before you touch                                                              | Read                              |
| ----------------------------------------------------------------------------- | --------------------------------- |
| The tray of keys at the top, folding, sliding                                 | `src/features/masthead/AGENTS.md` |
| The wall of keys, its light, the 404                                          | `src/features/wall/AGENTS.md`     |
| The toy cat                                                                   | `src/features/cat/AGENTS.md`      |
| Notes, on their page and in the lens                                          | `src/features/notes/AGENTS.md`    |
| Series, their cards and the light on their covers                             | `src/features/series/AGENTS.md`   |
| Share cards, or a new collection that has pages                               | `src/features/share/AGENTS.md`    |
| Code blocks, callouts, sounds, files, and StyleX in `.astro`                  | `src/components/AGENTS.md`        |
| Songs, films, maps, posts and cards of other sites, wherever they are drawn   | `src/link/AGENTS.md`              |
| Any browser script, going from page to page, view transitions, prefetching    | `src/scripts/AGENTS.md`           |
| What is asked of Inkstone: terms, intros, addresses, Markdown, clearing pages | `src/inkstone/AGENTS.md`          |
| `BorderGlow` and `BranchedMenu`                                               | `src/ui/vendor/AGENTS.md`         |
| Tests, or a new module that decides something (mutation testing, models)      | `tests/AGENTS.md`                 |
| Workflows and what CI checks                                                  | `.github/AGENTS.md`               |

A new rule goes into the folder it is about, and here only when it holds for several. Never into `src/pages/`: Astro makes a page of every `.md` there.

## Key Files

| File                          | Purpose                                                                                                                                                                         |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `astro.config.ts`             | Astro config: both languages, React, `stylex.vite()`, fonts, whose pictures may be resized, the cache                                                                           |
| `cloudflare.config.ts`        | Worker name, domain, compat flags and bindings: the three site keys as secrets, Images, assets (replaces `wrangler.jsonc`)                                                      |
| `src/site.config.ts`          | Title, tagline, menu, footer credit, and the address of the Inkstone                                                                                                            |
| `src/inkstone/`               | All that is asked of Inkstone and what is made of it (see Content)                                                                                                              |
| `src/link/`                   | Links to other sites: whose player follows from an address, and what a card says                                                                                                |
| `scripts/spaces.ts`           | What the site needs to find in Inkstone: three spaces, their addresses and fields                                                                                               |
| `demo/`                       | The texts of the local Inkstone, for development and the tests: `<slug>.<language>.md`, `pictures/`, `tags.yaml`                                                                |
| `src/layouts/Base.astro`      | Only layout: menu, languages and SEO (`Head.astro`) around `SiteShell`                                                                                                          |
| `src/pages/`                  | Astro pages -- all server-rendered, thin shells (see Architecture)                                                                                                              |
| `src/features/`               | One folder for each part of the site, with its components, scripts and styles (see Architecture)                                                                                |
| `src/ui/`                     | What several features share: `Container`, `Cover`, `Glow`, `EntryList`, dates, the theme                                                                                        |
| `src/scripts/`                | What runs on a page whatever is on it, and what the scripts of features begin with (`page.ts`, `gpu.ts`)                                                                        |
| `src/ui/theme/cat.ts`         | The design tokens: Astryx `defineTheme`: neutrals, hairlines, one accent. Single source of truth for colours                                                                    |
| `config/`                     | Tool configs that need not sit at the root (knip, Lighthouse CI, Stryker + its Vitest config, gitleaks) and the gate policies (audit waivers, bundle, licence and load budgets) |
| `tsconfig.json`               | Extends `astro/tsconfigs/strict`; keep `bun run typecheck` at 0 errors                                                                                                          |
| `src/styles/global.css`       | The CSS every page is given: html/body defaults and motion that belongs to no one part. The rest is beside its feature                                                          |
| `src/i18n/`                   | The two languages: addresses, and every word of the interface                                                                                                                   |
| `src/features/wall/keys.ts`   | The wall of keys, laid by rule from the site's name, and the one of the 404 (`Wall.tsx`)                                                                                        |
| `src/features/wall/scene.ts`  | The same wall as a lit WebGL scene (`ogl`): shaders, springs, one rig of lights per theme; begun by `light.ts`                                                                  |
| `src/features/notes/ring/`    | The ring under the notes as a turned piece of metal, one pixel shader over a cylinder; black at night, aluminium by day                                                         |
| `src/features/series/keycap/` | The light on the covers of series, printed on keycaps: one renderer for all of them, blitted to a canvas over each picture                                                      |
| `tests/model/`                | Models of what depends on the order in which things happen, for two checkers (`tests/AGENTS.md`)                                                                                |
| `src/features/share/`         | The share cards (`og:image`), drawn by Takumi from `src/pages/og/`; the walls behind them are rendered by `bun scripts/share-walls.ts`                                          |
| `config/route-cache.ts`       | How long Cloudflare may keep each page, and what clears it                                                                                                                      |
| `config/astryx-css.ts`        | Cuts the library's stylesheet and the theme to what is in use (build only)                                                                                                      |
| `config/stylex.ts`            | The compiler of StyleX: which stylesheet its rules go into, and colours of two themes in development                                                                            |
| `config/chinese-font.ts`      | Offers Noto Sans SC in the weights that look like Geist's, on the pages and the share cards                                                                                     |
| `src/components/`             | Astro-only content renderers: `Prose.astro`, the pieces of a text (`Pieces.astro`), `CodeBlock`, `Callout`, `ButtonLink`, `Picture`, `LinkFace`, `Song`, `Sound`, `FileCard`    |

## Content

Three spaces in Inkstone, each with a key of its own: `blog`, `notes` and `docs` (`src/inkstone/source.ts`). `scripts/spaces.ts` says what they need there, for the demo and a real one alike.

- **An entry** is a post of Inkstone read in one language (`entries.ts`): everything that says anything is a text of one of its languages, so `read` gives nothing for a language it was not written in. A post is public, unlisted (at its address, in no list, kept from search engines) or a page.
- **Drafts** are at `/draft/<space>/<key>`, drawn by the same views as what is published (`src/views/`), in a frame beside the editor. They are never cached and never indexed.
- **Without Inkstone** a page fails instead of saying that there is nothing: an empty list would be kept for a day, and an error is not.

## Architecture

One folder for each part of the site, and one direction of dependency: **pages → views → features → what is shared**. Whoever changes the masthead opens `src/features/masthead/` and finds its markup, scripts, styles and decisions there.

1. **`src/pages/*.astro` -- thin shells.** Fetch content, build SEO props, then render one React component of a feature. What a page and its draft share is a view in `src/views/`. No `<style>`, no `<script>`, no layout markup. Keep it that way.
2. **`src/features/<part>/` -- all that makes up one part.** `masthead`, `theme-switch`, `palette` (⌘K, the shortcuts and `shell.ts`), `home`, `wall` (also the 404), `cat`, `notes`, `posts` (the lists, the archive, tags and categories), `article`, `series`, `docs`, `search`, `share`. A component, the script that works it, its CSS and what prepares its data lie side by side, and a file is named after what it does (`light.ts` begins a renderer, `scene.ts` is one). A feature may use another one, but no two need each other, and none knows a page, a view or a layout (`tests/unit/architecture.test.ts`).
3. **What is shared** knows no feature: `src/ui/` (components of several features, `format.ts`, the theme), `src/scripts/` (what a page begins with), `src/utils/`, `src/inkstone/`, `src/link/`, `src/i18n/`. Only `lights.ts`, `motion.ts`, `parts.ts` and `visit.ts` in `src/scripts/` put features on a page. Something moves here when a second feature needs it, not before. The frame of every page (`SiteShell`, `Footer`) is beside `Base.astro` in `src/layouts/`.

   React is Astryx + StyleX everywhere. Style with `stylex.create` and Astryx tokens (`colorVars`, `spacingVars` -- the scale ends at `--spacing-12`, `radiusVars`, `sizeVars` from `@astryxdesign/core/theme/tokens.stylex`). Prefer Astryx components (`Heading`, `Text`, `Link`, `Badge`, `Token`, `ClickableCard`, `Outline`, ...) over hand-rolled markup. Never hard-code hex colours outside `src/ui/theme/`.

4. **Astro-only content renderers.** `src/components/`: the pieces of a text exist only as Astro components, so they cannot be React (but for `TelegramWords.tsx`, drawn on the server: Astro would put space between the parts of a sentence). They are passed into React components as `children` or named slots. What they look like is in `src/components/AGENTS.md`.

Hydration: one island only, `ArticleOutline`, and only from 1100px up, where it is shown (`client:media`). Everything else is server-rendered React with no React in the browser. What the small scripts of `src/scripts/` do, and how a new one begins, is in `src/scripts/AGENTS.md`. Don't add `client:*` to a component unless it needs interactivity, and first try a small script: React costs a page about 60 KB. A component that only the browser draws must be imported once in `Base.astro`, or its StyleX rules are missing from the stylesheet (`tests/tooling/bundle.test.ts` checks this).

Performance: `coverImage()` (`src/utils/cover-image.ts`) gives a picture of Inkstone in the shape and the sizes it is shown in, made by Astro's image service; `Cover` needs `sizes`. The cat is `public/cat.webp` (the same pixels as `favicon.png`, a third of the bytes). Pages are cached by Cloudflare (Astro's `cache` with `cacheCloudflare()`, rules and tags in `config/route-cache.ts`) until Inkstone says that something in one of their spaces was published. Questions that do not need each other's answer go in one `Promise.all`. So a page must be the same for every visitor: nothing that depends on a cookie, the time of day or who is signed in, except what a script adds. A new page needs a rule there (a test says so).

Theme mode: cookie `theme=light|dark|system`; an inline script in `Base.astro` `<head>` sets `<html data-theme>` before paint; no attribute = follow the system. The theme button is server-rendered with all three icons and `theme-switch.css` shows the right one.

After a deployment: for some seconds Cloudflare can answer with the new page in one place and not know its styles and scripts in another. A script at the top of `<head>` in `Base.astro` asks for what did not come four times more, so it has to stand before every stylesheet. A script that still does not run is a module Safari will not ask for twice: then the page is loaded anew, once.

Dev note: StyleX CSS is linked from `/virtual:stylex.css` in dev (see `Base.astro`); in build it ships inside the page CSS chunks.

## Rules

- All content pages must be server-rendered (`output: "server"`). No `getStaticPaths()` for CMS content.
- What may be shown of an entry is what `read()` gives; a page never looks into a post of Inkstone itself.
- A new page gets a rule in `config/route-cache.ts`, with the name of every space that something on it comes from.
- Any new list of posts uses `PostIndex`, so that its titles and covers morph into the page (`src/scripts/AGENTS.md`, "Page transitions").
- Shared helpers (`formatDate`, image normalisers) live in `src/ui` and `src/utils`; don't copy them into pages.
- Response headers: `src/worker.ts` adds them to everything, from `src/utils/security-headers.ts`: a CSP (`base-uri`, `object-src`, `form-action`, `frame-ancestors`), nosniff, referrer and permissions policy and, over https, HSTS. `script-src` is not restricted yet (each inline script would need a hash). Only a draft has a policy of its own, because Inkstone frames it. Don't add a header in a page; change that module and its tests.

## This Site

A place for articles, not a portfolio: blog posts, series of posts on one subject (专题 in Chinese), short notes (随想 in Chinese) and docs, with full-text search and RSS. The home page is the site title, one sentence and the wall, then the latest writing, two series and the newest notes in a lens.

## Languages

English is the default and has no prefix; Chinese lives under `/zh` (`src/i18n/locale.ts`).

- **Routes:** every file in `src/pages` is served again under `/zh` by the `chinesePages` integration in `astro.config.ts`; `Astro.currentLocale` says which language to speak. `src/pages/zh/` holds only what exists in Chinese alone (`search.json`, for the palette).
- **Content:** a translation is another language of the same entry in Inkstone; nothing is translated by the site. Lists show only what is translated. The Chinese address of an untranslated entry redirects to the original.
- **In a page:** pass `locale` to every query, build links with `localePath` / `entryPath`, and give `Base` its `other` (`otherEntry` / `otherTerm`) so that the switch and `hreflang` are right.
- **Words of the lists:** title and introduction of `/posts`, `/notes`, `/series` and `/docs` are the page in Inkstone with that slug, in each language (`src/utils/page-intro.ts`); without one there is only the title, from `src/i18n/page.ts`: a list is not explained, and not counted either. The sentence on the home page is the page `home`, or the tagline in `src/site.config.ts`.
- **Words:** `src/i18n/page.ts` (server only), `shell.ts` (the islands; keep it small), `scripts.ts` (the small scripts). Both languages have the same type, so a missing string is a type error. The site has one name in both languages (`src/site.config.ts`).
- **Search:** there is no index: `src/features/search/search.ts` looks through every text with Fuse, in both languages. An index would have to know where Chinese words end, and one person's blog is small enough.

## Libraries

Be inventive in design, not in plumbing: before writing a helper, look for one in Inkstone's packages, Astryx or the platform, then for a well-known library. Write it only when none fits, and say why next to it.

## Pages

| Page           | Path                                                                   | What it shows                                                                     |
| -------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Home           | `/`                                                                    | Site title, one sentence, the wall, writing, series, the notes in a lens          |
| All posts      | `/posts`                                                               | Titles and dates; picture and excerpt of the current row beside them              |
| Post detail    | `/posts/[slug]`                                                        | Three-column reading view: meta (date, length, part) / body / TOC gutter          |
| Series         | `/series`, `/series/[slug]`                                            | Every series with its cover and posts, and one series in reading order            |
| Notes          | `/notes`                                                               | Every note, the newest first; what is in the middle is sharp                      |
| Docs           | `/docs`, `/docs/[slug]`                                                | Sectioned docs with sidebar and prev/next                                         |
| Archive        | `/archive`                                                             | All posts by year/month                                                           |
| Search         | `/search`                                                              | Search in every text (SSR GET form, no JS)                                        |
| Page           | `/pages/[slug]`                                                        | A page of Inkstone, e.g. About                                                    |
| Category/Tag   | `/category/[slug]`, `/tag/[slug]`                                      | Posts with that category or tag                                                   |
| RSS            | `/rss.xml`                                                             | Generated feed, with the whole texts                                              |
| Share cards    | `/og/site.jpg`, `/og/[collection]/[slug].jpg`                          | The picture of a shared link                                                      |
| Link pictures  | `/og/link.webp`                                                        | The picture of a linked page, small, for its card (signed)                        |
| Other posts    | `/embed/post`                                                          | A post of Bluesky or Mastodon, for a frame in a text (signed)                     |
| Films          | `/embed/film`                                                          | Leads to the file of a film in a post at Telegram (signed, never cached)          |
| Search results | `/search.json`                                                         | What the palette asks for, as JSON                                                |
| Sitemap        | `/sitemap.xml`, `/robots.txt`                                          | Every public page, both languages in one file; what may be crawled                |
| For agents     | `/llms.txt`, `/posts/[slug].md`, `/docs/[slug].md`, `/pages/[slug].md` | A post, a doc or a page as Markdown, and the list of them, both languages         |
| Drafts         | `/draft/[space]/[key]`                                                 | An entry as it is being written, for Inkstone to frame                            |
| From Inkstone  | `/api/inkstone`                                                        | Where Inkstone says that something was published (POST, signed)                   |
| Health         | `/api/health`                                                          | For a monitor: 200 when every space of Inkstone can be read, or else 503          |
| Forwarding     | `/en/[...path]`, `/notes/[slug]`                                       | Addresses Inkstone writes: English without its prefix, a note's place on `/notes` |
| Not found      | `/404`                                                                 | Two milk fours and the cat as the zero                                            |

## Visual character

**The target is Linear's finish, on one person's site:** quiet, exact, lit from above, with a light touch of a product site (a line about the newest post, one solid button, framed panels). Depth comes from light and hairlines, not from colour or big shadows.

- **Colour:** a near-neutral cool canvas (`#fbfbfd` / `#08090c`), three steps of ink, hairline borders. One accent, the pink nose of the painted cat in `public/favicon.png` (`#f5909b`): the mark under the current nav item, the underline of a link, one key in the wall. As text it is `--color-text-accent`, darkened or lightened until it is readable. The solid button is ink on the canvas, never pink.
- **Type:** Geist, one variable file; Chinese is Noto Sans SC, also variable, and its strokes are thinner than Geist’s at the same weight, so `config/chinese-font.ts` offers it in three weights that look like Geist’s 400, 510 and 570. Use those three (600 for a few titles), never a weight for one language only. Titles are tight and moderate in size. Chinese is set differently (`:root:lang(zh)` in `global.css`): no negative tracking, a little smaller, more leading, and in an article both edges straight. Running text takes `text-wrap: var(--running-wrap)` (`running` in `src/ui/running.ts` for a `Text`), never `pretty` itself: in Safari that ends every line of a Chinese paragraph two or three characters early. So write tracking as `calc(var(--tracking) * -0.02em)`, never a bare negative value. A large title starts on the margin line by its ink (`hangTitle` in `src/ui/optical.ts`), not by its box. Geist Mono is for code only. Latin letters are Geist on every page and Chinese characters are Noto Sans SC; English set large on a Chinese page gets `lang="en"`, and with it the English setting.
- **Pressed:** links dim, buttons and the tray's keys shrink a little (`global.css`, "Pressed"; the tray in `masthead.css`). No box behind a pressed link.
- **Selecting:** what is pressed cannot be selected, what is read can (`global.css`, "What is there to be pressed"). On a touch screen that covers links, rows and cards too, or a resting finger selects them; running text, titles and code always stay selectable. Links in prose too.
- **Panels:** a card is `--color-background-card`, a 1px border that lights up under the pointer (`Glow`), a 12-14px radius and `--shadow-low`.
- **Pictures:** a post shows its share image in Inkstone, called its cover here: beside the title in lists, under the title on its page, with what is said of it in Inkstone and whose photograph it is. Without one there is no picture. Never generate a stand-in. In a text no picture of a gallery is cut: a row is laid out by their shapes (`--ratio`). On a phone the cover and the pictures of a text go from edge to edge of the screen (`--bleed`, `src/ui/bleed.ts`).
- **Progressive disclosure:** a page opens with what is needed to choose or to start reading, and the rest comes when asked for. Lists are titles and dates, with a preview for the row under the pointer or focus; series parts and the comment form are behind one line (`details.more`); tags stand at the end of the text. Don't add a second place that says the same thing.
- **The painting is never redrawn.** No overlays, blinking, moving eyes, filters or recolouring: it may be moved, scaled and cropped, nothing else.

A designer-engineer's site, and one person's: the site title carries the person's name ("Mark’s Blog"), it is the largest type on the home page, and copy is in the first person. No feature grids, logo rows, pricing-style cards, testimonials, marketing language or terminal styling (slashes, monospace labels, ISO dates).

Layout: titles, covers and lists span 1200px and start at the page's left edge. Running text sits in the middle of three columns (meta | 680px | contents) from 1100px up. Don't flatten the article on desktop.

## Motion

One system, defined in `src/styles/global.css` ("Motion system") plus small helpers, and beside a feature what only it does; all of it is progressive enhancement and off under `prefers-reduced-motion`. Easing is `--ease-out` (expo-out) and `--ease-in-out`; durations 140-900ms. Don't add new curves. Things that move on load or hover use transforms, not insets, so they never count as layout shift.

- **Border glow:** React Bits' `BorderGlow`, unmodified and in its own colours, through `src/ui/Glow.tsx`: the tray and the cards of series. `glow.ts` tells them where the pointer is, and is fetched when it first moves. On the tray only the border and the light outside it are kept (a mask in `masthead.css`): through clear glass the inner glow looked like a prism. And there it stands still: the whole border is lit when the pointer comes and nothing follows it. The tray lies over a blurred page, so whatever follows the pointer in it has both put together again for every frame, also when only the compositor moves it, and in Safari's engine that made the keys stick. Its colours are the one exception to "one accent"; don't recolour it, and don't put it on more than cards and the tray.
- **Previews:** beside a `PostIndex`, `src/scripts/motion.ts` marks the `[data-preview]` of the row under the pointer or focus `data-active`; they lie on top of each other, so nothing moves. Only the active one carries the cover's transition name.
- **Load-in:** `data-enter` + `style={enter(i)}` staggers elements in. It starts at 35%, never from nothing: what is transparent counts as not painted. Only for above-the-fold content.
- **Scroll:** `data-reveal` eases elements in as they enter the viewport (CSS scroll-driven, no JS); `.reading-progress` is the article progress bar. The style sheet moves it until `src/features/article/progress.ts` is there, which does it in every browser: when the page grows under a reader (a post of another site has come, or Safari's own bars fold away) it stays where it is, and the rest is shared out over what is left (`reading.ts`). It never moves while nobody scrolls.
- **Pointer:** `[data-glide]` container + `[data-glide-item]` children get a sliding highlight (`src/scripts/motion.ts`). The same items are what `j`/`k` step through (`src/features/palette/shortcuts.ts`).
- **Theme:** `ThemeToggle` reveals the new theme as a growing circle (View Transitions API).
- **Article:** the TOC is `BranchedMenu` (`ArticleOutline`, scroll-spy); `src/features/article/article.ts` adds the copy button to code blocks and click-to-zoom on images (View Transitions morph); `src/features/article/quote.ts` offers a text-fragment link to a selected passage.
- **⌘K:** `CommandMenu` (Astryx `CommandPalette`, lazy-loaded by `src/features/palette/shell.ts`): pages, theme, and what `/search.json` finds. Single keys (`/`, `j`, `k`, `t`, `?`) are listed in `ShortcutSheet` and can be switched off there (WCAG 2.1.4).
- WebGL is for what is made of something: the wall, the ring under the notes and the covers of series. Text, glass and glows stay CSS (a canvas cannot see the page behind it, and its text cannot be selected). At most two of them at work on a screen, nothing drawn while nothing moves, always a CSS version under it. No decorative shaders, no engine larger than `ogl`.

## Tests and CI

`bun run ci` runs the fast checks of CI locally. Don't weaken a budget or an a11y rule to make a change pass; fix the cause or say why.

A new module that decides something without a browser goes into `mutate` in `config/stryker.config.json` and into the list in `tests/tooling/mutation.test.ts`. What depends on the order of events is kept in a pure function and gets a model (`tests/AGENTS.md`).

## Customisation

- **Colours, type, radius, motion:** edit `src/ui/theme/cat.ts`, then `bun run theme:build`. Colours are `[light, dark]` tuples, so both modes live in one token. Don't hand-edit the generated `cat.css/.js/.d.ts`.
- **Fonts:** configured in `astro.config.ts` under `fonts:` (`--font-body`, `--font-mono`); the theme refers to them via those variables. The files come from npm packages (`@fontsource-variable/*`), so a build fetches nothing. The Chinese font (`--font-chinese` in `global.css`) is the package's own stylesheet with every rule in three weights: it is long, so `Base.astro` links it only from a page with Chinese on it, after the first paint, so that nothing waits for it, where the browser keeps it between pages and fetches only the pieces of the font it needs.
- **Component look:** use Astryx component props and StyleX. If a one-off needs tokens, import them from `@astryxdesign/core/theme/tokens.stylex`.

## What not to do

- **No JavaScript files.** TypeScript only (`.ts`, `.tsx`, `.astro`). One script, `.agents/hooks/check-no-js.ts`, enforces it in layers:
  - Agent pre-write hooks (`--hook` mode, agent-agnostic): `.claude/settings.json` (Claude Code), `.codex/hooks.json` (Codex; trust it once via `/hooks`), `.gemini/settings.json` (Gemini CLI), `.github/hooks/no-js.json` (Copilot), `.cursor/hooks.json` (Cursor). Rules-only fallback: `.cursor/rules/no-javascript.mdc` and this file.
  - `.vite-hooks/pre-commit` (installed by `vp config` from the `prepare` script, so `bun install` activates it) and `.github/workflows/ci.yml` as the backstop that applies to everyone, including shell-created files.
  - Generated JS (e.g. `src/ui/theme/cat.js`) must be gitignored.
- **No AI co-author trailers.** A `Co-Authored-By:` line naming a model, assistant or vendor must never appear in a commit message, PR title/body or tracked file, and agents must not add one even when their default instructions say to. `.agents/hooks/check-no-coauthor.ts` enforces it: agent pre-tool hooks (same five agent configs as the no-JS hook, covering shell commands too), the `.vite-hooks/commit-msg` git hook, and the CI `commit-policy` job (which scans the full history of `main`). If a bad commit reaches `main`, rewrite history to remove it (`git filter-branch --msg-filter` or `git rebase`, then a force push with lease) rather than leaving it.
- Don't add a second accent colour, or tint the neutrals (code highlighting and callout statuses aside).
- Don't add page-level `<style>` blocks; extend the theme or use StyleX. What StyleX cannot say (states that scripts set, view transitions, scroll timelines) goes into the feature's own `.css`, linked in `Base.astro`, and into `global.css` only when it belongs to no one part.
- Don't hard-code colours outside `src/ui/theme/`. The exceptions are the material of the keys in `wall.css`, what music is made of in `looks/song.ts`, Instagram’s and Telegram’s own colours in `looks/instagram.ts` and `looks/telegram.ts`, the lights in `src/features/wall/rig.ts` and the language logos. The favicon is a painted image in `public/` (`favicon.ico`, `favicon.png`, `apple-touch-icon.png`), linked from `Base.astro`.
- Don't use stock blog copy ("Welcome to my blog", "Stay tuned for more").
- Don't show the comments of Inkstone's readers here: its site API leaves them out, and somebody would have to moderate them.
- Don't re-add `wrangler.jsonc` or a committed `worker-configuration.d.ts`; bindings live in `cloudflare.config.ts`.
