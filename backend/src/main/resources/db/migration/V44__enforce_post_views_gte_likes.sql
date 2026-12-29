UPDATE posts
SET views = likes
WHERE views < likes;

ALTER TABLE posts
    ADD CONSTRAINT posts_views_gte_likes CHECK (views >= likes);
