-- Apellidos del usuario (nullable: usuarios anteriores) e insignias elegidas para presumir.
ALTER TABLE "users"
  ADD COLUMN "last_name" VARCHAR(120),
  ADD COLUMN "showcase" TEXT[] NOT NULL DEFAULT '{}';

-- Conteo de asignaciones por actividad (GET /activities).
CREATE INDEX "idx_assignments_activity" ON "assignments"("activity_id");
