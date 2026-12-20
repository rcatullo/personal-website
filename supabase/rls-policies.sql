-- Row Level Security lockdown for the personal-website blog tables.
--
-- WHY: the site's write API previously had no authentication and the server
-- used the public anon key, so RLS must currently permit anon writes (and
-- anon reads of drafts) for the site to function. That means anyone with
-- the anon key (it ships in the browser bundle) can likely insert, update,
-- delete, and read drafts directly via the Supabase REST API, bypassing
-- the website entirely. The PR that adds this file fixes the website API,
-- but only these policies close the direct-database hole.
--
-- BEFORE RUNNING THIS, in order:
--   1. Add SUPABASE_SERVICE_ROLE_KEY to Vercel (Production + Preview).
--      Supabase dashboard -> Project Settings -> API -> service_role secret.
--      It is server-only; never prefix it with NEXT_PUBLIC_.
--   2. Merge/deploy the PR and verify admin login + create/edit/delete of
--      a test draft still work (the API route now writes with the
--      service-role key, which bypasses RLS).
--   3. Then run this file in the Supabase SQL editor.
--   4. Re-verify: published posts load for visitors, drafts list and
--      editing still work when signed in, and an anon REST query for
--      unpublished posts returns [].
--
-- If you run this before steps 1-2, admin writes and draft reads will
-- break (the server would still be using the anon key, which these
-- policies restrict to reading published posts).
--
-- Note: "authenticated" below is Supabase Auth, which this site does not
-- use (admin auth is NextAuth/Google + the service-role key server-side),
-- so no write policies are granted to anon or authenticated. With RLS
-- enabled and no policy for a command, that command is denied.

begin;

-- Inspect first if you want to see what is being replaced:
--   select tablename, policyname, cmd, roles, qual, with_check
--   from pg_policies
--   where schemaname = 'public' and tablename in ('posts', 'content');

alter table public.posts enable row level security;
alter table public.content enable row level security;

-- Drop every existing policy on both tables so no permissive policy
-- survives alongside the restrictive ones below.
do $$
declare
  pol record;
begin
  for pol in
    select tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('posts', 'content')
  loop
    execute format('drop policy %I on public.%I', pol.policyname, pol.tablename);
  end loop;
end $$;

-- Visitors (anon key) may read published posts only. No insert/update/
-- delete policies => writes with the anon key are denied.
create policy "Public can read published posts"
  on public.posts
  for select
  to anon, authenticated
  using (published = true);

-- Post bodies are readable only when the corresponding post is published.
create policy "Public can read content of published posts"
  on public.content
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.posts
      where posts.id = content.id
        and posts.published = true
    )
  );

-- Belt and braces: table-level grants. RLS already denies writes without
-- a policy, but revoking the grants makes the intent explicit. The
-- service_role key bypasses RLS and is unaffected.
grant select on public.posts, public.content to anon, authenticated;
revoke insert, update, delete on public.posts, public.content
  from anon, authenticated;

commit;
