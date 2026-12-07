-- Foto y banner de perfil: identificadores del catálogo de assets (sin archivos de usuarios).
ALTER TABLE "users"
  ADD COLUMN "avatar_id" VARCHAR(40),
  ADD COLUMN "banner_id" VARCHAR(40);
