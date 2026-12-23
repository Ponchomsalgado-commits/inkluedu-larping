-- Correo de recuperación (ticket A). No destructiva: solo añade columnas y una tabla.
ALTER TABLE "users"
  ADD COLUMN "recovery_email" VARCHAR(254),
  ADD COLUMN "recovery_email_verified_at" TIMESTAMPTZ(6);

-- CreateTable
CREATE TABLE "email_codes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "purpose" VARCHAR(20) NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "code_hash" VARCHAR(64) NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "used_at" TIMESTAMPTZ(6),
    "attempts" SMALLINT NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_codes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "email_codes_user_id_purpose_created_at_idx" ON "email_codes"("user_id", "purpose", "created_at");

-- AddForeignKey
ALTER TABLE "email_codes" ADD CONSTRAINT "email_codes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CHECK (Prisma no los expresa)
ALTER TABLE "email_codes"
  ADD CONSTRAINT "email_codes_purpose_check" CHECK ("purpose" IN ('VERIFY_RECOVERY','RESET_PASSWORD'));
