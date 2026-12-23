-- Insignias con niveles: umbral de cada nivel en el catálogo y nivel alcanzado por alumno.
ALTER TABLE "badges" ADD COLUMN "thresholds" INTEGER[] NOT NULL DEFAULT ARRAY[1];
ALTER TABLE "student_badges" ADD COLUMN "level" SMALLINT NOT NULL DEFAULT 1;

-- Las tres insignias que ya existían y ahora tienen niveles: el nivel sale de su contador.
-- (El resto del catálogo y sus umbrales los pone el seed al arrancar.)
UPDATE "student_badges" sb
SET "level" = GREATEST(1, (
  SELECT COUNT(*)::int
  FROM unnest(
    CASE b."code"
      WHEN 'CONSTANCIA' THEN ARRAY[1, 5, 10, 20, 40]
      WHEN 'RACHA_SEMANAL' THEN ARRAY[2, 4, 8, 16, 32]
      WHEN 'EXPLORADOR' THEN ARRAY[1, 5, 15, 30]
      ELSE ARRAY[1]
    END
  ) AS t
  WHERE t <= sb."streak_count"
))
FROM "badges" b
WHERE b."id" = sb."badge_id";

-- Insignia «Contraseña renovada».
ALTER TABLE "users" ADD COLUMN "password_changed_at" TIMESTAMPTZ(6);

-- Mejor resultado en modo práctica (insignia «Superándote»).
CREATE TABLE "practice_results" (
  "assignment_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "score" INTEGER NOT NULL,
  "total" INTEGER NOT NULL,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "practice_results_pkey" PRIMARY KEY ("assignment_id", "student_id"),
  CONSTRAINT "practice_results_valid" CHECK ("total" > 0 AND "score" >= 0 AND "score" <= "total"),
  CONSTRAINT "practice_results_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "practice_results_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
