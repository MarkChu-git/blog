---
title: "Inkstone from Scratch, Part 3: Deploying to the Edge"
excerpt: One Worker for the writing, one for the site, and a deploy command. The whole thing runs within a few milliseconds of your readers.
date: 2026-11-02
series: inkstone-from-scratch
category: development
tags:
  - webdev
  - tools
---

The final part of the series. We have spaces and pages that show what is in them. Time to put it on the internet, specifically on Cloudflare, where both halves run on the same network.

## The moving pieces

Two Workers carry the whole site. Inkstone is the first: a Durable Object holds the text, and R2 holds the uploaded pictures. The second is the site itself: Astro server-rendering pages at the edge, asking Inkstone for what is published and keeping nothing of its own.

### Why the cache matters

A page that asks somebody else for its text is only as fast as the answer. So Cloudflare keeps the finished page for a day, and the next reader gets it without either Worker running at all. The latency budget is basically the reader's distance to the nearest Cloudflare node, which is the same physics a static site enjoys.

## The deploy

```bash
# Build the Astro site and deploy the Worker
bun run deploy

# Then tell Inkstone about the site, once
bun scripts/setup-inkstone.ts
```

> [!warning] WASM and Workers
> If you add syntax highlighting, use Shiki's JavaScript regex engine. The default Oniguruma engine loads a WASM binary, which needs extra setup on Workers. The JS engine is slightly slower and works everywhere.

## Publishing without regret

When you press Publish, Inkstone calls the site, and the site forgets every page that shows something from that space. The next visit makes them anew. Inkstone keeps reading the public page until the new version is really there, and only then says that it is live.

One habit worth forming early: look at the draft on the page it will have. Inkstone can show the site's own page beside the editor, and reading your text in its final typography turns out to be a surprisingly good way to notice mistakes.

## Where this leaves us

That's the series. If you followed along, you have a site with versioned writing, full-text search, and an editor that knows what your pages look like, all of it deployed to the edge. The rest is writing.
