# personal-website

Source for [rcatullo.com](https://rcatullo.com), built with Next.js 15 and React, hosted on Vercel, posts stored in Neon Postgres.

## Develop

```sh
pnpm install
pnpm dev
```

Environment variables are listed in `.env.example`. Database schema lives in numbered SQL files under `db/migrations/`; apply with `pnpm migrate`.

## Verify

```sh
pnpm lint
pnpm test
pnpm build
```

Lint enforces the codebase patterns (no comments, snake_case domain-prefix filenames, verb-first functions, no unexported helpers, import boundaries). Tests enforce 90% total and patch coverage.

## Structure

- `app/` — routes, components, generic utils
- `models/` — strict-verb data models over generic db helpers
- `services/` — all business logic
- `app/actions/` — dumb action creators; `app/reducers/` — dumb reducers
- `external/` — third-party dependency wrappers
- `theme/` — color tokens
- `db/migrations/` — numbered SQL migrations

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
