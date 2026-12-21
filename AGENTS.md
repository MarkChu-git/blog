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
bun run test:load     # autocannon smoke against a running preview (LOAD_URL), thresholds in config/load-budget.json
bun run check:renovate  # renovate-config-validator on .github/renovate.json (downloads renovate)
bun run seed:local    # seed the local database (needed once on a fresh checkout before e2e)
bun run test:e2e      # Playwright (desktop + phone projects) against a running `astro preview` (build + preview first)
bun run test:aria     # Playwright ARIA snapshots of every route and widget; accept a change with `-- --update-snapshots=changed`
bun run test:visual   # Playwright pixel comparison (needs baselines recorded by CI; see tests/visual/README.md)
bun run test:resilience  # Playwright resilience scenarios: offline/slow networks, blocked resources, hostile input, devices, preferences
bun run test:cross-browser  # the smoke and SEO specs on Firefox and WebKit (opt-in: `BROWSERS=all`; run `bunx playwright install firefox webkit` once)
bun run ci            # the fast checks CI runs: no-js, no-coauthor, vp check, knip, typecheck, unit tests, build
bun run theme:build   # Rebuild the Astryx theme (src/ui/theme/linear.{css,js,d.ts}) after editing linear.ts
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
| `src/layouts/Base.astro` | Only layout: EmDash wiring (menus, SEO, page contributions) + hydrates `SiteShell`                                                                                              |
| `src/pages/`             | Astro pages -- all server-rendered, thin shells (see Architecture)                                                                                                              |
| `src/ui/`                | All React UI (Astryx components + StyleX styles)                                                                                                                                |
| `src/ui/theme/linear.ts` | The design tokens: Astryx `defineTheme` (Linear look). Single source of truth for colours                                                                                       |
| `config/`                | Tool configs that need not sit at the root (knip, Lighthouse CI, Stryker + its Vitest config, gitleaks) and the gate policies (audit waivers, bundle, licence and load budgets) |
| `tsconfig.json`          | Extends `astro/tsconfigs/strict`; keep `bun run typecheck` at 0 errors                                                                                                          |
| `src/styles/global.css`  | Only global CSS: html/body defaults + legacy token aliases for EmDash-owned markup                                                                                              |
| `src/components/`        | Astro-only content renderers (`Prose.astro`, `CodeBlock.astro`)                                                                                                                 |
| `plugins/blog-blocks/`   | Portable Text block plugin (Callout, YouTube, ButtonLink) -- Astro components                                                                                                   |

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
2. **`src/ui/**` -- React + Astryx + StyleX.** Grouped by area: `home/`, `article/`, `lists/`, `showcase/` (projects + docs), plus shared `Container`, `EntryList`, `TagChips`, `SiteShell`, `Masthead`, `ThemeToggle`, `MonoDate`, `format.ts`. Style with `stylex.create` and Astryx tokens (`colorVars`, `spacingVars` -- the scale ends at `--spacing-12`, `radiusVars`, `sizeVars` from `@astryxdesign/core/theme/tokens.stylex`). Prefer Astryx components (`Heading`, `Text`, `Link`, `Badge`, `Token`, `ClickableCard`, `Outline`, ...) over hand-rolled markup. Never hard-code hex colours outside `src/ui/theme/`.
3. **Astro-only content renderers.** `PortableText`, `Image`, `Comments`, `Prose.astro`, `CodeBlock.astro` and the plugin blocks exist only as Astro components, so they cannot be React. They are passed into React components as `children` or named slots. Their CSS is plain `<style>` using Astryx CSS variables (`--color-text-accent`, `--text-heading-2-size`, ...). Prose, code and comments CSS are the intended exceptions to "all StyleX".

Hydration: `SiteShell` is `client:load` (theme toggle and the lazy ⌘K palette; the masthead nav is plain links that wrap on mobile, no drawer). Other islands: `ArticleOutline` (`client:idle`), the home `HeroBackdrop` and `ShinyName` (`client:idle`), and `ProjectGrid` (`client:visible`). `src/scripts/article.ts` and `motion.ts` are small bundled scripts on every page. Everything else is server-rendered React with no client JS. Don't add `client:*` to a component unless it needs interactivity.

Theme mode: cookie `theme=light|dark|system`; an inline script in `Base.astro` `<head>` sets `<html data-theme>` before paint; no attribute = follow the system.

Dev note: StyleX CSS is linked from `/virtual:stylex.css` in dev (see `Base.astro`); in build it ships inside the page CSS chunks.

## Rules

- All content pages must be server-rendered (`output: "server"`). No `getStaticPaths()` for CMS content.
- Image fields are objects (`{ src, alt }`), not strings. Use `<Image image={...} />` from `"emdash/ui"`.
- `entry.id` is the slug (for URLs). `entry.data.id` is the database ULID (for API calls like `getEntryTerms`).
- Always call `Astro.cache.set(cacheHint)` on pages that query content.
- Taxonomy names in queries must match the seed's `"name"` field exactly (e.g., `"category"` not `"categories"`).
- Shared helpers (`formatDate`, image normalisers) live in `src/ui`; don't copy them into pages.
- Response headers: EmDash sets nosniff, framing, referrer and permissions policy; `src/worker.ts` adds the CSP (`base-uri`, `object-src`, `form-action`, `frame-ancestors`) and, over https, HSTS through `src/utils/security-headers.ts`. `script-src` is not restricted yet (each inline script would need a hash), and there is no COOP: the admin reuses its preview tab by name, which a COOP page would break. Don't add a header in a page; change that module and its tests.

## This Site

A writing + portfolio site: blog posts, short notes, docs, and projects, with full-text search and RSS. The home page leads with a short intro, then Writing and Notes lists; Projects is the portfolio surface.

## Pages

| Page         | Path                              | What it shows                                                       |
| ------------ | --------------------------------- | ------------------------------------------------------------------- |
| Home         | `/`                               | Intro, latest writing, latest notes                                 |
| All posts    | `/posts`                          | Full post list with excerpts and tag chips                          |
| Post detail  | `/posts/[slug]`                   | Three-column reading view: meta (authors, date) / body / TOC gutter |
| Series       | `/series/[slug]`                  | Posts in a series                                                   |
| Notes        | `/notes`                          | Short-form notes timeline                                           |
| Projects     | `/projects`, `/projects/[slug]`   | Portfolio grid and project detail                                   |
| Docs         | `/docs`, `/docs/[slug]`           | Sectioned docs with sidebar and prev/next                           |
| Archive      | `/archive`                        | All posts by year/month                                             |
| Search       | `/search`                         | Full-text search (SSR GET form, no JS)                              |
| Page         | `/pages/[slug]`                   | Static page content (Portable Text), e.g. About                     |
| Category/Tag | `/category/[slug]`, `/tag/[slug]` | Posts filtered by taxonomy term                                     |
| RSS          | `/rss.xml`                        | Generated feed                                                      |

## Schema

- Collections: `posts`, `pages`, `notes`, `docs`, `projects` (see `seed/seed.json`).
- Taxonomies: `category`, `tag`, `series`, `section`.
- Single `primary` menu (Writing, Notes, Projects, About). Archive is linked from the footer.

## Visual character

Linear-style: near-black / white surfaces, a single indigo accent (`#5e6ad2` light, `#7c87f3` dark), Inter for text, JetBrains Mono for code, 4px base radius, short motion (100/200/400ms). All of it is defined in `src/ui/theme/linear.ts`.

**Personal, not SaaS.** Linear's restraint, but it must read as one person's blog: the site title is the person's name and the header is a name + face (Avatar; falls back to initials) with plain text links, no pill nav, no app chrome (no `AppShell`/`TopNav`). Home opens in first person (name, tagline, About intro), lists are indexes (mono date in the margin, title, one line of excerpt), section labels are mono (`/writing`), dates in meta text are `MonoDate`. Keep copy in the first person; don't add dashboards, feature grids, pricing-style cards or marketing language.

The article layout is the standout feature: three columns (180px meta | 680px body | 200px TOC gutter) from 1100px up. Don't flatten it on desktop.

## Motion

One system, defined in `src/styles/global.css` ("Motion system") plus two small helpers; all of it is progressive enhancement and off under `prefers-reduced-motion`. Easing is `--ease-out` (expo-out) and `--ease-in-out`; durations 140-600ms. Don't add new curves or decorative animation.

- **Page transitions:** cross-document view transitions (`@view-transition { navigation: auto }`, no JS router). The masthead has `view-transition-name: masthead` so it stays put. A post title morphs between its list row and the article `h1`: both carry `postTitleStyle(slug)` from `src/ui/motion.ts` (same name on both pages). Any new list of posts should use `PostIndex` or apply that style to its title.
- **Load-in:** `data-enter` + `style={enter(i)}` staggers elements in (home intro, article excerpt). Only for above-the-fold content.
- **Scroll:** `data-reveal` eases elements in as they enter the viewport (CSS scroll-driven, no JS); `.reading-progress` is the article progress bar.
- **Pointer:** `[data-glide]` container + `[data-glide-item]` children get a sliding highlight (`src/scripts/motion.ts`).
- **Theme:** `ThemeToggle` reveals the new theme as a growing circle (View Transitions API).
- **Shader / WebGL:** two WebGL places and one text effect, all vendored from ReactBits (see below). The text effect is `ShinyName` (home `<h1>`, a slow accent sheen every ~5s, no WebGL). The WebGL places: the home hero `Aurora` (`src/ui/home/HeroBackdrop.tsx`, `client:idle`, masked to fade out, one accent hue, colour via `useColorScheme`) and `SpotlightCard` on project cards (cursor-following glow, `client:visible`). Never on article pages; don't add a third without removing one. WebGL2 via OGL/raw GL is enough for 2D shaders; three.js/WebGPU are not used.
- **Project cards:** `Tilt` (pointer tilt + image parallax, mouse only) and shared-element morphs (`projectTitleStyle` / `projectMediaStyle`: card title and image become the detail page's h1 and hero).
- **Article:** the TOC is `BranchedMenu` (`ArticleOutline`, scroll-spy); `src/scripts/article.ts` adds a copy button to code blocks and click-to-zoom on images (View Transitions morph).
- **Callouts / quotes:** `plugins/blog-blocks/src/astro/Callout.astro` is a soft status-tinted wash with a round icon and mono label (the one place status colours appear as fills); blockquotes are pull quotes with a hanging accent quote mark (`Prose.astro`).
- **⌘K:** `CommandMenu` (Astryx `CommandPalette`, lazy-loaded from `SiteShell`): pages, theme, and EmDash search results.
- **Prefetch:** speculation rules in `Base.astro` prerender same-site links on hover (admin, feed and search excluded).

## Vendored ReactBits

`src/ui/vendor/reactbits/` holds TS+CSS sources from reactbits.dev (unmodified apart from the documented `LOCAL PATCH` markers in `BranchedMenu`) (`https://reactbits.dev/r/<Name>-TS-CSS.json`), licence MIT + Commons Clause (`LICENSE.md` sits next to them; keep it). Using them in this site is fine; don't redistribute them as a component library. Don't edit vendored files: wrap them (see `HeroBackdrop.tsx`, `ProjectCard.tsx`) and pass colours as `var(--color-accent)` or via `useColorScheme`. Re-fetch to update. Candidate effects are tried on a throwaway branch and only the one that ships stays in the tree; unused vendored files are deleted, not kept. Prefer components without gsap/three dependencies; add dependencies only deliberately.

## CI

All workflows are in `.github/workflows/`; `bun run ci` runs the fast part locally.

| Workflow / job           | What it checks                                                                                                                                                                                                                                |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ci.yml` `quality`       | no-JS rule, no AI co-author trailers in files, `vp check` (Oxfmt + Oxlint, all categories), knip (dead code/deps), typecheck, vitest                                                                                                          |
| `ci.yml` `commit-policy` | commit messages and PR title/body never name an AI model as co-author; pushes to `main` scan the whole history                                                                                                                                |
| `ci.yml` `semgrep`       | Semgrep: every rule file in `.semgrep/` + registry packs (default, typescript, react, xss, secrets, OWASP, CWE top 25); any finding fails                                                                                                     |
| `ci.yml` `tooling`       | the `tooling` vitest project with Semgrep, gitleaks, actionlint and shellcheck required (`TOOLING_REQUIRE_BINARIES=1`): git and agent hooks, workflow policy, Semgrep fixtures, gitleaks, audit/licence/Renovate/Lighthouse config            |
| `ci.yml` `build`         | production build; `check:bundle` budgets and their tests against the real build; generated theme files are up to date; seed JSON parses                                                                                                       |
| `ci.yml` `plan`          | counts the Playwright tests and sizes the shard matrix                                                                                                                                                                                        |
| `ci.yml` `e2e`           | Playwright (desktop + phone) against the production build: every page renders without console errors, features (TOC, palette, copy, theme), SEO tags, link crawl, axe a11y (serious/critical fail), JS budget per page                        |
| `ci.yml` `aria`          | Playwright ARIA snapshots (`tests/aria`, baselines in `tests/aria/__snapshots__`): the landmarks and main region of every route, the palette, theme toggle and article widgets, sharded against the same build                                |
| `ci.yml` `resilience`    | Playwright resilience scenarios (`tests/resilience`): offline and throttled networks, blocked JS/CSS/fonts/images/storage, misbehaving search API, phone and locale differences, forced colours, print, zoom and text resizing, hostile input |
| `ci.yml` `visual`        | Playwright screenshots of every route (light/dark, desktop/phone) and key components. **Not enforced until baselines recorded by CI are committed**: until then it records, passes and uploads them (`tests/visual/README.md`)                |
| `ci.yml` `visual-merge`  | merges the shards' recordings into the single `visual-baselines` artifact to download and commit                                                                                                                                              |
| `ci.yml` `e2e-report`    | merges the shard reports of every Playwright job into one HTML report                                                                                                                                                                         |
| `ci.yml` `lighthouse`    | Lighthouse CI budgets in `config/lighthouserc.json`, run through `scripts/lighthouse-edge.ts` (a compressing stand-in for Cloudflare's edge)                                                                                                  |
| `ci.yml` `security`      | `audit:gate` (`bun audit`, high and above fail unless waived with a reason and an expiry), `check:licenses`, gitleaks                                                                                                                         |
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

## Customisation

- **Colours, type, radius, motion:** edit `src/ui/theme/linear.ts`, then `bun run theme:build`. Colours are `[light, dark]` tuples, so both modes live in one token. Don't hand-edit the generated `linear.css/.js/.d.ts`.
- **Fonts:** configured in `astro.config.ts` under `fonts:` (`--font-body`, `--font-mono`); the theme refers to them via `var(--font-body)` / `var(--font-mono)`.
- **Component look:** use Astryx component props and StyleX. If a one-off needs tokens, import them from `@astryxdesign/core/theme/tokens.stylex`.
- **Legacy aliases:** `src/styles/global.css` maps old names (`--color-bg`, `--color-text`, `--color-muted`, `--color-brand`, `--emdash-search-*`) to Astryx tokens, only because EmDash-owned markup (search UI, comments, admin toolbar) still uses them. Don't use them in new code.

## What not to do

- **No JavaScript files.** TypeScript only (`.ts`, `.tsx`, `.astro`). One script, `.agents/hooks/check-no-js.ts`, enforces it in layers:
  - Agent pre-write hooks (`--hook` mode, agent-agnostic): `.claude/settings.json` (Claude Code), `.codex/hooks.json` (Codex; trust it once via `/hooks`), `.gemini/settings.json` (Gemini CLI), `.github/hooks/no-js.json` (Copilot), `.cursor/hooks.json` (Cursor). Rules-only fallback: `.cursor/rules/no-javascript.mdc` and this file.
  - `.vite-hooks/pre-commit` (installed by `vp config` from the `prepare` script, so `bun install` activates it) and `.github/workflows/ci.yml` as the backstop that applies to everyone, including shell-created files.
  - Generated JS (e.g. `src/ui/theme/linear.js`) must be gitignored.
- **No AI co-author trailers.** A `Co-Authored-By:` line naming a model, assistant or vendor must never appear in a commit message, PR title/body or tracked file, and agents must not add one even when their default instructions say to. `.agents/hooks/check-no-coauthor.ts` enforces it: agent pre-tool hooks (same five agent configs as the no-JS hook, covering shell commands too), the `.vite-hooks/commit-msg` git hook, and the CI `commit-policy` job (which scans the full history of `main`). If a bad commit reaches `main`, rewrite history to remove it (`git filter-branch --msg-filter` or `git rebase`, then a force push with lease) rather than leaving it.
- Don't add a second accent colour or coloured section backgrounds.
- Don't add new global stylesheets or page-level `<style>` blocks; extend the theme or use StyleX (view-transition, scroll-timeline and prose CSS in `global.css` are the exceptions).
- Don't hard-code colours outside `src/ui/theme/`. The exceptions are the accent literals that cannot read CSS variables: the SSR fill of `ShinyName` and the shader colours in `HeroBackdrop`; change those together with the theme. The favicon is a painted image in `public/` (`favicon.ico`, `favicon.png`, `apple-touch-icon.png`), linked from `Base.astro`.
- Don't use stock blog copy ("Welcome to my blog", "Stay tuned for more").
- Don't enable comments without a plan to moderate them.
- Don't re-add `wrangler.jsonc` or a committed `worker-configuration.d.ts`; bindings live in `cloudflare.config.ts`.
