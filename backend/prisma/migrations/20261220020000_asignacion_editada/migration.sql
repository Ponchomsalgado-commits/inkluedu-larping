-- Edición de lo ya publicado (issue #15): cuándo cambió por última vez.
ALTER TABLE "assignments" ADD COLUMN "edited_at" TIMESTAMPTZ(6);
