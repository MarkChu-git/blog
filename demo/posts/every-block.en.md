---
title: Every Block There Is
excerpt: Not a post, but a place to look at everything the editor can make.
date: 2026-01-05
unlisted: true
cover: case-for-static.webp
cover_alt: Laptop and coffee on a wooden table
tags:
  - tools
---

A paragraph with a [link](https://example.com), some `code`, **bold** and _italic_ words, and a remark at the foot of the page.[^1] Another one follows later.[^two]

[^1]: A footnote may have a [link](https://example.com) of its own.

[^two]: It is numbered by where it is mentioned.

## Code

```ts title="src/answer.ts"
export const answer = (question: string) => question.length < 42;
```

```
No language, no name.
```

## Callouts

> [!note]
> A note without a title.

> [!tip] With a title
> And a second line with `code`.

> [!warning]
> Mind the gap.

> [!danger] Stop
> This cannot be undone.

:::callout 🐈 {color="grey"}
A sign of the writer's own.
:::

## Lists

- [x] Done
- [ ] Not done yet

- First

  ```sh
  echo "code in a list"
  ```

- Second

## A table

| Name  | What it is            | How many |
| ----- | --------------------- | -------- |
| Blog  | Posts and pages       | 11       |
| Notes | Whatever came to mind | 8        |

## Links to other sites

:::bookmark {url="https://en.wikipedia.org/wiki/Inkstone" title="Inkstone" description="A stone mortar for the grinding and containment of ink." site="Wikipedia"}
:::

:::embed {src="https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ" title="Big Buck Bunny"}
Big Buck Bunny
:::

:::button {href="/posts"}
All posts
:::

## Pictures

![A desk lamp in front of a plain green wall](series-just-enough.webp "A lamp, waiting.")

:::gallery
![Geometric pattern carved into white paper](notes-on-simplicity.webp)
![Pencils and design tools on a desk](designing-with-constraints.webp)

Two next to each other
:::

## The rest

:::toggle What is behind this
Something that not everybody has to read.
:::

> A quotation that stands for itself.

A <mark>marked passage</mark> in a line.

$$e^{i\pi} + 1 = 0$$ {#eq:euler}

As [@eq:euler] says.

---

The end.
