-- Fecha de entrega opcional (issue #20): NULL = sin fecha límite.
ALTER TABLE "assignments" ALTER COLUMN "due_date" DROP NOT NULL;
