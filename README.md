<p align="center">
  <a href="https://blog.markos.cat">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset=".github/assets/banner-dark.webp">
      <img src=".github/assets/banner-light.webp" alt="Mark’s Blog. Good enough isn’t." width="100%">
    </picture>
  </a>
</p>

<p align="center">
  A bilingual personal site for posts, series, notes and docs.<br>
  Built with Astro and React, written in Inkstone, served from Cloudflare Workers.
</p>

<p align="center">
  <a href="https://github.com/MarkChu-git/blog/actions/workflows/ci.yml"><img src="https://github.com/MarkChu-git/blog/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-24292f" alt="Licence: Apache 2.0"></a>
</p>

<p align="center">
  <a href="https://blog.markos.cat"><b>Website</b></a> ·
  <a href="#getting-started"><b>Getting started</b></a> ·
  <a href="#deploy"><b>Deploy</b></a> ·
  <a href=".github/CONTRIBUTING.md"><b>Contributing</b></a>
</p>

## Overview

Texts are written in [Inkstone](https://github.com/TuuHub/inkstone); this repository is the site that shows them. The site stores nothing itself: every page is rendered on the server and cached by Cloudflare until something new is published.

- **Reading:** three-column articles with a live outline, code blocks with copy buttons, zoomable images and links to a selected passage.
- **Navigation:** full-text search, a ⌘K palette, keyboard shortcuts, an archive and RSS.
- **Languages:** English, and Chinese under `/zh`, for both the content and the interface.
- **Drafts:** previewed on the real site, beside the editor.
- **Design:** one set of tokens, light and dark themes, and a wall of keys rendered in WebGL with a CSS fallback.
- **Quality:** strict TypeScript, with accessibility, visual, resilience and performance checks in CI.

## Getting started

Requires [Bun](https://bun.sh), in the version pinned in `package.json`.

```bash
bun install
bun run demo    # a local Inkstone with the texts of demo/; leave it running
bun run dev     # the site, in a second terminal
```

Open <http://localhost:4321>. After changing a file in [`demo/`](demo), start `bun run demo` again.

To use a real Inkstone instead, put its site keys into `.dev.vars` and run `INKSTONE_URL=https://your-inkstone bun run dev`.

## Configuration

| To change                            | Edit                                                                         |
| ------------------------------------ | ---------------------------------------------------------------------------- |
| Title, tagline, menu, Inkstone URL   | [`src/site.config.ts`](src/site.config.ts)                                   |
| Worker name and domain               | [`cloudflare.config.ts`](cloudflare.config.ts), and `name` in `package.json` |
| Colours, type, radius, motion        | [`src/ui/theme/cat.ts`](src/ui/theme/cat.ts), then `bun run theme:build`     |
| Fonts                                | [`astro.config.ts`](astro.config.ts)                                         |
| Words of the interface               | [`src/i18n/`](src/i18n)                                                      |
| Spaces and fields needed in Inkstone | [`scripts/spaces.ts`](scripts/spaces.ts)                                     |
| The cat                              | the images in [`public/`](public)                                            |

## Deploy

1. **Prepare Inkstone.** Have [an instance](https://github.com/TuuHub/inkstone) on the web, set its address in `src/site.config.ts`, and create an access key that may publish.

2. **Sign in to Cloudflare.** Run `bunx wrangler login` and `bunx cf auth login`, or set `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

3. **Connect the two.** This creates the spaces and the publish webhook, and stores the site keys as Worker secrets. Delete the access key afterwards.

   ```bash
   INKSTONE_ACCESS_KEY=… bun scripts/setup-inkstone.ts https://your-site
   ```

4. **Ship it.**

   ```bash
   bun run deploy
   ```

To deploy on every push to `main`, set the repository variables `DEPLOY_ENABLED=true` and `SITE_URL`, and the two Cloudflare values above as secrets. For uptime monitoring, watch both `/` and `/api/health`, which answers 503 when Inkstone cannot be read.

> [!IMPORTANT]
> Public pages send HSTS with `includeSubDomains`. If any subdomain of your domain is not https-only, change this in [`src/utils/security-headers.ts`](src/utils/security-headers.ts) before deploying.

## Development

| Command             | Description                                                      |
| ------------------- | ---------------------------------------------------------------- |
| `bun run build`     | Production build                                                 |
| `bun run preview`   | Preview the production build                                     |
| `bun run test`      | Unit, component, property, worker and tooling tests              |
| `bun run test:e2e`  | Browser tests, against a running preview of `bun run build:demo` |
| `bun run lint`      | Lint and check formatting; `bun run fmt` formats                 |
| `bun run typecheck` | Type-check the project                                           |
| `bun run ci`        | The fast checks that CI runs                                     |

The architecture, design rules and full command list are in [AGENTS.md](AGENTS.md), and the test suites in [tests/README.md](tests/README.md). To propose a change, see [CONTRIBUTING.md](.github/CONTRIBUTING.md).

## Licence

[Apache License 2.0](LICENSE), except the [React Bits](https://reactbits.dev) components in `src/ui/vendor/reactbits/`, which are under MIT + Commons Clause and may not be redistributed on their own. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
