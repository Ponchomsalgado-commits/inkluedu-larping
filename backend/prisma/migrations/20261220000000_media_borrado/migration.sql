-- Borrado suave del material del profesor (issue #13).
ALTER TABLE "media" ADD COLUMN "deleted_at" TIMESTAMPTZ(6);
