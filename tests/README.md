# Tests

Everything runs through `bun run test` (Vitest projects: unit, component, property, plugin, schema, astro, worker, tooling, bench) and Playwright (`bun run test:e2e`, `test:aria`, `test:visual`, `test:resilience`). CI runs them all, sharded.

## Replacing the demo content

The specs do not know your posts. They know _roles_ ("the long article", "a draft", "a doc"), and `tests/support/seed-content.ts` is the one place that maps a role to a slug in `seed/seed.json`. Most specs use it; the ARIA specs, the series pages and a few URL-encoding cases, `config/lighthouserc.json` and `tests/tooling/lighthouse.test.ts` (the article URL) still name a slug or title directly, and fail with that literal in the message if the seed no longer has it.

After you replace the seed:

1. Edit `PICKS` in `tests/support/seed-content.ts`. A pick that does not exist fails on import, naming the role. `tests/schema/seed-content.test.ts` checks the rest (published, or a draft for `draft`).
2. Routes need no change: `tests/e2e/routes.ts` derives every public route, category, tag and series from the seed.
3. Regenerate the baselines that snapshot the content itself: `bun run test:aria -- --update-snapshots`, and the visual baselines (see `tests/visual/README.md`). Review the diff; those files are meant to change when your content does.
4. `tests/schema/__snapshots__/structure.test.ts.snap` lists the seed's structure; update it with `vp test run tests/schema -u`.

What stays as it is on purpose: the menu labels (Writing, Notes, Projects, About) that the navigation tests check, and the synthetic fixtures in component and unit tests, which never read the seed.
