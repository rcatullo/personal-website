# AGENTS.md

Rules for working in this repo. Lint and tests enforce most of them; the rest
are conventions every change must follow. When a rule here conflicts with
existing code, fix the code, not the rule, unless Ryan says otherwise.

## Rule hierarchy

1. **Ryan's explicit rules win over everything**: no comments, verb-first
   functions, snake_case domain-prefix files, no unexported helpers, an
   index on every table with the `{table}_{column}_idx` prefix pattern, 90%
   patch coverage and 90% coverage of the included server/logic code, slug
   lifecycle (draft slug follows title,
   freezes on publish, rename redirects), contact info never on the site.
2. **Everything else follows open-mfp** (`rcatullo/open-mfp`): its folder
   structure, naming, model/service/action/reducer conventions are the
   default. Where an inferred refactor-plan rule conflicts with open-mfp,
   open-mfp wins.
3. **Deviations from open-mfp** (Next.js or explicit-rule driven): actions
   and reducers live under `app/` instead of `src/`; files keep the
   domain-prefix suffix (`editor_actions.ts`, `post_service.ts`,
   `external_neon.ts`) instead of open-mfp's bare same-basename
   (`foods.js` in every layer); reducer functions stay verb-first
   (`reduceEditorState`) instead of slice-named (`foods`); no Redux store,
   `CALL_API` middleware, or `REQUEST/SUCCESS/FAILURE` triplets, because
   client state here is local `useReducer` state, not server resources;
   tests live in `tests/` instead of beside the file.

## Code style

- **No comments anywhere.** Code must be readable without them: clear names,
  small functions, obvious structure.
- **Functions start with a verb** (`getPost`, `validateSlug`, `buildErrorResponse`),
  including nested function declarations and `useCallback`/`useMemo`/`useDebounce` arrow
  assignments (`updateTitle`, never `handleTitleChange`). PascalCase names are
  exempt only for exported components in component files (`app/components/`,
  page/layout/error/not-found, `external/*.tsx`); everywhere else verb and
  banned-word rules apply.
  Banned words in function names (open-mfp, lint-enforced): `resolve`,
  `process`, `handle`, `helper`, `util`, `data`, `info`, `item`, `obj`,
  `record`, `entity`, `candidate`, `target`, `source`, `result`, `temp`,
  `remaining`. Name exactly what the function does and returns.
- **Files are snake_case with a domain prefix** (`post_service.ts`,
  `post_model.ts`, `editor_actions.ts`, `editor_reducer.ts`). Files in `external/` share the
  `external_` prefix. Exempt: PascalCase components and filenames Next.js
  requires (`page.tsx`, `layout.tsx`, `route.ts`, `middleware.ts`, configs).
- **No unexported helper functions.** Every function is exported, so it can be
  tested directly, including nested declarations and arrow assignments. If a
  helper is only used once, inline it or export it. Named `useCallback`/
  `useMemo`/`useDebounce` assignments inside a component are the one exception: they are
  hook-bound event wiring that cannot be exported, so they are checked for
  verb-first and banned words but not for export. Test-file helpers are also
  exempt from the export rule.
- **Prefer duplication over abstraction.** Do not build a shared abstraction
  until the duplication is proven painful; generic helpers are the exception
  below.

## Architecture

- **Models use strict bare verbs**, namespaced by the model file:
  `add`, `update`, `remove`, `get`, `getAll`, `getBy{Property}`,
  `getAllBy{Property}`. Never `addPost` inside `post_model.ts`. Models are
  thin wrappers over `models/db.ts` generics (open-mfp's `models/db.js`):
  CRUD only, no business logic, no parsing or branching on inputs, writes
  and updates by `id` only.
- **Services own all business logic** (validation, sorting, authorization
  decisions, error mapping inputs). Routes and components stay dumb.
- **Actions live in `app/actions/`** (`editor_actions.ts`,
  `posts_list_actions.ts`, ...): dumb action creators and dispatch helpers.
  Actions may call client services for async work; they never import models,
  components, or reducers, and they hold no business logic.
- **Reducers live in `app/reducers/`** (`editor_reducer.ts`,
  `posts_list_reducer.ts`, ...): dumb and pure, they only fold an action into
  the next state. Reducers import nothing but action and state types (type
  imports from `app/actions/`); no services, models, components, or effects.
  Action types are exported `SCREAMING_SNAKE_CASE` constants in the actions
  file (open-mfp pattern); reducers switch on the constants, never raw
  strings. Each actions file also default-exports its creators as one
  object, and each reducer default-exports the reducer function.
- **Components dispatch through actions**: components call action creators
  from `app/actions/` and pass the result to `dispatch`; they never construct
  action objects inline or import reducers' internals beyond the reducer
  function and initial state. Use actions/reducers when client state has
  real transitions (editor tabs, save status, conflicts); simple one-shot
  forms do not need them.
- **Routes are CRUD-only**: parse the request, call one service function,
  return its result or a typed error response.
- **Generic helpers are called utils** and live in `app/utils/`, which holds
  only generic, domain-free utilities, one function per file named after the
  function (`format_date.ts`, `slugify.ts`, as in open-mfp's `convert_unit.js`).
  `app/utils/` imports nothing from the rest of the app. Never create
  `helpers`, `common`, `shared`, `misc`, or `lib` files; a helper used by one
  file lives in that file (exported, per the no-unexported rule), and
  locality beats DRY.
- **Third-party dependencies are wrapped in `external/`** (`external_neon.ts`,
  `external_next_auth.ts`, ...). App, service, and model code never
  imports a third-party package directly when a wrapper exists.
- **Import boundaries** (lint-enforced): components, actions, and reducers
  never import models; actions may call client services but never import
  components or reducers; reducers import only action constants and types from `app/actions/`;
  services never import components; models never import services or
  components; `external/` never imports app, services, or models.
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
- **Migration filenames are unix timestamp only** in `db/migrations/`:
  `{timestamp}.sql`, nothing else (no number, no description), enforced by
  `scripts/check_table_indexes.mjs` in tests. Applied in filename order by
  `pnpm migrate` and recorded in `schema_migrations` by filename. Schema
  changes ship as a new migration, never by editing an applied one.
  Applying a migration to the live database is a separate, explicit step
  around merge time; renaming an applied migration requires updating its
  `schema_migrations` id in the same step.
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
- **90% coverage of the included server/logic code, and 90% patch coverage**,
  enforced in `pnpm test`. The total covers services, models, actions,
  reducers, utils, `external/*.ts`, `middleware.ts`, lint rules and the
  patch-coverage script; components, pages and routes are not in the total.
  Patch coverage counts every changed production file: a changed production
  file missing from the coverage report counts its changed executable lines
  as uncovered, so touching a component, page or route needs tests (and, if
  it should stay covered, a coverage-include entry) in the same PR. Tests,
  docs, config files, theme tokens and CSS are excluded from the patch check.
  New code ships with its tests in the same PR.
- **Branch protection**: `main` requires the Lint, Typecheck, Test, and Build
  CI checks to pass with the branch up to date. The dependency audit job
  fails on high-severity findings; a pnpm override lifts Next's pinned
  postcss to a patched release.
- One fix per PR. **Verify the site visually before each merge** (screenshots
  of the affected pages, inspected, not just a 200 status), and check the
  live site again after merging.

## Content and privacy

- **Contact info never appears on the site**: no email address, phone number,
  or `mailto:` link in pages, footer, README, or metadata. Visitors reach
  Ryan through the contact form and the GitHub link only.
- Drafts are never publicly readable; admin write APIs require auth.
- Slug lifecycle (Ghost model): a draft's slug follows its title on save
  unless manually set in the editor (`posts.slug_manual`); publishing
  freezes the slug; renaming a published post writes a `post_redirects`
  row so the old slug permanently redirects to the current one. Draft slug
  collisions get a numeric suffix instead of failing autosave.
- Do not delete Ryan's content (posts, in-repo `.mdx` files) without his
  explicit confirmation.

## Backup and restore

- `pnpm backup --out <file>` (or `--out=<file>`) exports `posts`,
  `post_redirects`, `contact_messages`, and `schema_migrations` as JSON
  through the allowlist in `scripts/export_backup.mjs`; add new tables and
  columns there when the schema grows. The file is written mode `0600`.
  Backups contain drafts and contact messages: never commit one
  (`*backup*.json` is gitignored).
- `pnpm restore <file>` is a dry run and writes nothing; it prints the
  database host from the configured URL. `--apply` additionally requires
  `--confirm=<host>` matching that host, pre-validates every row before
  writing, upserts by `id`, and resets identity sequences; run
  `pnpm migrate` first so the target schema is current, and drill restores
  into a throwaway Neon branch, never straight into production.
