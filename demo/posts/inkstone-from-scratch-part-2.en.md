---
title: "Inkstone from Scratch, Part 2: Rendering What You Wrote"
excerpt: Inkstone hands your site clean HTML with a few well-named classes. That sounds limiting until you realize you can draw any block as any component.
date: 2026-10-05
series: inkstone-from-scratch
category: development
tags:
  - webdev
---

In part 1 we laid out the spaces. Now the fun part: turning writing into pages. Inkstone keeps every text as Markdown, and its site API answers with the same text as HTML, once for each language.

## Why not just print the HTML

Printing it as it comes is the quickest way to a working page, and it is a fine place to stop. But then a code block looks the way somebody else decided. Ask the API with `?draws=cards,film` and it leaves its own styles out: a code block is `<pre><code class="language-ts">`, a callout is a `div` with a name, and what they look like is up to you.

The payoff shows up the first time you redesign. The writing doesn't change; only the components that draw it do.

## Drawing a block yourself

The HTML is parsed once on the server and cut into pieces. Plain text goes out as it came, and the rest is given to a component. The code samples in this series are drawn by exactly this mechanism:

```ts
import { piecesOf } from "../inkstone/html";

// Whatever is only text stays one piece of HTML
for (const piece of piecesOf(post.html)) {
	if (piece.kind === "code") {
		highlight(piece.code, piece.language);
	}
}
```

> [!note]
> Blocks without a component of their own still work. They are HTML like everything else, and a few lines of CSS give them the look of the page.

### Classes are the other half

Paragraphs, headings and lists come without any class, so the typography of an article is plain CSS. Everything that began as a block has a class starting with `kg-`, the names Ghost uses. It took me an embarrassing amount of reading to find that out.

## The awkward bits

Nested lists render fine but are fiddly to author in any editor, and three levels deep nobody remembers where they are. My rule: if a list needs three levels, it's not a list, it's an outline, and outlines belong in headings.

Tables are wider than phones. Let them scroll by themselves, not the page around them. Worth knowing before you promise one in a post.

Part 3 covers deployment: where the writing lives, where the site lives, and why the JavaScript regex engine matters for syntax highlighting on Workers.
