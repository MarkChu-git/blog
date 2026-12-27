---
title: Configuration
excerpt: "The three files that control everything: astro.config.ts, site.config.ts, and cat.ts."
date: 2026-06-10
tags:
  - getting-started
order: 2
---

Most customization touches one of three files. The Astro config wires the adapter, the fonts, and the cache. The site config holds the title, the menu, and the address of your Inkstone. The theme file holds the design tokens.

```ts title="src/site.config.ts"
export const siteConfig = {
	title: "My Site",
	menu: ["/posts", "/notes", "/pages/about"],
	inkstone: "https://write.example.com",
};
```

> [!warning] Don't edit cat.css
> The stylesheet of the theme is generated. Change `cat.ts` instead and run `bun run theme:build`: what you write into the generated file is gone the next time somebody does.
