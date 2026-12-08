import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { BadgesService } from '../src/badges/badges.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { configureApp } from '../src/setup';

export interface TestCtx {
  app: INestApplication;
  prisma: PrismaService;
  http: () => ReturnType<typeof request>;
  module: TestingModule;
}

export async function createTestApp(
  overrides?: (b: ReturnType<typeof Test.createTestingModule>) => void,
  env: Record<string, string> = {},
): Promise<TestCtx> {
  Object.assign(process.env, env);
  const builder = Test.createTestingModule({ imports: [AppModule] });
  overrides?.(builder);
  const module = await builder.compile();
  const app = module.createNestApplication();
  configureApp(app);
  await app.init();
  const prisma = app.get(PrismaService);
  return { app, prisma, module, http: () => request(app.getHttpServer()) };
}

/** Vacía los datos de usuario (conserva el catálogo: plantillas y badges). */
export async function resetDb(prisma: PrismaService, badges?: BadgesService) {
  await badges?.whenIdle();
  await prisma.$executeRawUnsafe(
    'TRUNCATE users, refresh_tokens, classrooms, classroom_members, media, teacher_activities, assignments, attempts, attempt_answers, student_badges, assignment_material_views, guardian_grants CASCADE',
  );
}

let seq = 0;
export async function registrar(ctx: TestCtx, role: 'PROFESOR' | 'ESTUDIANTE', name?: string) {
  seq++;
  const email = `${role.toLowerCase()}${seq}-${Date.now()}@test.local`;
  const res = await ctx.http().post('/api/v1/auth/registro').send({ email, password: 'Password123', name: name ?? `${role} ${seq}`, lastName: 'Apellido Prueba', role });
  if (res.status !== 201) throw new Error(`registro falló: ${res.status} ${JSON.stringify(res.body)}`);
  return {
    id: res.body.user.id as string,
    email,
    token: res.body.accessToken as string,
    refreshToken: res.body.refreshToken as string,
    auth: { Authorization: `Bearer ${res.body.accessToken}` },
  };
}

export type Actor = Awaited<ReturnType<typeof registrar>>;

export function contenido(n = 3, correctaIdx = 1) {
  return {
    preguntas: Array.from({ length: n }, (_, i) => ({
      id: `q${i + 1}`,
      pregunta: `Pregunta ${i + 1}`,
      opciones: [0, 1, 2].map((id) => ({ id, texto: `Opción ${id}`, correcta: id === correctaIdx })),
    })),
  };
}

export async function plantilla(ctx: TestCtx, type = 'seleccionar_objetivo', skin = 'rana_nenufar') {
  return ctx.prisma.gameTemplate.findFirstOrThrow({ where: { type, skin } });
}

export async function crearActividad(ctx: TestCtx, teacher: Actor, extra: Record<string, unknown> = {}) {
  const t = await plantilla(ctx);
  const res = await ctx
    .http()
    .post('/api/v1/activities')
    .set(teacher.auth)
    .send({ templateId: t.id, title: 'Actividad de prueba', contentJson: contenido(3), mediaKeys: [], ...extra });
  if (res.status !== 201) throw new Error(`actividad falló: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body as { id: string };
}

export async function crearSalon(ctx: TestCtx, teacher: Actor, type: 'GRUPO' | 'INDIVIDUAL' = 'GRUPO') {
  const res = await ctx.http().post('/api/v1/classrooms').set(teacher.auth).send({ name: 'Salón 1', type });
  if (res.status !== 201) throw new Error(`salón falló: ${res.status}`);
  return res.body as { id: string; joinCode: string };
}

export async function unirse(ctx: TestCtx, student: Actor, joinCode: string) {
  return ctx.http().post('/api/v1/classrooms/join').set(student.auth).send({ joinCode });
}

export async function publicar(
  ctx: TestCtx, teacher: Actor, activityId: string, classroomId: string, dueDate?: string, allowLate?: boolean,
) {
  const res = await ctx
    .http()
    .post('/api/v1/assignments')
    .set(teacher.auth)
    .send({ activityId, classroomId, dueDate: dueDate ?? new Date(Date.now() + 7 * 86400000).toISOString(), allowLate });
  if (res.status !== 201) throw new Error(`asignación falló: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body as { id: string };
}

/** Flujo completo: profesor, salón de grupo, alumno unido, actividad y asignación. */
export async function escenario(ctx: TestCtx, opts: { dueDate?: string; allowLate?: boolean } = {}) {
  const teacher = await registrar(ctx, 'PROFESOR');
  const student = await registrar(ctx, 'ESTUDIANTE');
  const salon = await crearSalon(ctx, teacher);
  await unirse(ctx, student, salon.joinCode);
  const act = await crearActividad(ctx, teacher);
  const asg = await publicar(ctx, teacher, act.id, salon.id, opts.dueDate, opts.allowLate);
  return { teacher, student, salon, act, asg };
}

export const respuestasCorrectas = (n = 3, opcion = 1) =>
  Array.from({ length: n }, (_, i) => ({ preguntaId: `q${i + 1}`, opcionId: opcion, responseMs: 1200 }));

export async function esperar<T>(fn: () => Promise<T | undefined | false>, ms = 5000): Promise<T> {
  const fin = Date.now() + ms;
  for (;;) {
    const v = await fn();
    if (v) return v as T;
    if (Date.now() > fin) throw new Error('timeout esperando condición');
    await new Promise((r) => setTimeout(r, 50));
  }
}
