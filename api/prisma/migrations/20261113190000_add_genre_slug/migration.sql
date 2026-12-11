-- Add slug column to genres.
ALTER TABLE "genres"
ADD COLUMN "slug" TEXT NOT NULL;

-- Ensure every genre has a unique slug.
CREATE UNIQUE INDEX "genres_slug_key"
ON "genres"("slug");
