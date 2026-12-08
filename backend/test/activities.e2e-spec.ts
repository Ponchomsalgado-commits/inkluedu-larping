import { BadgesService } from '../src/badges/badges.service';
import { contenido, createTestApp, crearActividad, plantilla, registrar, resetDb, TestCtx } from './helpers';

describe('Plantillas y actividades (e2e)', () => {
  let ctx: TestCtx;
  beforeAll(async () => (ctx = await createTestApp()));
  afterAll(() => ctx.app.close());
  beforeEach(() => resetDb(ctx.prisma, ctx.app.get(BadgesService)));

  it('GET /templates devuelve las 3 plantillas semilla con schemaJson 2019-09', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const res = await ctx.http().get('/api/v1/templates').set(t.auth);
    expect(res.status).toBe(200);
    expect(res.body.map((x: any) => `${x.type}/${x.skin}`).sort()).toEqual([
      'opcion_multiple/rana_nenufar', 'seleccionar_objetivo/mariposa_flor', 'seleccionar_objetivo/rana_nenufar',
    ]);
    expect(Object.keys(res.body[0]).sort()).toEqual(['displayName', 'id', 'minAppVersion', 'schemaJson', 'skin', 'type']);
    expect(res.body[0].schemaJson.$schema).toBe('https://json-schema.org/draft/2019-09/schema');
  });

  it('crea actividad con la forma del contrato y settings por defecto', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const act = await crearActividad(ctx, t, { instructions: 'Lee con calma' });
    const res = await ctx.http().get(`/api/v1/activities/${act.id}`).set(t.auth);
    expect(Object.keys(res.body).sort()).toEqual(['archivedAt', 'contentJson', 'id', 'instructions', 'media', 'mediaKeys', 'settings', 'templateId', 'title']);
    expect(res.body.settings).toEqual({ letra: 20, espaciado: false });
    expect(res.body.instructions).toBe('Lee con calma');
    expect(res.body.archivedAt).toBeNull();
  });

  it('[7.1] contentJson con dos correctas -> 400 indicando el campo', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const tpl = await plantilla(ctx);
    const c = contenido(3);
    c.preguntas[1].opciones[0].correcta = true; // q2 con dos correctas
    const res = await ctx.http().post('/api/v1/activities').set(t.auth).send({ templateId: tpl.id, title: 'x', contentJson: c, mediaKeys: [] });
    expect(res.status).toBe(400);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.errors).toEqual(expect.arrayContaining([expect.objectContaining({ field: '/preguntas/1/opciones' })]));
  });

  it('contentJson inválido: sin correcta, ids repetidos, <3 preguntas, propiedades extra, texto largo', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const tpl = await plantilla(ctx);
    const post = (c: unknown) => ctx.http().post('/api/v1/activities').set(t.auth).send({ templateId: tpl.id, title: 'x', contentJson: c, mediaKeys: [] });

    const sinCorrecta = contenido(3);
    sinCorrecta.preguntas[0].opciones.forEach((o) => (o.correcta = false));
    expect((await post(sinCorrecta)).body.errors[0].field).toBe('/preguntas/0/opciones');

    const idRepetido = contenido(3);
    idRepetido.preguntas[2].id = 'q1';
    const r2 = await post(idRepetido);
    expect(r2.status).toBe(400);
    expect(r2.body.errors[0].field).toBe('/preguntas/2/id');

    const opcionRepetida = contenido(3);
    opcionRepetida.preguntas[0].opciones[1].id = 0;
    expect((await post(opcionRepetida)).status).toBe(400);

    expect((await post(contenido(2))).body.errors[0].field).toBe('/preguntas');

    const extra: any = contenido(3);
    extra.preguntas[0].opciones[0].pista = 'x';
    expect((await post(extra)).status).toBe(400);

    const largo = contenido(3);
    largo.preguntas[0].pregunta = 'x'.repeat(201);
    expect((await post(largo)).body.errors[0].field).toBe('/preguntas/0/pregunta');

    expect((await post({})).status).toBe(400);
    expect((await post('texto')).status).toBe(400);
    expect(await ctx.prisma.teacherActivity.count()).toBe(0);
  });

  it('actividad sin plantilla ni material -> 400; solo material -> 201 (D4)', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const vacio = await ctx.http().post('/api/v1/activities').set(t.auth).send({ title: 'x', mediaKeys: [] });
    expect(vacio.status).toBe(400);
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);
    const up = await ctx.http().post('/api/v1/media/upload').set(t.auth).attach('file', png, 'mapa.png');
    const solo = await ctx.http().post('/api/v1/activities').set(t.auth).send({ title: 'Solo material', mediaKeys: [up.body.key] });
    expect(solo.status).toBe(201);
    expect(solo.body.contentJson).toBeNull();
    expect(solo.body.templateId).toBeNull();
    expect(solo.body.media).toEqual([expect.objectContaining({ key: up.body.key, name: 'mapa.png', contentType: 'image/png', url: expect.stringContaining('http') })]);
    const list = await ctx.http().get('/api/v1/activities').set(t.auth);
    expect(list.body[0]).toEqual({
      id: solo.body.id, title: 'Solo material', template: null, mediaCount: 1, updatedAt: expect.any(String),
      questionCount: 0, assignedCount: 0, thumbnailUrl: expect.stringContaining(up.body.key), archivedAt: null,
    });
  });

  it('mediaKeys ajenas o inexistentes -> 400; contentJson sin plantilla -> 400', async () => {
    const a = await registrar(ctx, 'PROFESOR');
    const b = await registrar(ctx, 'PROFESOR');
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(8)]);
    const up = await ctx.http().post('/api/v1/media/upload').set(a.auth).attach('file', png, 'a.png');
    const tpl = await plantilla(ctx);
    const robo = await ctx.http().post('/api/v1/activities').set(b.auth).send({ templateId: tpl.id, title: 'x', contentJson: contenido(), mediaKeys: [up.body.key] });
    expect(robo.status).toBe(400);
    const sinTpl = await ctx.http().post('/api/v1/activities').set(b.auth).send({ title: 'x', contentJson: contenido(), mediaKeys: [] });
    expect(sinTpl.status).toBe(400);
  });

  it('settings (letra/espaciado): se guardan, se fusionan en PATCH y se validan (M-12)', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const act = await crearActividad(ctx, t, { settings: { letra: 28 } });
    let res = await ctx.http().get(`/api/v1/activities/${act.id}`).set(t.auth);
    expect(res.body.settings).toEqual({ letra: 28, espaciado: false });
    res = await ctx.http().patch(`/api/v1/activities/${act.id}`).set(t.auth).send({ settings: { espaciado: true } });
    expect(res.status).toBe(200);
    expect(res.body.settings).toEqual({ letra: 28, espaciado: true });
    expect((await ctx.http().patch(`/api/v1/activities/${act.id}`).set(t.auth).send({ settings: { letra: 500 } })).status).toBe(400);
  });

  it('PATCH revalida contenido, no toca la plantilla y archivar saca de la lista', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const act = await crearActividad(ctx, t);
    const tpl = await plantilla(ctx);
    const malo = contenido(3);
    malo.preguntas[0].opciones[2].correcta = true;
    expect((await ctx.http().patch(`/api/v1/activities/${act.id}`).set(t.auth).send({ contentJson: malo })).status).toBe(400);
    const ok = await ctx.http().patch(`/api/v1/activities/${act.id}`).set(t.auth).send({ title: 'Nuevo título', contentJson: contenido(4) });
    expect(ok.status).toBe(200);
    expect(ok.body.contentJson.preguntas).toHaveLength(4);
    expect((await ctx.prisma.gameTemplate.findUniqueOrThrow({ where: { id: tpl.id } })).schemaJson).toBeDefined();
    expect((await ctx.http().post(`/api/v1/activities/${act.id}/archive`).set(t.auth)).status).toBe(204);
    expect((await ctx.http().get('/api/v1/activities').set(t.auth)).body).toEqual([]);
    expect((await ctx.http().patch(`/api/v1/activities/${act.id}`).set(t.auth).send({ title: 'x' })).status).toBe(409);
    const detalle = await ctx.http().get(`/api/v1/activities/${act.id}`).set(t.auth);
    expect(detalle.body.archivedAt).not.toBeNull();
  });

  it('CHECK de la base: actividad sin (plantilla+contenido) ni material se rechaza aunque se salte la API', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    await expect(
      ctx.prisma.teacherActivity.create({ data: { teacherId: t.id, title: 'x', mediaKeys: [] } }),
    ).rejects.toThrow();
  });
});
