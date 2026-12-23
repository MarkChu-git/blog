This is an EmDash site -- a CMS built on Astro with a full admin UI. The UI layer is **React + Astryx + StyleX**; Astro pages are thin shells around it. Deployed to Cloudflare Workers (D1 + R2).

## Commands

```bash
bun run dev           # Start the Astro dev server
bun run typecheck     # astro check -- must stay at 0 errors
bun run check:no-js   # fails if any .js/.jsx/.mjs/.cjs file is tracked (pre-commit hook + CI)
bun run build         # Production build (output in .cloudflare/output/)
bun run preview       # Preview the production build
bun run deploy        # astro build && cf deploy --prebuilt
bun run lint          # vp check: Oxfmt + Oxlint (every category, type-aware) -- config is the `fmt`/`lint` blocks in vite.config.ts
bun run fmt           # vp fmt: format everything (also `bunx vp check --fix`)
bun run semgrep       # Semgrep: every rule file in .semgrep/ + registry packs (needs `pip install semgrep` and network)
bun run check:no-coauthor  # fails if a tracked file carries a model-named co-author trailer
bun run knip          # unused files, exports and dependencies
bun run test          # vp test run: every Vitest project (unit, component, property, plugin, schema, astro, worker, tooling; config in vite.config.ts)
bunx vp test run --project tooling  # only the repository-tooling tests (hooks, workflows, scanners, gates); needs semgrep, gitleaks, actionlint, shellcheck or skips with a warning
bun run check:bundle  # JS/CSS budgets for the built site (run after `bun run build`; config/bundle-budget.json)
bun run audit:gate    # bun audit with expiring, reasoned waivers in config/audit-exceptions.json (needs network)
bun run check:licenses  # production dependency licences against config/license-policy.json
bun run test:mutation # Stryker mutation testing of src/utils and the pure UI modules (slow; scheduled in CI)
bun run test:models   # model checking (tla-ts) and simulated journeys (tear) of what depends on the order of things, and a planted mistake for each model; about a minute
bun run test:load     # autocannon smoke against a running preview (LOAD_URL), thresholds in config/load-budget.json
bun run check:renovate  # renovate-config-validator on .github/renovate.json (downloads renovate)
bun run seed:local    # seed the local database (needed once on a fresh checkout before e2e)
bun run test:e2e      # Playwright (desktop + phone projects) against a running `astro preview` (build + preview first)
bun run test:aria     # Playwright ARIA snapshots of every route and widget; accept a change with `-- --update-snapshots=changed`
bun run test:visual   # Playwright pixel comparison (needs baselines recorded by CI; see tests/visual/README.md)
bun run test:resilience  # Playwright resilience scenarios: offline/slow networks, blocked resources, hostile input, devices, preferences
bun run test:cross-browser  # the smoke and SEO specs on Firefox and WebKit (opt-in: `BROWSERS=all`; run `bunx playwright install firefox webkit` once)
bun run ci            # the fast checks CI runs: no-js, no-coauthor, vp check, knip, typecheck, unit tests, build
bun run theme:build   # Rebuild the Astryx theme (src/ui/theme/cat.{css,js,d.ts}) after editing cat.ts
bunx emdash types     # Regenerate TypeScript types from a running site
```

The admin UI is at `http://localhost:4321/_emdash/admin`.

## Key Files

| File                     | Purpose                                                                                                                                                                         |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `astro.config.ts`        | Astro config: `emdash()`, React, `stylex.vite()`, fonts                                                                                                                         |
| `cloudflare.config.ts`   | Worker name, compat flags, D1 / R2 / Worker Loader bindings (replaces `wrangler.jsonc`)                                                                                         |
| `src/live.config.ts`     | EmDash loader registration (boilerplate -- don't modify)                                                                                                                        |
| `seed/seed.json`         | Schema definition + demo content (collections, fields, taxonomies, menus, widgets)                                                                                              |
| `emdash-env.d.ts`        | Generated types for collections (auto-regenerated on dev server start)                                                                                                          |
| `src/layouts/Base.astro` | Only layout: EmDash wiring (menus, SEO, page contributions) around `SiteShell`                                                                                                  |
| `src/pages/`             | Astro pages -- all server-rendered, thin shells (see Architecture)                                                                                                              |
| `src/ui/`                | All React UI (Astryx components + StyleX styles)                                                                                                                                |
| `src/ui/theme/cat.ts`    | The design tokens: Astryx `defineTheme`: neutrals, hairlines, one accent. Single source of truth for colours                                                                    |
| `config/`                | Tool configs that need not sit at the root (knip, Lighthouse CI, Stryker + its Vitest config, gitleaks) and the gate policies (audit waivers, bundle, licence and load budgets) |
| `tsconfig.json`          | Extends `astro/tsconfigs/strict`; keep `bun run typecheck` at 0 errors                                                                                                          |
| `src/styles/global.css`  | Only global CSS: html/body defaults + legacy token aliases for EmDash-owned markup                                                                                              |
| `src/i18n/`              | The two languages: addresses, and every word of the interface                                                                                                                   |
| `src/ui/keys.ts`         | The wall of keys, laid by rule from the site's name, and the one of the 404 (`home/Wall.tsx`)                                                                                   |
| `src/scripts/wall/`      | The same wall as a lit WebGL scene (`ogl`): shaders, springs, one rig of lights per theme; loaded by `src/scripts/gpu.ts`                                                       |
| `src/scripts/ring/`      | The ring under the notes as a turned piece of metal, one pixel shader over a cylinder; black at night, aluminium by day                                                         |
| `src/scripts/cover/`     | The light on the covers of series, printed on keycaps: one renderer for all of them, blitted to a canvas over each picture                                                      |
| `tests/model/`           | Models of what depends on the order in which things happen, for three checkers (see Models)                                                                                     |
| `src/ui/share/`          | The share cards (`og:image`), drawn by Takumi from `src/pages/og/`; the walls behind them are rendered by `bun scripts/share-walls.ts`                                          |
| `config/route-cache.ts`  | How long Cloudflare may keep each page, and what clears it                                                                                                                      |
| `config/astryx-css.ts`   | Cuts the library's stylesheet to the components in use (PurgeCSS, build only)                                                                                                   |
| `config/chinese-font.ts` | Offers Noto Sans SC in the weights that look like Geist's, on the pages and the share cards                                                                                     |
| `src/components/`        | Astro-only content renderers (`Prose.astro`, `CodeBlock.astro`)                                                                                                                 |
| `plugins/blog-blocks/`   | Portable Text block plugin (Link, Callout, YouTube, ButtonLink) -- Astro components                                                                                             |

## Skills

Agent skills are in `.agents/skills/`. Load them when working on specific tasks:

- **building-emdash-site** -- Querying content, rendering Portable Text, schema design, seed files, site features (menus, widgets, search, SEO, comments, bylines). Start here.
- **creating-plugins** -- Building EmDash plugins with hooks, storage, admin UI, API routes, and Portable Text block types.
- **emdash-cli** -- CLI commands for content management, seeding, type generation, and visual editing flow.

## Documentation

The EmDash docs are available as an MCP server at `https://docs.emdashcms.com/mcp`. When you need to verify an API, hook, config option, field type, or pattern, call `search_docs` against the live documentation rather than relying on training-data recall. The docs reflect current behaviour; assumptions may not.

This template ships with `.mcp.json`, `.cursor/mcp.json`, and `.vscode/mcp.json` so Claude Code, Cursor, and VS Code auto-discover the docs server. Other tools (OpenCode, Windsurf, etc.) need a manual one-time setup -- see [docs.emdashcms.com/docs-mcp](https://docs.emdashcms.com/docs-mcp).

## Architecture

Three layers, one direction of dependency: **pages → ui → theme**.

1. **`src/pages/*.astro` -- thin shells.** Fetch content, call `Astro.cache.set(cacheHint)`, build SEO props, then render one React component from `src/ui/**`. No `<style>`, no `<script>`, no layout markup. Keep it that way.
2. **`src/ui/**` -- React + Astryx + StyleX.** Grouped by area: `home/`, `article/`, `lists/`, `showcase/` (docs), plus shared `Container`, `EntryList`, `TagChips`, `SiteShell`, `Masthead`, `Footer`, `ThemeToggle`, `Cat`, `Cover`, `DateLabel`, `format.ts`. Style with `stylex.create` and Astryx tokens (`colorVars`, `spacingVars` -- the scale ends at `--spacing-12`, `radiusVars`, `sizeVars` from `@astryxdesign/core/theme/tokens.stylex`). Prefer Astryx components (`Heading`, `Text`, `Link`, `Badge`, `Token`, `ClickableCard`, `Outline`, ...) over hand-rolled markup. Never hard-code hex colours outside `src/ui/theme/`.
3. **Astro-only content renderers.** `PortableText`, `Image`, `Comments`, `Prose.astro`, `CodeBlock.astro` and the plugin blocks exist only as Astro components, so they cannot be React. They are passed into React components as `children` or named slots. Their CSS is plain `<style>` using Astryx CSS variables (`--color-text-accent`, `--text-heading-2-size`, ...). Prose, code and comments CSS are the intended exceptions to "all StyleX".

Hydration: one island only, `ArticleOutline`, and only from 1100px up, where it is shown (`client:media`). Everything else is server-rendered React with no React in the browser. `src/scripts/` (`shell.ts`, `theme.ts`, `article.ts`, `motion.ts`, `tray.ts`, `slide.ts`, `cat.ts`, `quote.ts`, `focus.ts`, `wall.ts`) are small bundled scripts on every page, about 6 KB together. `shell.ts` handles the keys and buttons of the masthead and footer, and fetches React, the ⌘K palette and the shortcut list the first time one of them is asked for (the palette a moment earlier: when its key is pointed at, or ⌘ is pressed) (`src/ui/overlay.tsx` draws them). Don't add `client:*` to a component unless it needs interactivity, and first try a small script: React costs a page about 60 KB. A component that only the browser draws must be imported once in `Base.astro`, or its StyleX rules are missing from the stylesheet (`tests/tooling/bundle.test.ts` checks this).

Performance: `coverImage()` (`src/utils/cover-image.ts`) gives an uploaded picture in the sizes it is shown in; `Cover` needs `sizes`. The cat is `public/cat.webp` (the same pixels as `favicon.png`, a third of the bytes). Pages are cached by Cloudflare (Astro's `cache` with `cacheCloudflare()`, rules in `config/route-cache.ts`) and EmDash clears them by tag when content, menus or settings change. Queries that do not need each other's result go in one `Promise.all`: D1 answers them in one trip (`coalesce`), otherwise each waits for the last. So a page must be the same for every visitor: nothing that depends on a cookie, the time of day or who is signed in, except what a script adds. A new page needs a rule there (a test says so). `src/worker.ts` extends `EmDashWorker` because scheduled publishing can only clear the cache from that class.

Theme mode: cookie `theme=light|dark|system`; an inline script in `Base.astro` `<head>` sets `<html data-theme>` before paint; no attribute = follow the system. The theme button is server-rendered with all three icons and `global.css` shows the right one.

Dev note: StyleX CSS is linked from `/virtual:stylex.css` in dev (see `Base.astro`); in build it ships inside the page CSS chunks.

## Rules

- All content pages must be server-rendered (`output: "server"`). No `getStaticPaths()` for CMS content.
- Image fields are objects (`{ src, alt }`), not strings. Use `<Image image={...} />` from `"emdash/ui"`.
- `entry.id` is the slug (for URLs). `entry.data.id` is the database ULID (for API calls like `getEntryTerms`).
- Always call `Astro.cache.set(cacheHint)` on pages that query content, and give a new page a rule in `config/route-cache.ts`.
- Taxonomy names in queries must match the seed's `"name"` field exactly (e.g., `"category"` not `"categories"`).
- Shared helpers (`formatDate`, image normalisers) live in `src/ui`; don't copy them into pages.
- Response headers: EmDash sets nosniff, framing, referrer and permissions policy; `src/worker.ts` adds the CSP (`base-uri`, `object-src`, `form-action`, `frame-ancestors`) and, over https, HSTS through `src/utils/security-headers.ts`. `script-src` is not restricted yet (each inline script would need a hash), and there is no COOP: the admin reuses its preview tab by name, which a COOP page would break. Don't add a header in a page; change that module and its tests.

## This Site

A place for articles, not a portfolio: blog posts, series of posts on one subject (专题 in Chinese), short notes (随想 in Chinese) and docs, with full-text search and RSS. The home page is the site title, one sentence and the wall, then the latest writing, two series and the newest notes in a lens.

## Languages

English is the default and has no prefix; Chinese lives under `/zh` (`src/i18n/locale.ts`).

- **Routes:** every file in `src/pages` is served again under `/zh` by the `chinesePages` integration in `astro.config.ts`; `Astro.currentLocale` says which language to speak. `src/pages/zh/` holds only what exists in Chinese alone (`search.json`, for the palette).
- **Content:** a translation is an EmDash entry of its own (`locale: "zh"`, linked by `translationOf`), made in the admin with "Translate", which copies the original into a draft; nothing is translated automatically. Lists show only what is translated. The Chinese address of an untranslated entry redirects to the original.
- **In a page:** pass `locale` to every query, build links with `localePath` / `entryPath`, and give `Base` its `other` (`otherEntry` / `otherTerm`) so that the switch and `hreflang` are right.
- **Words of the lists:** title and introduction of `/posts`, `/notes`, `/series` and `/docs` are entries of Pages with that slug, one for each language (`src/utils/page-intro.ts`); without one the words in `src/i18n/page.ts` are used. The sentence on the home page is the tagline in the settings, or the entry `home`, which is how Chinese gets its own.
- **Words:** `src/i18n/page.ts` (server only), `shell.ts` (the islands; keep it small), `scripts.ts` (the small scripts). Both languages have the same type, so a missing string is a type error. The site has one name in both languages, from the CMS settings; the Chinese tagline is in `src/site.config.ts`.
- **Search:** EmDash's index cannot cut Chinese into words, so `src/utils/chinese-search.ts` looks through the texts with Fuse.
- **Seed:** the Chinese demo entries make the seed too long for one request's query budget; `seed:local` asks again until it is done.

## Libraries

Be inventive in design, not in plumbing: before writing a helper, look for one in EmDash, Astryx or the platform, then for a well-known library. Write it only when none fits, and say why next to it.

## Pages

| Page           | Path                                          | What it shows                                                            |
| -------------- | --------------------------------------------- | ------------------------------------------------------------------------ |
| Home           | `/`                                           | Site title, one sentence, the wall, writing, series, the notes in a lens |
| All posts      | `/posts`                                      | Titles and dates; picture and excerpt of the current row beside them     |
| Post detail    | `/posts/[slug]`                               | Three-column reading view: meta (date, length, part) / body / TOC gutter |
| Series         | `/series`, `/series/[slug]`                   | Every series with its cover and posts, and one series in reading order   |
| Notes          | `/notes`                                      | Every note, the newest first; what is in the middle is sharp             |
| Docs           | `/docs`, `/docs/[slug]`                       | Sectioned docs with sidebar and prev/next                                |
| Archive        | `/archive`                                    | All posts by year/month                                                  |
| Search         | `/search`                                     | Full-text search (SSR GET form, no JS)                                   |
| Page           | `/pages/[slug]`                               | Static page content (Portable Text), e.g. About                          |
| Category/Tag   | `/category/[slug]`, `/tag/[slug]`             | Posts filtered by taxonomy term                                          |
| RSS            | `/rss.xml`                                    | Generated feed                                                           |
| Share cards    | `/og/site.jpg`, `/og/[collection]/[slug].jpg` | The picture of a shared link                                             |
| Chinese search | `/zh/search.json`                             | Chinese search results as JSON, for the palette                          |

## Schema

- Collections: `posts`, `pages`, `notes`, `docs`, `series_covers` (see `seed/seed.json`). The last has no pages: an entry is one picture, given to its series, because an EmDash term cannot carry one.
- Taxonomies: `category`, `tag`, `series`, `section`.
- Single `primary` menu (Writing, Notes, Series, About). Archive is linked from the footer.

## Visual character

**The target is Linear's finish, on one person's site:** quiet, exact, lit from above, with a light touch of a product site (a line about the newest post, one solid button, framed panels). Depth comes from light and hairlines, not from colour or big shadows.

- **Colour:** a near-neutral cool canvas (`#fbfbfd` / `#08090c`), three steps of ink, hairline borders. One accent, the pink nose of the painted cat in `public/favicon.png` (`#f5909b`): the mark under the current nav item, the underline of a link, one key in the wall. As text it is `--color-text-accent`, darkened or lightened until it is readable. The solid button is ink on the canvas, never pink.
- **Type:** Geist, one variable file; Chinese is Noto Sans SC, also variable, and its strokes are thinner than Geist’s at the same weight, so `config/chinese-font.ts` offers it in three weights that look like Geist’s 400, 510 and 570. Use those three (600 for a few titles), never a weight for one language only. Titles are tight and moderate in size. Chinese is set differently (`:root:lang(zh)` in `global.css`): no negative tracking, a little smaller, more leading. So write tracking as `calc(var(--tracking) * -0.02em)`, never a bare negative value. A large title starts on the margin line by its ink (`hangTitle` in `src/ui/optical.ts`), not by its box. Geist Mono is for code only. Latin letters are Geist on every page and Chinese characters are Noto Sans SC; English set large on a Chinese page gets `lang="en"`, and with it the English setting.
- **Masthead:** no bar. A small glass tray of keys floats in the middle: the cat (home), the menu, search and theme as icons. The key you are on stands up, with a short pink line; the cat's key has none, nothing is drawn on the painting. The glass is clear enough to see the page through, and nothing is lit inside it. Don't add a site name, a search field or a full-width line: that is what makes a documentation site.
- **Code blocks:** the header is the language's own logo and name, or the logo and the file name (`src/utils/languages.ts`; the marks and their colours come from `simple-icons`, and each is as large as it looks beside the others, not as its box). The colours of the code are `src/ui/theme/code.ts`, one pair for each kind of word. Everything else, the copy button too, is in `CodeBlock.astro`: the logo, the name and the code start on one line, and a line that goes on fades out at the edge.
- **Pressed:** links dim, buttons and the tray's keys shrink a little (`global.css`, "Pressed"). No box behind a pressed link.
- **Selecting:** what is pressed cannot be selected, what is read can (`global.css`, "What is there to be pressed"). On a touch screen that covers links, rows and cards too, or a resting finger selects them; running text, titles and code always stay selectable. Links in prose too.
- **Panels:** a card is `--color-background-card`, a 1px border that lights up under the pointer (`Glow`), a 12-14px radius and `--shadow-low`.
- **Keys:** the site's one piece of illustration, on the home page and the 404: caps with a lit upper edge in a bed, in four tones named after the painting (fur, slate, milk, nose; milk is the contrasting one in either theme). Their colours are in `global.css`, "Keys", for the CSS wall and the rendered one.
- **Pictures:** a post shows the picture uploaded as its `featured_image`: beside the title in lists, under the title on its page. Without one there is no picture. Never generate a stand-in.
- **Share cards** (`og:image`): a close-up of the wall with the title on the largest key, and beside it the entry's `featured_image` on a key of its own, or the cat. Always daylight. EmDash writes the tags; `src/ui/share/draw.ts` draws the picture with Takumi, in the site's own fonts, from `ShareCard` (inline styles only: no StyleX there). An image in the entry's SEO panel wins over its card, and a default social image in Settings, SEO over the site's. A new page needs nothing; a new collection with pages passes `card={cardPath(...)}` to `Base`. The walls are stills (a Worker has no graphics card): after changing the keys, their light or `places.ts`, run `bun scripts/share-walls.ts` and commit them.
- **A series** is a term of the `series` taxonomy: its name and description are what the page and the card say, and posts are given to it in the editor. Its cover is an entry of Series Covers in the admin, given to the series there; one does for both languages (`seriesCovers`), and without one there is no picture. Its card (`article/SeriesCards.tsx`) is the cover over a small table of contents, with no lines between the titles and without the name of the series in them (`partTitle`). Posts are in order of date, oldest first (`src/utils/series.ts`).
- **Notes** (随想) are whatever came to mind: no title on the site (the field is only their name in the admin), no slug needed, no stages, no cards. How one is set follows from what it is (`lookOf` in `src/utils/thought.ts`, `data-look` in `global.css`): one line is large and in the middle, longer text is set like an article, and a quotation, a picture, code and a list each have their own way. A new kind of block needs a look there, not a field in the admin.
- **Notes on the home page** (`home/Thoughts.tsx`): the seven newest, one at a time, over a ring like the one that focuses a lens. `prepareThought` cuts them into words and to what fits; the rest is behind "Read on".
- **Progressive disclosure:** a page opens with what is needed to choose or to start reading, and the rest comes when asked for. Lists are titles and dates, with a preview for the row under the pointer or focus; series parts and the comment form are behind one line (`details.more`); tags stand at the end of the text. Don't add a second place that says the same thing.
- **The wall** (`src/ui/home/Wall.tsx`): 24 by 8 cells of keys drawn from the site title, with the cat in one of the places. On the 404 the milk keys are the two fours and the cat is the zero (`missingWall`); `fit` keeps all three in the picture on a phone.
- **The painting is never redrawn.** No overlays, blinking, moving eyes, filters or recolouring: it may be moved, scaled and cropped, nothing else.

A designer-engineer's site, and one person's: the site title carries the person's name ("Mark’s Blog"), it is the largest type on the home page, and copy is in the first person. No feature grids, logo rows, pricing-style cards, testimonials, marketing language or terminal styling (slashes, monospace labels, ISO dates).

Layout: titles, covers and lists span 1200px and start at the page's left edge. Running text sits in the middle of three columns (meta | 680px | contents) from 1100px up. Don't flatten the article on desktop.

## Motion

One system, defined in `src/styles/global.css` ("Motion system") plus small helpers; all of it is progressive enhancement and off under `prefers-reduced-motion`. Easing is `--ease-out` (expo-out) and `--ease-in-out`; durations 140-900ms. Don't add new curves. Things that move on load or hover use transforms, not insets, so they never count as layout shift.

- **Page transitions:** cross-document view transitions (`@view-transition { navigation: auto }`, no JS router). The masthead's tray has `view-transition-name: masthead` so it stays put, and the key under the current nav item slides (`nav-mark`). A title and a cover morph between a list and the page: both ends carry `postTitleStyle(slug)` / `postCoverStyle(slug)` from `src/ui/motion.ts`. Any new list of posts should use `PostIndex`.
- **Masthead:** `src/scripts/tray.ts` draws the tray in to the cat and the key you are on while the page is scrolled down (`[data-fold]` is what folds away). Scrolling up, the top of the page, the pointer, a first tap or keyboard focus opens it. At rest it is plain CSS (`data-tucked` on the tray). On the way (`data-flight`, 420ms) nothing is laid out: the tray is measured in both places beforehand, stays laid out open, its parts (`[data-slides]`) slide, its glass stands still behind two windows that slide over it (one piece: two halves would blur each other), and its border and shadow are two empty copies of it that slide under the middle. So animate only `translate`, `scale` and `opacity` there (a test counts the layouts), and never put a state on `<html>` that scrolling changes: that restyles the whole page. An animation library would cost every page about 30 KB for this one thing.
- **Sliding a key:** press a key of the tray and move sideways, and the raised one follows the pointer without steps, as wide as the keys it is between; letting go opens that page (`src/scripts/slide.ts`, fetched when a pointer first comes to the tray). It is the server's own mark (`[data-mark]`) moved by CSS transitions, under the words. A page that is not in the menu has a hidden one in reserve. The keys stay links.
- **The lens:** the ring under the notes is a plain scroller, so fingers, trackpads and momentum are the platform's. A scroll timeline turns its position into how sharp each word is (`global.css`, "Thoughts"), off the main thread: half way, one thought is going and the next one coming, and it can be turned back. `src/scripts/focus.ts` comes when somebody is near and adds holding it with a mouse, the dates, the keys, what a screen reader hears, and `--p` for browsers without scroll timelines. On `/notes` the page itself is the ring. With reduced motion one takes the place of the other at once. What the ring looks like is drawn over it (`src/scripts/ring/`, loaded when somebody is 600px away): marks and dates are cut into the metal, so they turn with it, and those of the page stay underneath, invisible, to be pressed. The lamp follows the mouse. A date is moved round the ring in an element of its own (`[data-day]`): the browser snaps to where an element has been moved, so `[data-stop-at]` itself stands still.
- **Border glow:** React Bits' `BorderGlow`, unmodified and in its own colours, through `src/ui/Glow.tsx`: the tray and the cards of series. `motion.ts` tells them where the pointer is. On the tray only the border and the light outside it are kept (a mask in `global.css`): through clear glass the inner glow looked like a prism. Its colours are the one exception to "one accent"; don't recolour it, and don't put it on more than cards and the tray.
- **Previews:** beside a `PostIndex`, `src/scripts/motion.ts` marks the `[data-preview]` of the row under the pointer or focus `data-active`; they lie on top of each other, so nothing moves. Only the active one carries the cover's transition name.
- **Light:** the wall is rendered (`src/scripts/wall/scene.ts`): keycaps with a rounded bevel, a window and a lamp that follows the pointer, GGX highlights as wide as the light, soft shadows and occlusion marched over the heights of the keys. Faces stay exactly where the CSS keys are (an off-axis projection), so only the seams show depth. Nothing is drawn unless something moves, scrolling included; while it moves it is drawn with fewer pixels and once more, sharp, when it is still, and a slow machine gets fewer again. It loads when idle, only on a page with a wall and only with a graphics card (`failIfMajorPerformanceCaveat` and the driver's name); everyone else, forced colours and print keep the CSS keys. With reduced motion it is one still frame.
- **Covers of series** are printed on keycaps (`[data-keycap]`, `src/scripts/cover/`): only light is laid over the picture, never a change to it. It has a rounded edge and a window that slides over the clear coat with the mouse, and on a touch screen with the page. Without a graphics card the edge is lit in CSS; with reduced motion the light stands still.
- **The wall:** keys are springs: they give way under the pointer at once and come back slowly, a click sends a wave through them, and so does the cat when it lands. Between visits of the pointer the lamp stands still. On a touch screen a finger that rests a moment, or sets out sideways, takes the light and the page stays put; a flick scrolls (`src/scripts/wall/hold.ts`). The cat stays the untouched image, unlit; it only casts a shadow.
- **The cat:** in the wall and on the 404 it is a toy (`[data-cat-toy]`, `src/scripts/cat.ts`): drag, throw, it springs back to its place; a click makes it hop. In the footer it looks over the edge and comes up on hover.
- **Load-in:** `data-enter` + `style={enter(i)}` staggers elements in. Only for above-the-fold content.
- **Scroll:** `data-reveal` eases elements in as they enter the viewport (CSS scroll-driven, no JS); `.reading-progress` is the article progress bar.
- **Pointer:** `[data-glide]` container + `[data-glide-item]` children get a sliding highlight (`src/scripts/motion.ts`). The same items are what `j`/`k` step through (`src/ui/shortcuts.ts`).
- **Theme:** `ThemeToggle` reveals the new theme as a growing circle (View Transitions API).
- **Article:** the TOC is `BranchedMenu` (`ArticleOutline`, scroll-spy); `src/scripts/article.ts` adds the copy button to code blocks and click-to-zoom on images (View Transitions morph); `src/scripts/quote.ts` offers a text-fragment link to a selected passage.
- **Embeds:** the editor's "Link" block (`/link`; `/embed` is EmDash's own iframe) takes any address, and `plugins/blog-blocks/src/link/` finds out what it is when the entry is saved (`content:beforeSave`): `sites.ts` knows whose player follows from the address, `resolve.ts` asks the site (oEmbed) and reads the head of the page, `save.ts` keeps the answer for a month and puts the picture into the media library. So a page asks no other site for anything until somebody presses play. `LinkFace.astro` shows it as a record with a key (sound), a stage with its picture (video, tools), a quotation (posts) or a card (everything else), in the site's own letters and in ink; a player is a lazy frame in a closed `<details>`, without a script. A site that does not answer never stops a save: the link is shown by its address. For one more player add a line to `sites.ts`. Its stylesheet is linked only by pages with an embed.
- **Callouts / quotes:** `plugins/blog-blocks/src/astro/Callout.astro` is a soft status-tinted wash with a square icon (the one place status colours appear as fills); blockquotes are pull quotes with a hanging accent quote mark (`Prose.astro`).
- **⌘K:** `CommandMenu` (Astryx `CommandPalette`, lazy-loaded by `src/scripts/shell.ts`): pages, theme, and EmDash search results. Single keys (`/`, `j`, `k`, `t`, `?`) are listed in `ShortcutSheet` and can be switched off there (WCAG 2.1.4).
- **Prefetch:** speculation rules in `Base.astro` prerender same-site links on hover (admin, feed and search excluded).
- WebGL is for what is made of something: the wall, the ring under the notes and the covers of series. Text, glass and glows stay CSS (a canvas cannot see the page behind it, and its text cannot be selected). At most two of them at work on a screen, nothing drawn while nothing moves, always a CSS version under it. No decorative shaders, no engine larger than `ogl`.

## Vendored ReactBits

`src/ui/vendor/reactbits/` holds `BorderGlow` (unmodified) and `BranchedMenu` (TS+CSS source from reactbits.dev, `https://reactbits.dev/r/<Name>-TS-CSS.json`, with `LOCAL PATCH` markers), licence MIT + Commons Clause (`LICENSE.md` sits next to it; keep it). Using it in this site is fine; don't redistribute it as a component library. Don't edit vendored files beyond the documented patches: wrap them (see `ArticleOutline.tsx`) and pass colours as CSS variables. Unused vendored files are deleted, not kept.

## CI

All workflows are in `.github/workflows/`; `bun run ci` runs the fast part locally.

| Workflow / job           | What it checks                                                                                                                                                                                                                                |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ci.yml` `quality`       | no-JS rule, no AI co-author trailers in files, `vp check` (Oxfmt + Oxlint, all categories), knip (dead code/deps), typecheck, vitest                                                                                                          |
| `ci.yml` `commit-policy` | commit messages and PR title/body never name an AI model as co-author; pushes to `main` scan the whole history                                                                                                                                |
| `ci.yml` `semgrep`       | Semgrep: every rule file in `.semgrep/` + registry packs (default, typescript, react, xss, secrets, OWASP, CWE top 25); any finding fails                                                                                                     |
| `ci.yml` `tooling`       | the `tooling` vitest project with Semgrep, gitleaks, actionlint and shellcheck required (`TOOLING_REQUIRE_BINARIES=1`): git and agent hooks, workflow policy, Semgrep fixtures, gitleaks, audit/licence/Renovate/Lighthouse config            |
| `ci.yml` `build`         | production build; `check:bundle` budgets and their tests against the real build; generated theme files are up to date; seed JSON parses                                                                                                       |
| `ci.yml` `payload`       | the experiment in `payload/`: types, that the migrations match the collections, the build, that an empty site answers without showing drafts, and in a browser that writing loses nothing (`tests/payload`)                                   |
| `ci.yml` `plan`          | counts the Playwright tests and sizes the shard matrix                                                                                                                                                                                        |
| `ci.yml` `e2e`           | Playwright (desktop + phone) against the production build: every page renders without console errors, features (TOC, palette, copy, theme), SEO tags, link crawl, axe a11y (serious/critical fail), JS budget per page                        |
| `ci.yml` `aria`          | Playwright ARIA snapshots (`tests/aria`, baselines in `tests/aria/__snapshots__`): the landmarks and main region of every route, the palette, theme toggle and article widgets, sharded against the same build                                |
| `ci.yml` `resilience`    | Playwright resilience scenarios (`tests/resilience`): offline and throttled networks, blocked JS/CSS/fonts/images/storage, misbehaving search API, phone and locale differences, forced colours, print, zoom and text resizing, hostile input |
| `ci.yml` `visual`        | Playwright screenshots of every route (light/dark, desktop/phone) and key components. **Not enforced until baselines recorded by CI are committed**: until then it records, passes and uploads them (`tests/visual/README.md`)                |
| `ci.yml` `visual-merge`  | merges the shards' recordings into the single `visual-baselines` artifact to download and commit                                                                                                                                              |
| `ci.yml` `e2e-report`    | merges the shard reports of every Playwright job into one HTML report                                                                                                                                                                         |
| `ci.yml` `lighthouse`    | Lighthouse CI budgets in `config/lighthouserc.json`, run through `scripts/lighthouse-edge.ts` (a compressing stand-in for Cloudflare's edge)                                                                                                  |
| `ci.yml` `security`      | `audit:gate` (`bun audit`, high and above fail unless waived with a reason and an expiry), `check:licenses`, gitleaks                                                                                                                         |
| `ci.yml` `models`        | `bun run test:models`: the models and the proof in `tests/model`, and for each a mistake planted in a copy of the code that it has to find                                                                                                    |
| `ci.yml` `workflows`     | actionlint (pinned release, checksum verified) on the workflow files                                                                                                                                                                          |
| `ci.yml` `ci-ok`         | single required check for branch protection                                                                                                                                                                                                   |
| `ci.yml` `deploy`        | `bun run deploy` + production smoke test on pushes to `main`. **Off** until the repo variable `DEPLOY_ENABLED=true`, the variable `SITE_URL`, and secrets `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` exist                              |
| `claude-code-review.yml` | multi-agent PR review following `REVIEW.md`. **Off** until the repo variable `CLAUDE_REVIEW_ENABLED=true` and the secret `ANTHROPIC_API_KEY` exist                                                                                            |
| `codeql.yml`             | CodeQL security-extended on TS, weekly and on PRs                                                                                                                                                                                             |
| `pr-title.yml`           | Conventional Commit PR titles (see .github/CONTRIBUTING.md)                                                                                                                                                                                   |
| `scheduled.yml`          | daily advisories and licences, new Semgrep registry rules, Stryker mutation testing, the Renovate config validator and (when `SITE_URL` is set) production uptime                                                                             |
| `sbom.yml`               | SPDX SBOM artifact for each push to `main`                                                                                                                                                                                                    |
| `.github/renovate.json`  | dependency updates, grouped (needs the Renovate GitHub app installed)                                                                                                                                                                         |

Tooling tests that need a scanner (`semgrep`, `gitleaks`, `actionlint`, `shellcheck`) skip with a warning on a machine without it; CI sets `TOOLING_REQUIRE_BINARIES=1` so a missing scanner fails there instead. Opt-in tests that need the network or a long run (`AUDIT_LIVE=1`, `RENOVATE_VALIDATE=1`, `MUTATION=1`, `LOAD_URL`, `BUNDLE_URL`) are switched on by the CI job that runs them.

Fresh checkouts have an empty local database: run `bun run seed:local` before `bun run test:e2e` (CI does this). Don't weaken a budget or an a11y rule to make a change pass; fix the cause or say why.

## Models

Code whose answer depends on the order of events (a scroll, a press, a save while another is under way) is checked with models in `tests/model/`, not only with examples. `scripts/models.ts` runs them.

- **`*.tla.ts` is for tla-ts:** it visits every state there is within the values the types allow, so put the values on, before and after each limit into the types. It reads pure functions, imported from the code with their `.ts` ending: keep a decision in one (`follow` in `src/scripts/way.ts`, `decide` in `wall/hold.ts`, `beats` in `link/beats.ts`) and the browser's events around it. `links.tla.ts` repeats the steps of `link/save.ts` by hand: change them together.
- **`*.tear.ts` is for tear:** it drives the real scripts (on a jsdom page whose layout the model gives) and the real saving of links through random journeys, with things under way at once, and prints the shortest one that fails with a command to replay it.
- **`*.dfy` is for Dafny:** it proves a rule without bounds, for any number of tabs or saves. Use it where a count matters that tla-ts can only try up to two or three. The rule is written again there, so a test compares it with the TypeScript (`payload-turn.test.ts`). It needs Dafny and Z3 (`scripts/models.ts` says how to get them); without them the proofs are left out with a warning, and CI has them. Choose a tool by what is to be shown, not to have one more: a second prover for the same rule adds nothing.
- **A model that cannot fail proves nothing:** every model has a mistake in `MISTAKES` (`scripts/models.ts`), planted in a copy, that it has to find.
- **A pass is no proof of the program:** tla-ts covers the bounds and rules of the model, Dafny the rule under its assumptions, tear the journeys it took, and none of them knows the browser or what a library around the code does. What they find gets a browser test too (`tests/e2e/thoughts.spec.ts`).
- The tools are young, so their versions are exact.

## Customisation

- **Colours, type, radius, motion:** edit `src/ui/theme/cat.ts`, then `bun run theme:build`. Colours are `[light, dark]` tuples, so both modes live in one token. Don't hand-edit the generated `cat.css/.js/.d.ts`.
- **Fonts:** configured in `astro.config.ts` under `fonts:` (`--font-body`, `--font-mono`); the theme refers to them via those variables. The files come from npm packages (`@fontsource-variable/*`), so a build fetches nothing. The Chinese font (`--font-chinese` in `global.css`) is the package's own stylesheet with every rule in three weights: it is long, so `Base.astro` links it only from a page with Chinese on it, where the browser keeps it between pages and fetches only the pieces of the font it needs.
- **Component look:** use Astryx component props and StyleX. If a one-off needs tokens, import them from `@astryxdesign/core/theme/tokens.stylex`.
- **Legacy aliases:** `src/styles/global.css` maps old names (`--color-bg`, `--color-text`, `--color-muted`, `--color-brand`, `--emdash-search-*`) to Astryx tokens, only because EmDash-owned markup (search UI, comments, admin toolbar) still uses them. Don't use them in new code.

## What not to do

- **No JavaScript files.** TypeScript only (`.ts`, `.tsx`, `.astro`). One script, `.agents/hooks/check-no-js.ts`, enforces it in layers:
  - Agent pre-write hooks (`--hook` mode, agent-agnostic): `.claude/settings.json` (Claude Code), `.codex/hooks.json` (Codex; trust it once via `/hooks`), `.gemini/settings.json` (Gemini CLI), `.github/hooks/no-js.json` (Copilot), `.cursor/hooks.json` (Cursor). Rules-only fallback: `.cursor/rules/no-javascript.mdc` and this file.
  - `.vite-hooks/pre-commit` (installed by `vp config` from the `prepare` script, so `bun install` activates it) and `.github/workflows/ci.yml` as the backstop that applies to everyone, including shell-created files.
  - Generated JS (e.g. `src/ui/theme/cat.js`) must be gitignored.
- **No AI co-author trailers.** A `Co-Authored-By:` line naming a model, assistant or vendor must never appear in a commit message, PR title/body or tracked file, and agents must not add one even when their default instructions say to. `.agents/hooks/check-no-coauthor.ts` enforces it: agent pre-tool hooks (same five agent configs as the no-JS hook, covering shell commands too), the `.vite-hooks/commit-msg` git hook, and the CI `commit-policy` job (which scans the full history of `main`). If a bad commit reaches `main`, rewrite history to remove it (`git filter-branch --msg-filter` or `git rebase`, then a force push with lease) rather than leaving it.
- Don't add a second accent colour, or tint the neutrals (code highlighting and callout statuses aside).
- Don't add new global stylesheets or page-level `<style>` blocks; extend the theme or use StyleX (view-transition, scroll-timeline and prose CSS in `global.css` are the exceptions).
- Don't hard-code colours outside `src/ui/theme/`. The exceptions are the material of the keys in `global.css`, the lights in `src/scripts/wall/rig.ts` and the language logos. The favicon is a painted image in `public/` (`favicon.ico`, `favicon.png`, `apple-touch-icon.png`), linked from `Base.astro`.
- Don't use stock blog copy ("Welcome to my blog", "Stay tuned for more").
- Don't enable comments without a plan to moderate them.
- Don't re-add `wrangler.jsonc` or a committed `worker-configuration.d.ts`; bindings live in `cloudflare.config.ts`.
