import 'reflect-metadata';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { seedCatalog } from './catalog/catalog';

/**
 * Datos SINTÉTICOS de demostración (nunca datos reales de menores). Idempotente.
 * Profesor: profe@demo.test · Alumnos: alumno1@demo.test, alumno2@demo.test · Contraseña: Demo12345
 * Salón de demostración con código fijo DEMA42.
 */
const PASSWORD = 'Demo12345';
export const DEMO_JOIN_CODE = 'DEMA42';

const pregunta = (n: number, texto: string, opciones: [string, boolean][]) => ({
  id: `q${n}`,
  pregunta: texto,
  opciones: opciones.map(([t, correcta], id) => ({ id, texto: t, correcta })),
});

const CONTENIDO_RANA = {
  preguntas: [
    pregunta(1, '¿Cuál es la capital de Francia?', [['Marbella', false], ['París', true], ['Madrid', false]]),
    pregunta(2, '¿Cuánto es 3 + 4?', [['6', false], ['7', true], ['8', false]]),
    pregunta(3, '¿Qué animal da la lana?', [['Oveja', true], ['Gato', false], ['Pez', false]]),
  ],
};
const CONTENIDO_OPCION_MULTIPLE = {
  preguntas: [
    pregunta(1, '¿De qué color es el cielo despejado?', [['Azul', true], ['Verde', false], ['Rojo', false], ['Negro', false]]),
    pregunta(2, '¿Cuántos días tiene una semana?', [['5', false], ['7', true], ['10', false]]),
    pregunta(3, '¿Qué necesitan las plantas para crecer?', [['Luz y agua', true], ['Solo ruido', false]]),
    pregunta(4, '¿Cuál es el planeta donde vivimos?', [['Marte', false], ['Tierra', true], ['Venus', false]]),
  ],
};

export async function seedDemo(prisma: PrismaClient) {
  await seedCatalog(prisma);
  const hash = await bcrypt.hash(PASSWORD, 10);
  // Nombres ficticios. El update fija nombre y apellidos (también en bases ya sembradas); nunca toca la contraseña.
  const user = (email: string, name: string, lastName: string, role: string) =>
    prisma.user.upsert({ where: { email }, update: { name, lastName }, create: { email, name, lastName, role, passwordHash: hash } });
  const profe = await user('profe@demo.test', 'Profe', 'Demo', 'PROFESOR');
  const alumno1 = await user('alumno1@demo.test', 'Ana', 'García López', 'ESTUDIANTE');
  const alumno2 = await user('alumno2@demo.test', 'Luis', 'Pérez Ramos', 'ESTUDIANTE');

  let salon = await prisma.classroom.findUnique({ where: { joinCode: DEMO_JOIN_CODE } });
  salon ??= await prisma.classroom.create({
    data: { teacherId: profe.id, name: 'Grupo Demo 3°A', type: 'GRUPO', joinCode: DEMO_JOIN_CODE },
  });
  for (const a of [alumno1, alumno2]) {
    await prisma.classroomMember.upsert({
      where: { classroomId_studentId: { classroomId: salon.id, studentId: a.id } },
      update: {},
      create: { classroomId: salon.id, studentId: a.id },
    });
  }

  const tpl = (type: string, skin: string) => prisma.gameTemplate.findUniqueOrThrow({ where: { type_skin: { type, skin } } });
  const actividad = async (title: string, templateId: string, contentJson: object, instructions: string) => {
    const existente = await prisma.teacherActivity.findFirst({ where: { teacherId: profe.id, title } });
    return (
      existente ??
      prisma.teacherActivity.create({
        data: { teacherId: profe.id, templateId, title, contentJson, mediaKeys: [], instructions, settingsJson: { letra: 24, espaciado: true } },
      })
    );
  };
  const act1 = await actividad('Repaso general', (await tpl('seleccionar_objetivo', 'rana_nenufar')).id, CONTENIDO_RANA, 'Toca la respuesta que creas acertada. Sin prisa.');
  await actividad('Naturaleza y ciencias', (await tpl('opcion_multiple', 'rana_nenufar')).id, CONTENIDO_OPCION_MULTIPLE, 'Elige una opción por pregunta.');

  if ((await prisma.assignment.count({ where: { classroomId: salon.id } })) === 0) {
    await prisma.assignment.create({
      data: {
        activityId: act1.id,
        classroomId: salon.id,
        title: act1.title,
        templateType: 'seleccionar_objetivo',
        templateSkin: 'rana_nenufar',
        contentSnapshot: act1.contentJson as object,
        mediaKeys: [],
        instructions: act1.instructions,
        settingsSnapshot: act1.settingsJson as object,
        dueDate: new Date(Date.now() + 7 * 86_400_000),
        allowLate: true,
      },
    });
  }
  return { profe: profe.email, alumnos: [alumno1.email, alumno2.email], joinCode: DEMO_JOIN_CODE };
}

if (require.main === module) {
  const prisma = new PrismaClient();
  seedDemo(prisma)
    .then((r) => console.log(`Seed listo. Profesor ${r.profe}, alumnos ${r.alumnos.join(', ')}, contraseña ${PASSWORD}, código de salón ${r.joinCode}`))
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
