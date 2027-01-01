# What is asked of Inkstone

What an entry is stands in the root `AGENTS.md`.

- **Series and categories** are two fields of the space `blog` (`terms.ts`). What is typed there may be the name or the slug. A page with that slug is the description of the series: its title in each language, its excerpt, its share image as the cover.
- **Pages** with the slug `home`, `posts`, `notes`, `series` or `docs` hold the words of those lists (`intros.ts`); every other page is at `/pages/<slug>`.
- **A text** is HTML. `html.ts` cuts it into pieces, `Pieces.astro` draws those that have a look of their own here (code, callouts, buttons, pictures, links to other sites), and the rest goes out as it came: Inkstone has cleaned it. Footnotes are made here.
- **For agents** an entry is also Markdown at its address with `.md` (`markdown.ts`), made by Inkstone, and only where that is switched on there; `/llms.txt` lists them.
- **Photographs of Unsplash** (Inkstone finds them for the writer) stay at its address, as its terms want, in the sizes it makes (`src/utils/cover-image.ts`).
- **Addresses** are in `addresses.ts`: where an entry is, its share card, the same in the other language, and where to send somebody for a slug that has changed (301) or a translation that is missing (302).
- **Published:** Inkstone calls `/api/inkstone`, signed with the key of the space, and every page with the tag of that space is cleared from Cloudflare's cache.
