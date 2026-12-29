# Tests

Everything runs through `bun run test` (Vitest projects: unit, component, property, schema, astro, worker, tooling, bench) and Playwright (`bun run test:e2e`, `test:aria`, `test:visual`, `test:resilience`). CI runs them sharded, on a page of every kind for a change and on every page once a day (`EVERY_PAGE=1`; `tests/e2e/routes.ts`). The visual ones only run when CI is started by hand.

Playwright needs the site with the demo texts: `bun run build:demo`, then `./scripts/preview-demo.sh`, which starts a local Inkstone and the built site in front of it.

## Replacing the demo content

The specs do not know your posts. They know _roles_ ("the long article", "a draft", "a doc"), and `tests/support/picks.ts` is the one place that maps a role to a slug in `demo/`. Most specs use it; the ARIA specs, the series pages and a few URL-encoding cases and `config/lighthouserc.json` (the article URL) still name a slug or title directly, and fail with that literal in the message if there is no such text any more.

After you replace the texts:

1. Edit `PICKS` in `tests/support/picks.ts`. A pick that does not exist fails on import, naming the role.
2. Routes need no change: `tests/e2e/routes.ts` derives every public route, category, tag and series from `demo/`.
3. Regenerate the baselines that snapshot the content itself: `bun run test:aria -- --update-snapshots`, and the visual baselines (see `tests/visual/README.md`). Review the diff; those files are meant to change when your content does.

What stays as it is on purpose: the menu labels (Writing, Notes, Series, About) that the navigation tests check, and the synthetic fixtures in component and unit tests, which never read `demo/`. Unit tests that need an Inkstone pretend to have one (`tests/support/inkstone.ts`).
