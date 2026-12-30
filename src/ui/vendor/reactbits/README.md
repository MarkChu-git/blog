# Vendored from React Bits

Source: https://reactbits.dev (https://github.com/DavidHDev/react-bits), the
`TS-CSS` variants, copied unmodified apart from the local patches below.

| File | Component |
| --- | --- |
| `BranchedMenu.tsx` / `BranchedMenu.css` | BranchedMenu (needs `@hugeicons/*`), **locally patched**, see below |
| `BorderGlow.tsx` / `BorderGlow.css` | BorderGlow, unmodified |

License: MIT + Commons Clause, see `LICENSE.md` (Copyright (c) 2026 David Haz).
Using the components in this website is allowed; selling, sublicensing or
redistributing the components themselves (alone, in a bundle or as a port) is
not. Keep `LICENSE.md` next to the code.

Rules for this folder:

- Don't edit the vendored files (apart from the documented local patches below). Wrap them (see
  `src/features/article/ArticleOutline.tsx` and `src/ui/Glow.tsx`) so they can be re-fetched and diffed:
  `https://reactbits.dev/r/<Name>-TS-CSS.json`.
- Only TypeScript variants. Only components that run without extra
  dependencies, or whose dependency we are happy to ship.

## Local patches

Marked `LOCAL PATCH` in the source; re-apply after re-fetching.

- `BranchedMenu.css`: the branch label wraps to two lines (line clamp) instead of cutting at one line with an ellipsis.
- `BranchedMenu.css`: the head of an open section is not darker than the others; only the current row is.
- `BranchedMenu.tsx`: optional controlled `active` prop (for scroll-spy); a
  section opens when the active value moves into it; a section head (also a plain
  row) counts as active when `active` equals its own `value`, and gets the marker.
