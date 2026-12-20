# Visual regression

Pixel comparison of every public route, in light and dark, on a phone (`visual-phone`, Pixel 7) and
on a desktop (`visual-desktop`, 1440x900), plus individual components: callouts, code blocks, pull
quote, tag chips, project card, command palette, table of contents, theme toggle, masthead, footer,
search form and comments. Routes come from `tests/e2e/routes.ts` (drafts excluded).

## Status: comparison is not enforced yet

**No baselines are committed.** They cannot come from a laptop or a dev container: text rasterisation
(hinting, sub-pixel positioning, font fallback) differs between operating systems, fonts and
Chromium builds, and the path template has no `{platform}` suffix, so there is exactly one baseline
per screenshot and it only matches the machine class that recorded it. That machine class is CI's
`ubuntu-latest` runner.

So the `visual` job in `.github/workflows/ci.yml` works like this:

| `tests/visual/__screenshots__` holds | the job does                                                                                                                           |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| no images (today)                    | records every screenshot (`--update-snapshots=all`), **passes**, warns that nothing was compared                                       |
| images                               | compares (`--update-snapshots=none`): a diff over the threshold fails the job, and so does a screenshot that has no committed baseline |

Either way the recordings are uploaded: one `visual-baselines-shard-N` artifact per shard, merged
by the `visual-merge` job into a single `visual-baselines` artifact (kept 14 days). Until the
images are committed, the visual tests prove that every page and component renders and can be
captured, not that it looks the same as before.

### Commit the baselines (one command)

After a CI run of the branch has finished (the `visual-merge` job is the last one):

```bash
gh run download "$(gh run list --workflow ci.yml --branch "$(git branch --show-current)" --limit 1 --json databaseId --jq '.[0].databaseId')" \
  -n visual-baselines -D tests/visual/__screenshots__ \
  && git add tests/visual/__screenshots__ && git commit -m "test(visual): record baselines from CI"
```

Look at a few images before committing, then push: the next run compares against them, and a
screenshot that has no committed baseline fails the job instead of recording itself.

To accept an intentional visual change, or to add a visual test, re-record **all** baselines:
`git rm -r tests/visual/__screenshots__`, push, wait for CI to record them again (the job passes
and warns while the folder is empty), and run the command above. Deleting only some images does
not work: as long as one `.webp` is committed the job compares and fails on the missing ones, and
records nothing. The deleted folder shows up in the diff, so the re-record is a visible decision.

**Never commit images produced by `bun run test:visual -- --update-snapshots` on your own machine.**
They would fail on CI (and cannot be told apart from a real regression there).

## Running locally

```bash
bun run build && bunx astro preview --background --port 4325
PORT=4325 bun run test:visual -- --update-snapshots=all   # try it: records into an untracked folder
PORT=4325 bun run test:visual                            # compare against what you just recorded
```

That checks the suite and your change on your machine. Delete `tests/visual/__screenshots__` before
you commit.

## Threshold

`maxDiffPixelRatio` is 1% (`playwright.config.ts`, `expect.toHaveScreenshot`). On one machine two
consecutive runs of this suite were pixel-identical (0 differing pixels), so the tolerance is not
there to hide flakiness; it only absorbs sub-pixel anti-aliasing differences between two CI runner
instances of the same image. 1% of a full-page screenshot is a few rows of text, so a moved
element, a changed colour or a missing section still fails. Tighten it once a few CI runs show the
real noise floor.

## What is made deterministic

- **Dates and the year.** Entries are stamped with the moment the database was seeded and the
  footer prints the current year. `tests/support/stabilize.ts` rewrites both to fixed text of the
  same shape before capture.
- **The WebGL aurora** on the home page is hidden (`canvas { visibility: hidden }`); the CSS
  gradient behind it stays.
- **Motion.** The projects set `reducedMotion: "reduce"` and every screenshot uses
  `animations: "disabled"`, so load-in, scroll reveals and the theme view transition cannot be
  caught mid-flight.
- **Fonts.** Capture waits for `document.fonts.ready`, hydration and `networkidle`.
- **Theme.** Set the way the site's own toggle does it (the `theme` cookie) and matched with
  `prefers-color-scheme`.

## Things that change every baseline at once

- A different seed: list order follows the millisecond each entry was inserted.
- A different font build or Chromium version (Playwright update).
- A change to `src/ui/theme/linear.ts` (colour or type tokens).

## Flakes

The local preview runs on SQLite inside workerd. Under several parallel workers it can answer
`SQLITE_BUSY` ("database is locked"), which the site turns into a 404 for a page that exists or
into an empty search. CI runs two workers with one retry; locally prefer `--workers=1` or `2`.
