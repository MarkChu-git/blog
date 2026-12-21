# Contributing

This repo uses **GitHub Flow** and [Conventional Commits](https://www.conventionalcommits.org/).

## Branching (GitHub Flow)

`main` is always deployable. All work happens on short-lived branches and lands via pull request.

```
main (protected, always deployable)
  │
  ├── feature/user-auth      → PR → merge to main
  ├── feature/payment-flow   → PR → merge to main
  └── fix/login-bug          → PR → merge to main
```

Rules:

- Create feature branches from the latest `main`
- Open a PR when the change is ready for review
- Merge after review and CI pass
- Deploy immediately after merge

### Branch names

```
feature/user-authentication
feature/JIRA-123-payment-integration
fix/login-redirect-loop
hotfix/critical-security-patch
release/1.2.0
experiment/new-caching-strategy
poc/graphql-migration
```

### Start a feature

```bash
git checkout main
git pull origin main
git checkout -b feature/user-auth
# ... make changes ...
git add .
git commit -m "feat(auth): implement OAuth2 login"
git push -u origin feature/user-auth
```

## Commits

```
<type>(<scope>): <subject>

[optional body]

[optional footer(s)]
```

| Type       | Use for                      |
| ---------- | ---------------------------- |
| `feat`     | New feature                  |
| `fix`      | Bug fix                      |
| `docs`     | Documentation                |
| `style`    | Formatting only              |
| `refactor` | Refactor, no behavior change |
| `test`     | Tests                        |
| `chore`    | Maintenance                  |
| `perf`     | Performance                  |
| `ci`       | CI/CD                        |
| `revert`   | Revert a previous commit     |

Subject: imperative mood, no trailing period, about 50 characters. Body explains **why**, not what.

```
# bad
git commit -m "fixed stuff"

# good
git commit -m "fix(api): retry requests on 503 Service Unavailable

The external API occasionally returns 503 during peak hours.
Added exponential backoff with a max of 3 attempts.

Closes #123"
```

To use the repo commit template locally:

```bash
git config commit.template .github/.gitmessage
```

## Pull requests

Title format: `<type>(<scope>): <description>`

```
feat(auth): add SSO support for enterprise users
fix(api): resolve race condition in order processing
docs(api): add OpenAPI specification for v2 endpoints
```

Keep PRs focused and preferably under ~500 lines. Rebase onto `main` before opening or updating a PR if the branch is yours alone.

### Merge vs rebase

- **Rebase** your local feature branch onto `origin/main` to stay current
- **Merge** (via PR) into `main` so shared history stays intact
- Never rebase `main`, protected branches, or branches others have based work on
- If a pushed feature branch was rebased, use `git push --force-with-lease` — never force-push `main`

```bash
git checkout feature/user-auth
git fetch origin
git rebase origin/main
```

## Releases

Semantic versioning: `MAJOR.MINOR.PATCH`

```bash
git tag -a v1.2.0 -m "Release v1.2.0"
git push origin v1.2.0
```

## Anti-patterns

- Do not commit directly to `main`
- Do not commit secrets (`.env`, `.dev.vars`, keys)
- Do not write vague messages (`update`, `fix`, `WIP`)
- Do not rewrite public history on shared branches
- Do not keep feature branches alive for weeks
