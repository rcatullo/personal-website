DROP INDEX IF EXISTS posts_slug_idx;
CREATE UNIQUE INDEX IF NOT EXISTS posts_slug_unique_idx ON posts (slug);
