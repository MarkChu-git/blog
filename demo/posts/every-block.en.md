---
title: Every Block There Is
excerpt: Not a post, but a place to look at everything the editor can make.
date: 2026-01-05
unlisted: true
cover: case-for-static.webp
cover_alt: Laptop and coffee on a wooden table
cover_caption: Where most of it is [written](https://example.com)
cover_by: Ada Lovelace
seo_title: Every block of Inkstone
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

> [!info]
> The shop is closed on Mondays.

> [!summary]
> The whole of it in one line, and a second one for luck.

> [!example] For instance
> Somebody asks for a page and gets it.

> [!success]
> That is behind us.

> [!todo]
> Water the plants.

> [!question] And without a script?
> Then it is a link.

> [!important]
> Write down the key. It is `shown` once, and never again.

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

1. A list
   - in a list
2. and out of it

## A table

| Name  | What it is            | How many |
| ----- | --------------------- | -------- |
| Blog  | Posts and pages       | 11       |
| Notes | Whatever came to mind | 8        |

| Wide | wider | wider still | and wider than a telephone |
| ---- | ----- | ----------- | -------------------------- |
| One  | two   | three       | Four_five_six_seven_eight  |

: A table with a number {#tbl:wide}

## Links to other sites

:::bookmark {url="https://en.wikipedia.org/wiki/Inkstone" title="Inkstone" description="A stone mortar for the grinding and containment of ink." site="Wikipedia"}
What this site is _written_ on
:::

:::bookmark {url="https://music.163.com/#/song?id=186016" title="晴天" description="歌曲名《晴天》，由 周杰伦 演唱，收录于《叶惠美》专辑中" site="网易云音乐"}
:::

:::bookmark {url="https://www.deezer.com/track/3135556" title="Harder, Better, Faster, Stronger" description="Daft Punk - song - 2001" site="Deezer"}
:::

:::bookmark {url="https://www.mixcloud.com/somebody/an-hour-of-music/" title="An hour of music" description="by Somebody" site="Mixcloud"}
:::

:::bookmark {url="https://the-label-with-the-longest-name.bandcamp.com/album/a-record" title="A record" description="by Somebody" site="the-label-with-the-longest-name.bandcamp.com"}
:::

:::bookmark {url="https://social.example/@somebody/1" title="Somebody" description="Hello, everybody." site="Mastodon"}
:::

:::embed {src="https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ" title="Big Buck Bunny"}
Made with free software, all of it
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

:::gallery
![Geometric pattern carved into white paper](notes-on-simplicity.webp "Folded")
![Pencils and design tools on a desk](designing-with-constraints.webp "Sharpened")
:::

## Sounds and files

:::audio {src="key.mp3"}
A key that was never made
:::

:::audio {src="key.mp3" cover="small-tools.webp"}
The same with a picture
:::

:::file {src="answers.csv" name="answers.csv" size="82"}
Every answer
:::

## Said and sung

```conversation
Finger: Notes, please.
Browser: One moment, I will ask the server.
+ ⏳
Finger: You could have guessed.
+ 😶
Browser: （普通话）各位都好吧？我们都很想念你们，有空请到这儿来玩，再带上一位朋友。
```

> [!poem] Prefetch
> The page you have not asked for
> is already here.
> — Nobody

```html raw
<svg viewBox="0 0 100 10" width="100%" role="img" aria-label="A bar">
	<rect width="80" height="10" fill="currentColor" />
</svg>
```

## The rest

:::toggle What is behind this
Something that not everybody has to read.
:::

> A quotation that stands for itself.

A <mark>marked passage</mark> in a line.

$$e^{i\pi} + 1 = 0$$ {#eq:euler}

As [@eq:euler] says, and [@tbl:wide], and somebody long ago [@miller1968].

---

The end.

```bibtex references
@inproceedings{miller1968,
  title = {Response time in man-computer conversational transactions},
  author = {Miller, Robert B.},
  booktitle = {Fall Joint Computer Conference, Part I},
  pages = {267--277},
  year = {1968},
  doi = {10.1145/1476589.1476628}
}
```
