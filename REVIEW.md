# Review rules

Read by Claude Code Review and by `/code-review` from the default branch. These are the rules for
what counts as a finding in this repository. General project context lives in `AGENTS.md` and
`CLAUDE.md`.

## Sign-off bar

A pull request is signed off only when **zero verified Important findings** remain. Every finding
must be verified (reproduced or traced to `file:line`) before it counts. Nits never block.

## Severity

- **Important**: a bug that should be fixed before merging. A wrong result, a crash, a
  regression, a security hole, a broken accessibility requirement, a test that cannot fail, a CI
  step that passes while skipping the check it names, a rule in `AGENTS.md` that the change breaks.
- **Nit**: minor. Report at most five per review.
- **Pre-existing**: a bug that predates the change. Report it, do not block on it.

## Always check

- Behaviour claims come with `file:line` evidence. No guesses.
- New routes and pages have e2e coverage and appear in `tests/e2e/routes.ts` (derived from the seed).
- Output built from CMS strings is escaped; hrefs from CMS fields are sanitised.
- A change to a hook, workflow or script is exercised by a test, not only by reading it.
- Workflow actions are pinned to a full commit SHA with a version comment.
- No commit message, PR text or file carries a co-author trailer naming an AI model.
- No JavaScript files. TypeScript only (`.ts`, `.tsx`, `.astro`).
- Tests assert behaviour. A test that would pass if the feature were deleted is a finding.
- Code that runs in the Worker does not use Node-only APIs.

## Skip

- `src/ui/vendor/**` (vendored ReactBits; reviewed when updated, see its README).
- `bun.lock`, generated theme output (`src/ui/theme/linear.*`), snapshot images.
- Formatting. `vp check` owns it.
