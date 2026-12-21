ALTER TABLE posts ADD COLUMN IF NOT EXISTS markdown text NOT NULL DEFAULT '';
UPDATE posts SET markdown = content.markdown FROM content WHERE content.id = posts.id;
DROP TABLE IF EXISTS content;
