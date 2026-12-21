# AGENTS.md

Rules for working in this repo. Lint and tests enforce most of them; the rest
are conventions every change must follow. When a rule here conflicts with
existing code, fix the code, not the rule, unless Ryan says otherwise.

## Code style

- **No comments anywhere.** Code must be readable without them: clear names,
  small functions, obvious structure.
- **Functions start with a verb** (`getPost`, `validateSlug`, `buildErrorResponse`).
- **Files are snake_case with a domain prefix** (`post_service.ts`,
  `post_model.ts`, `post_state.ts`). Files in `external/` share the
  `external_` prefix. Exempt: PascalCase components and filenames Next.js
  requires (`page.tsx`, `layout.tsx`, `route.ts`, `middleware.ts`, configs).
- **No unexported helper functions.** Every function is exported, so it can be
  tested directly. If a helper is only used once, inline it or export it.
- **Prefer duplication over abstraction.** Do not build a shared abstraction
  until the duplication is proven painful; generic helpers are the exception
  below.

## Architecture

- **Models use strict bare verbs**, namespaced by the model file:
  `add`, `update`, `remove`, `get`, `getAll`, `getBy{Property}`,
  `getAllBy{Property}`. Never `addPost` inside `post_model.ts`.
- **Services own all business logic** (validation, sorting, authorization
  decisions, error mapping inputs). Routes, components, and state stay dumb.
- **Actions and reducers are dumb**: they dispatch and fold state, nothing else.
- **Routes are CRUD-only**: parse the request, call one service function,
  return its result or a typed error response.
- **Generic helpers are called utils** and live in `app/utils/`, which holds
  only generic, domain-free utilities. `app/utils/` imports nothing from the
  rest of the app.
- **Third-party dependencies are wrapped in `external/`** (`external_neon.ts`,
  `external_next_auth.ts`, ...). App, service, model, and state code never
  imports a third-party package directly when a wrapper exists.
- **Import boundaries** (lint-enforced): components and state never import
  models; services never import components; models never import services or
  components; `external/` never imports app, services, models, or state.
- **Theme tokens only** for colors and shared visual values (`theme/`); no
  hard-coded hex values scattered through components.
- **Typed service errors**: services throw typed errors (validation, not
  found, conflict, unauthorized) and routes map them to status codes in one
  place. Error responses are generic; never leak internals to clients.
- **Single validated config**: all environment access goes through one config
  module that validates at startup. No `process.env` reads elsewhere.

## Database

- **No custom SQL in app code.** Fully general-purpose db helpers keyed by a
  properties object own all SQL (for example
  `db.getAllBy(table, { published: true })`). Models call helpers, never SQL.
- **Numbered SQL migrations** in `db/migrations/` (`0001_initial.sql`,
  `0002_...sql`, ...), applied in order by `pnpm migrate` and recorded in
  `schema_migrations`. Schema changes ship as a new migration, never by
  editing an applied one. Applying a migration to the live database is a
  separate, explicit step around merge time.
- **No `jsonb` columns.** Model data with real columns and tables.
- **Every table needs an index.** A primary key alone does not count; each
  live table must have at least one explicit `CREATE INDEX` in the
  migrations.
- **Index names are prefixed with the table name**:
  `{table}_{column}_idx`, multiple columns joined in order
  (`posts_published_published_at_idx`), and unique indexes use
  `{table}_{column}_unique_idx` (`posts_slug_unique_idx`).
  `scripts/check_table_indexes.mjs` enforces both index rules in tests.

## Tests and CI

- **Tests use nock for HTTP; no monkey patching.** Mock at the network or
  dependency boundary, never by stubbing module internals.
- **Test naming**: `describe` names the function under test, each `it` states
  a behavior and starts with "should".
- **90% coverage, both patch and total app coverage**, enforced in
  `pnpm test`. New code ships with its tests in the same PR.
- **Branch protection**: `main` requires the Lint, Typecheck, Test, and Build
  CI checks to pass with the branch up to date. The dependency audit job is
  non-blocking while Next pins a vulnerable postcss.
- One fix per PR. **Verify the site visually before each merge** (screenshots
  of the affected pages, inspected, not just a 200 status), and check the
  live site again after merging.

## Content and privacy

- **Contact info never appears on the site**: no email address, phone number,
  or `mailto:` link in pages, footer, README, or metadata. Visitors reach
  Ryan through the contact form and the GitHub link only.
- Drafts are never publicly readable; admin write APIs require auth.
- Do not delete Ryan's content (posts, in-repo `.mdx` files) without his
  explicit confirmation.
