-- El profesor decide por salón si los alumnos ven su correo (apagado por defecto, también en salones existentes).
ALTER TABLE "classrooms" ADD COLUMN "show_teacher_email" BOOLEAN NOT NULL DEFAULT false;
