# Third-party notices

This repository is licensed under the [Apache License 2.0](LICENSE). It contains, or builds on, the following third-party material, which keeps its own terms.

## Vendored source: React Bits (MIT + Commons Clause)

`src/ui/vendor/reactbits/` holds TypeScript and CSS from [React Bits](https://reactbits.dev) (Copyright (c) 2026 David Haz), copied from its TS-CSS registry, with local patches marked `LOCAL PATCH` in the source. Its licence text is kept next to the code in [`src/ui/vendor/reactbits/LICENSE.md`](src/ui/vendor/reactbits/LICENSE.md).

| File                                                                   | Used by                                        |
| ---------------------------------------------------------------------- | ---------------------------------------------- |
| `BranchedMenu.tsx`, `BranchedMenu.css` (with documented local patches) | the article outline                            |
| `BorderGlow.tsx`, `BorderGlow.css` (unmodified)                        | the masthead and the cards (`src/ui/Glow.tsx`) |

**These files are not under Apache-2.0.** The Commons Clause condition allows using them in an application, website or product, including commercial ones, but not selling, sublicensing or redistributing "the components themselves, whether alone, in a bundle, or as a ported version".

What that means for you:

- Building and deploying a site from this template is within the licence.
- Making your fork's repository public redistributes these files with it. This template ships them as they are; whether that is acceptable for your fork is your decision, and a lawyer's, not this file's.
- Do not extract these files into a component library, package or template pack.
- To avoid the question, delete the components and their call sites (`ArticleOutline.tsx`, `Glow.tsx`) or replace it with your own.

## Runtime dependencies

Production dependencies are checked against an allowlist by `bun run check:licenses` (policy in `config/license-policy.json`, run in CI). The allowed licences are permissive ones (MIT, Apache-2.0, BSD, ISC, and similar). Three exceptions are reviewed by hand and explained in that file:

- `@fontsource-variable/*` (OFL-1.1): the site's fonts, see [Fonts](#fonts).
- `@img/sharp-libvips-*` (LGPL-3.0-or-later): prebuilt libvips loaded by `sharp` for image processing at build time, dynamically linked and not part of the Worker bundle.
- `@breezystack/lamejs` (LGPL-3.0): the MP3 encoder of Inkstone's speech recorder, a dependency of `@tuuhub/inkstone` as a whole. The site only imports `@tuuhub/inkstone/site`, so it is in neither the Worker nor what a browser gets.

The texts come from [Inkstone](https://github.com/TuuHub/inkstone) through its own client, `@tuuhub/inkstone`. Main frameworks, all MIT: [Astro](https://astro.build) and `@astrojs/cloudflare`, [React](https://react.dev), [Astryx](https://www.npmjs.com/package/@astryxdesign/core), [StyleX](https://stylexjs.com). The wall on the home page is drawn with [OGL](https://github.com/oframe/ogl), which is in the public domain (Unlicense).

## Fonts

Geist, Geist Mono (Copyright 2024 The Geist Project Authors) and Noto Sans SC (Google) come from the `@fontsource-variable/*` packages (`astro.config.ts`) and are served unmodified from your own origin. All three are licensed under the SIL Open Font License 1.1; the licence text is in each package.

## Language logos

The logos on code blocks come from [Simple Icons](https://simpleicons.org) (CC0-1.0). The logos themselves are trademarks of their owners, used here only to name the language.

## Origin

The project started as a fork of the EmDash blog template for Cloudflare ([emdash-cms/templates](https://github.com/emdash-cms/templates/tree/main/blog-cloudflare)). It no longer uses EmDash, but the setup of the Worker, the callouts and buttons in a text and parts of the layout descend from that template. The upstream repository carries its own LICENSE, which governs the parts derived from it, and the notice of EmDash is reproduced below.

```text
The MIT License

Copyright 2026 Cloudflare Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the “Software”), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED “AS IS”, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```
