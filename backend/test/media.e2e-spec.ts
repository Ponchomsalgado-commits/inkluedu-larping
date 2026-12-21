import { BadgesService } from '../src/badges/badges.service';
import { readdirSync } from 'node:fs';
import { crearActividad, crearSalon, createTestApp, publicar, registrar, resetDb, TestCtx, unirse } from './helpers';

const PNG = (extra = 64) => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(extra, 7)]);
const PDF = Buffer.from('%PDF-1.4\n%contenido de prueba\n');

describe('Media (e2e)', () => {
  let ctx: TestCtx;
  beforeAll(async () => (ctx = await createTestApp()));
  afterAll(() => ctx.app.close());
  beforeEach(() => resetDb(ctx.prisma, ctx.app.get(BadgesService)));

  const upload = (t: { auth: object }, buf: Buffer, name: string) =>
    ctx.http().post('/api/v1/media/upload').set(t.auth as any).attach('file', buf, name);

  it('sube un PNG: 201 con forma del contrato y URL firmada que descarga los mismos bytes', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const png = PNG(2048);
    const res = await upload(t, png, 'dibujo.png');
    expect(res.status).toBe(201);
    expect(Object.keys(res.body).sort()).toEqual(['contentType', 'key', 'name', 'sizeBytes', 'url']);
    expect(res.body).toMatchObject({ name: 'dibujo.png', contentType: 'image/png', sizeBytes: png.length });
    const file = await ctx.http().get(res.body.url.replace('http://localhost:3000', ''));
    expect(file.status).toBe(200);
    expect(file.headers['content-type']).toBe('image/png');
    expect(Buffer.compare(file.body, png)).toBe(0);
  });

  it('URL firmada alterada o expirada -> 403', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const res = await upload(t, PDF, 'guia.pdf');
    const url = new URL(res.body.url);
    const path = url.pathname + url.search;
    expect((await ctx.http().get(path.replace(/sig=[0-9a-f]{4}/, 'sig=0000'))).status).toBe(403);
    expect((await ctx.http().get(path.replace(/exp=\d+/, 'exp=1'))).status).toBe(403);
    const sinFirma = await ctx.http().get(`/api/v1/media/file?key=${res.body.key}`);
    expect(sinFirma.status).toBe(403);
    expect(sinFirma.headers['content-type']).toContain('application/problem+json');
  });

  it('valida el tipo REAL (magic bytes): ejecutable renombrado a .png -> 400', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const exe = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(200, 1)]);
    const r = await upload(t, exe, 'virus.png');
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('UNSUPPORTED_FILE');
    expect((await upload(t, PNG(), 'foto.pdf')).status).toBe(400); // PNG con extensión pdf
    expect((await upload(t, Buffer.concat([Buffer.from('hola'), Buffer.alloc(10)]), 'nota.txt')).status).toBe(400); // NUL en "txt"
    expect(await ctx.prisma.media.count()).toBe(0);
  });

  it('rechaza extensiones fuera de la lista y acepta txt real y otros formatos por magic bytes', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    expect((await upload(t, Buffer.from('<html>'), 'x.html')).status).toBe(400);
    expect((await upload(t, Buffer.from('#!/bin/sh'), 'x.sh')).status).toBe(400);
    expect((await upload(t, Buffer.from('Texto con acentos: canción'), 'nota.txt')).status).toBe(201);
    const wav = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WAVE'), Buffer.alloc(20)]);
    expect((await upload(t, wav, 'a.wav')).status).toBe(201);
    const m4a = Buffer.concat([Buffer.alloc(4), Buffer.from('ftypM4A '), Buffer.alloc(20)]);
    const r = await upload(t, m4a, 'a.m4a');
    expect(r.status).toBe(201);
    expect(r.body.contentType).toBe('audio/mp4');
    const mp3 = Buffer.concat([Buffer.from('ID3'), Buffer.alloc(30)]);
    expect((await upload(t, mp3, 'a.mp3')).status).toBe(201);
    expect((await upload(t, Buffer.concat([Buffer.from('OggS'), Buffer.alloc(30)]), 'a.ogg')).status).toBe(201);
    expect((await upload(t, Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(30)]), 'a.webm')).status).toBe(201);
    // JPEG: cubierto en el unit test de file-type (el antivirus local bloquea JPEG sintéticos sobre HTTP loopback).
  });

  it('[M-24] límite de 50 MB -> 413 problem+json y no queda basura en el directorio temporal', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const grande = Buffer.concat([PDF, Buffer.alloc(52_428_800 + 1)]);
    const r = await upload(t, grande, 'enorme.pdf');
    expect(r.status).toBe(413);
    expect(r.headers['content-type']).toContain('application/problem+json');
    expect(await ctx.prisma.media.count()).toBe(0);
    expect(readdirSync(process.env.UPLOAD_TMP_DIR!)).toHaveLength(0);
  }, 120000);

  it('Multer usa disco: tras una subida válida el temporal se elimina; el límite exacto de 50 MB es válido', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const exacto = Buffer.concat([PDF, Buffer.alloc(52_428_800 - PDF.length)]);
    const r = await upload(t, exacto, 'limite.pdf');
    expect(r.status).toBe(201);
    expect(r.body.sizeBytes).toBe(52_428_800);
    expect(readdirSync(process.env.UPLOAD_TMP_DIR!)).toHaveLength(0);
  }, 120000);

  it('sin archivo -> 400', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const r = await ctx.http().post('/api/v1/media/upload').set(t.auth);
    expect(r.status).toBe(400);
  });

  it('[M-23] GET /media filtra por dueño y ordena por fecha desc', async () => {
    const a = await registrar(ctx, 'PROFESOR');
    const b = await registrar(ctx, 'PROFESOR');
    await upload(a, PDF, 'uno.pdf');
    await upload(a, PNG(), 'dos.png');
    await upload(b, PNG(), 'ajeno.png');
    const res = await ctx.http().get('/api/v1/media').set(a.auth);
    expect(res.status).toBe(200);
    expect(res.body.map((m: any) => m.name)).toEqual(['dos.png', 'uno.pdf']);
    expect(Object.keys(res.body[0]).sort()).toEqual(['contentType', 'createdAt', 'key', 'name', 'sizeBytes', 'url']);
    expect(await ctx.prisma.media.count({ where: { ownerId: b.id } })).toBe(1);
  });

  it('CHECK de la base: size_bytes fuera de rango se rechaza', async () => {
    const a = await registrar(ctx, 'PROFESOR');
    await expect(ctx.prisma.media.create({ data: { key: 'k1', ownerId: a.id, name: 'x', contentType: 'x', sizeBytes: 52_428_801n } })).rejects.toThrow();
    await expect(ctx.prisma.media.create({ data: { key: 'k2', ownerId: a.id, name: 'x', contentType: 'x', sizeBytes: 0n } })).rejects.toThrow();
  });

  it('[M-31] URL prefirmada: upload-url -> PUT directo -> confirm registra la fila', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const u = await ctx.http().post('/api/v1/media/upload-url').set(t.auth).send({ name: 'directo.png', sizeBytes: 100 });
    expect(u.status).toBe(201);
    expect(u.body).toMatchObject({ method: 'PUT', expiresIn: expect.any(Number) });
    const path = u.body.uploadUrl.replace('http://localhost:3000', '');
    const put = await ctx.http().put(path).set('Content-Type', 'application/octet-stream').send(PNG(100));
    expect(put.status).toBe(200);
    const c = await ctx.http().post(`/api/v1/media/${u.body.key}/confirm`).set(t.auth).send({ name: 'directo.png' });
    expect(c.status).toBe(201);
    expect(c.body).toMatchObject({ key: u.body.key, contentType: 'image/png' });
    expect((await ctx.http().post(`/api/v1/media/${u.body.key}/confirm`).set(t.auth).send({})).status).toBe(201); // idempotente
    const otro = await registrar(ctx, 'PROFESOR');
    expect((await ctx.http().post(`/api/v1/media/${u.body.key}/confirm`).set(otro.auth).send({})).status).toBe(403);
  });

  it('[M-31] confirm con contenido que no corresponde a la extensión -> 400 y se borra el objeto', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const u = await ctx.http().post('/api/v1/media/upload-url').set(t.auth).send({ name: 'falso.png', sizeBytes: 50 });
    await ctx.http().put(u.body.uploadUrl.replace('http://localhost:3000', '')).send(Buffer.from('MZ-no-es-png'));
    const c = await ctx.http().post(`/api/v1/media/${u.body.key}/confirm`).set(t.auth).send({});
    expect(c.status).toBe(400);
    expect(await ctx.prisma.media.count()).toBe(0);
    const sinSubir = await ctx.http().post('/api/v1/media/upload-url').set(t.auth).send({ name: 'x.png', sizeBytes: 5 });
    expect((await ctx.http().post(`/api/v1/media/${sinSubir.body.key}/confirm`).set(t.auth).send({})).status).toBe(404);
    expect((await ctx.http().post('/api/v1/media/upload-url').set(t.auth).send({ name: 'x.exe', sizeBytes: 5 })).status).toBe(400);
    expect((await ctx.http().post('/api/v1/media/upload-url').set(t.auth).send({ name: 'x.png', sizeBytes: 52_428_801 })).status).toBe(400);
  });
  it('[#13] DELETE /media/:key lo quita de «Mi material» pero la actividad y lo publicado lo conservan', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const s = await registrar(ctx, 'ESTUDIANTE');
    const up = await upload(t, PDF, 'guia.pdf');
    const act = await crearActividad(ctx, t, { mediaKeys: [up.body.key] });
    const salon = await crearSalon(ctx, t);
    await unirse(ctx, s, salon.joinCode);
    const asg = await publicar(ctx, t, act.id, salon.id);

    const otro = await registrar(ctx, 'PROFESOR');
    expect((await ctx.http().delete(`/api/v1/media/${up.body.key}`).set(otro.auth)).status).toBe(404);
    expect((await ctx.http().delete(`/api/v1/media/${up.body.key}`).set(s.auth)).status).toBe(403);

    expect((await ctx.http().delete(`/api/v1/media/${up.body.key}`).set(t.auth)).status).toBe(204);
    expect((await ctx.http().get('/api/v1/media').set(t.auth)).body).toEqual([]);
    expect((await ctx.http().delete(`/api/v1/media/${up.body.key}`).set(t.auth)).status).toBe(404);

    const a = await ctx.http().get(`/api/v1/activities/${act.id}`).set(t.auth);
    expect(a.body.media.map((m: any) => m.name)).toEqual(['guia.pdf']);
    const p = await ctx.http().get(`/api/v1/assignments/${asg.id}/play`).set(s.auth);
    expect(p.body.media.map((m: any) => m.name)).toEqual(['guia.pdf']);
    // Editar la actividad sin tocar el material sigue funcionando.
    expect((await ctx.http().patch(`/api/v1/activities/${act.id}`).set(t.auth).send({ title: 'Nuevo título', mediaKeys: [up.body.key] })).status).toBe(200);
  });
  it('[#14] PATCH /media/:key renombra y el nombre nuevo se ve en la actividad y en lo publicado', async () => {
    const t = await registrar(ctx, 'PROFESOR');
    const s = await registrar(ctx, 'ESTUDIANTE');
    const up = await upload(t, PDF, 'guia.pdf');
    const act = await crearActividad(ctx, t, { mediaKeys: [up.body.key] });
    const salon = await crearSalon(ctx, t);
    await unirse(ctx, s, salon.joinCode);
    const asg = await publicar(ctx, t, act.id, salon.id);

    const r = await ctx.http().patch(`/api/v1/media/${up.body.key}`).set(t.auth).send({ name: '  Guía del tema 2 ' });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ key: up.body.key, name: 'Guía del tema 2.pdf', contentType: 'application/pdf' });
    expect((await ctx.http().patch(`/api/v1/media/${up.body.key}`).set(t.auth).send({ name: 'Final.PDF' })).body.name).toBe('Final.PDF');

    expect((await ctx.http().get('/api/v1/media').set(t.auth)).body.map((m: any) => m.name)).toEqual(['Final.PDF']);
    expect((await ctx.http().get(`/api/v1/activities/${act.id}`).set(t.auth)).body.media[0].name).toBe('Final.PDF');
    expect((await ctx.http().get(`/api/v1/assignments/${asg.id}/play`).set(s.auth)).body.media[0].name).toBe('Final.PDF');

    expect((await ctx.http().patch(`/api/v1/media/${up.body.key}`).set(t.auth).send({ name: '   ' })).status).toBe(400);
    expect((await ctx.http().patch(`/api/v1/media/${up.body.key}`).set(t.auth).send({})).status).toBe(400);
    const otro = await registrar(ctx, 'PROFESOR');
    expect((await ctx.http().patch(`/api/v1/media/${up.body.key}`).set(otro.auth).send({ name: 'robo' })).status).toBe(404);
  });
});
