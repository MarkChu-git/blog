# Tests

Tooling tests that need a scanner (`semgrep`, `gitleaks`, `actionlint`, `shellcheck`) skip with a warning on a machine without it; CI sets `TOOLING_REQUIRE_BINARIES=1` so a missing scanner fails there instead. Opt-in tests that need the network or a long run (`AUDIT_LIVE=1`, `RENOVATE_VALIDATE=1`, `MUTATION=1`, `LOAD_URL`, `BUNDLE_URL`) are switched on by the CI job that runs them.

The browser tests look at a page of every kind in both languages (`ROUTE_KINDS` in `tests/e2e/routes.ts`), because pages of one kind share all of their code. `ci.yml` goes through every page once a day and when it is started by hand (`EVERY_PAGE=1`, which works locally too). So a check of a page goes over `CHECKED_ROUTES`, and what can be asked of one page is asked in one test: opening it is what takes the time. Before adding a check, look whether another spec already makes it.

The browser tests run against the built site with the demo texts (`bun run build:demo`, then `./scripts/preview-demo.sh`). A new Inkstone has new keys, and the preview reads them when it starts: start both again together.

## Mutation testing

`bun run test:mutation` changes the code in thousands of small ways and looks whether a test notices. The score has to stay at 95 or more (`config/stryker.config.json`), and the daily run fails under it. A new module that decides something without a browser goes into `mutate` there and into the list in `tests/tooling/mutation.test.ts`; every unit and property test takes part by itself. For one module: `bunx stryker run config/stryker.config.json --mutate src/link/song.ts`. A mutant that lives is a question about behaviour: answer it with a test of what a reader would notice, or take away code that makes no difference. Never with `Stryker disable`, and never with a test that only repeats the source.

## Models

Code whose answer depends on the order of events (a scroll, a press) is checked with models in `tests/model/`, not only with examples. `scripts/models.ts` runs them.

- **`*.tla.ts` is for tla-ts:** it visits every state there is within the values the types allow, so put the values on, before and after each limit into the types. It reads pure functions, imported from the code with their `.ts` ending: keep a decision in one (`follow` in `src/features/masthead/way.ts`, `decide` in `wall/hold.ts`) and the browser's events around it.
- **`*.tear.ts` is for tear:** it drives the real scripts (on a jsdom page whose layout the model gives) through random journeys and prints the shortest one that fails with a command to replay it.
- **A model that cannot fail proves nothing:** every model has a mistake in `MISTAKES` (`scripts/models.ts`), planted in a copy, that it has to find.
- **A pass is no proof of the program:** tla-ts covers the bounds and rules of the model, tear the journeys it took, and neither knows the browser's layout. What they find gets a browser test too (`tests/e2e/thoughts.spec.ts`).
- Both tools are young, so their versions are exact.
