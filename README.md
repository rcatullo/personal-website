# personal-website

Source for [rcatullo.com](https://rcatullo.com), built with Next.js 15 and React, hosted on Vercel, posts stored in Neon Postgres.

## Develop

```sh
pnpm install
pnpm dev
```

Environment variables are listed in `.env.example`. Database schema lives in unix-timestamp-named SQL files (`{timestamp}.sql`) under `db/migrations/`; apply with `pnpm migrate`.

## Verify

```sh
pnpm lint
pnpm exec tsc --noEmit
pnpm test
pnpm build
```

Lint enforces the codebase patterns (no comments, snake_case domain-prefix filenames, verb-first functions including nested and `useCallback`/`useMemo`/`useDebounce` assignments, no unexported helpers, import boundaries). Tests enforce 90% coverage of the included server/logic code (services, models, actions, reducers, utils, `external/*.ts`, `middleware.ts`, lint and patch-coverage scripts; components, pages and routes are not in the total) and 90% patch coverage across all changed production code, where changed production files missing from the coverage report count as uncovered (tests, docs, config, theme tokens and CSS are excluded from the patch check).

## Structure

- `app/` — routes, components, generic utils
- `models/` — strict-verb data models over generic db helpers
- `services/` — all business logic
- `app/actions/` — dumb action creators; `app/reducers/` — dumb reducers
- `external/` — third-party dependency wrappers
- `theme/` — color tokens
- `db/migrations/` — unix-timestamp-named SQL migrations

MIT Licensed.

## Backup and restore

Export a JSON backup of `posts`, `post_redirects`, `contact_messages`, and `schema_migrations`
(allowlisted tables and columns only, no credentials in the output):

```sh
NEON_DATABASE_URL=... pnpm backup --out backup.json
```

Restore is a dry run by default and writes nothing; it validates the file
and prints the row counts it would restore:

```sh
pnpm restore backup.json
```

Apply only against the intended database, after `pnpm migrate` has brought
its schema current. Restore upserts by `id`, so re-running it is idempotent,
and it resets identity sequences afterwards:

```sh
NEON_DATABASE_URL=... pnpm restore backup.json --apply
```

Drill: export from production, restore with `--apply` into a throwaway Neon
branch, then check post and redirect counts and open a restored post before
trusting the backup. Never commit a backup file; posts include drafts.
