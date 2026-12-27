---
title: Deploying to Cloudflare
excerpt: One Worker for the site, one for Inkstone, one command to deploy.
date: 2026-06-17
tags:
  - guides
order: 3
---

Sign in to Cloudflare, then deploy. The site needs an Inkstone that is already running, at the address in site.config.ts:

```bash
bunx cf auth login
bun run deploy
```

Then run scripts/setup-inkstone.ts once. It makes the spaces the site reads, tells Inkstone where every post will be, and prints the keys to set as secrets of the Worker. After that, everything happens in Inkstone.
