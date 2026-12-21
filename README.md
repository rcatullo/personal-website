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
