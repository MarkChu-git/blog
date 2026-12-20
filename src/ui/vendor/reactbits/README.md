# Vendored from React Bits

Source: https://reactbits.dev (https://github.com/DavidHDev/react-bits), the
`TS-CSS` variants, copied unmodified.

| File | Component |
| --- | --- |
| `Aurora.tsx` / `Aurora.css` | Aurora (WebGL2, no dependencies) |
| `ShinyText.tsx` / `ShinyText.css` | ShinyText (no dependencies) |
| `SpotlightCard.tsx` / `SpotlightCard.css` | SpotlightCard (no dependencies) |

License: MIT + Commons Clause, see `LICENSE.md` (Copyright (c) 2026 David Haz).
Using the components in this website is allowed; selling, sublicensing or
redistributing the components themselves (alone, in a bundle or as a port) is
not. Keep `LICENSE.md` next to the code.

Rules for this folder:

- Don't edit the vendored files. Wrap them (see `src/ui/home/HeroBackdrop.tsx`,
  `src/ui/showcase/ProjectCard.tsx`) so they can be re-fetched and diffed:
  `https://reactbits.dev/r/<Name>-TS-CSS.json`.
- Only TypeScript variants. Only components that run without extra
  dependencies, or whose dependency we are happy to ship.
