# Vendored ReactBits

`src/ui/vendor/reactbits/` holds `BorderGlow` (unmodified) and `BranchedMenu` (TS+CSS source from reactbits.dev, `https://reactbits.dev/r/<Name>-TS-CSS.json`, with `LOCAL PATCH` markers), licence MIT + Commons Clause (`LICENSE.md` sits next to it; keep it). Using it in this site is fine; don't redistribute it as a component library. Don't edit vendored files beyond the documented patches: wrap them (see `ArticleOutline.tsx`) and pass colours as CSS variables. Unused vendored files are deleted, not kept.
