# cf-emdash-template

Fork of the official [EmDash Blog Template (Cloudflare)](https://github.com/emdash-cms/templates/tree/main/blog-cloudflare). This repo is the baseline for theme changes; Cloudflare wiring is kept as upstream ships it.

Git workflow: [CONTRIBUTING.md](CONTRIBUTING.md).

A clean, minimal blog built with [EmDash](https://github.com/emdash-cms/emdash) and deployed on Cloudflare Workers with D1 and R2.

![Blog template homepage](https://raw.githubusercontent.com/emdash-cms/emdash/main/assets/templates/blog/latest/homepage-light-desktop.jpg)

## What's Included

- Featured post hero on the homepage
- Post archive with reading time estimates
- Category and tag archives
- Full-text search
- RSS feed
- SEO metadata and JSON-LD
- Dark/light mode
- Forms plugin and webhook notifier

## Pages

| Page             | Route             |
| ---------------- | ----------------- |
| Homepage         | `/`               |
| All posts        | `/posts`          |
| Single post      | `/posts/:slug`    |
| Category archive | `/category/:slug` |
| Tag archive      | `/tag/:slug`      |
| Search           | `/search`         |
| Static pages     | `/pages/:slug`    |
| 404              | fallback          |

## Screenshots

|       | Desktop                                                                                                                                     | Mobile                                                                                                                                    |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Light | ![homepage light desktop](https://raw.githubusercontent.com/emdash-cms/emdash/main/assets/templates/blog/latest/homepage-light-desktop.jpg) | ![homepage light mobile](https://raw.githubusercontent.com/emdash-cms/emdash/main/assets/templates/blog/latest/homepage-light-mobile.jpg) |
| Dark  | ![homepage dark desktop](https://raw.githubusercontent.com/emdash-cms/emdash/main/assets/templates/blog/latest/homepage-dark-desktop.jpg)   | ![homepage dark mobile](https://raw.githubusercontent.com/emdash-cms/emdash/main/assets/templates/blog/latest/homepage-dark-mobile.jpg)   |

## Infrastructure

- **Runtime:** Cloudflare Workers
- **Database:** D1
- **Storage:** R2
- **Framework:** Astro with `@astrojs/cloudflare`

## Local Development

```bash
bun install
bun run dev
```

## Deploying

```bash
bun run deploy
```

## See Also

- [Upstream blog-cloudflare](https://github.com/emdash-cms/templates/tree/main/blog-cloudflare)
- [Node.js variant](https://github.com/emdash-cms/templates/tree/main/blog)
- [EmDash documentation](https://docs.emdashcms.com/)
