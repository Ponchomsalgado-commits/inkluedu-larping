// Mock mínimo de CONTRATO-API.md solo para verificar pantallas sin backend.
// Uso: PORT=3100 node mocks/server.js   (y VITE_PROXY_TARGET=http://localhost:3100 npm run dev)
import http from 'node:http';
import { randomUUID } from 'node:crypto';

const PORT = Number(process.env.PORT || 3100);
const P = '/api/v1';
const schema = (min) => ({
  type: 'object',
  properties: { preguntas: { type: 'array', minItems: min, maxItems: 10, items: { type: 'object', properties: {
    pregunta: { type: 'string', maxLength: 200 },
    opciones: { type: 'array', minItems: 2, maxItems: 4, items: { properties: { texto: { type: 'string', maxLength: 80 } } } } } } } },
});
const templates = [
  { id: 't1', type: 'seleccionar_objetivo', skin: 'rana_nenufar', displayName: 'Rana y nenúfar', schemaJson: schema(3), minAppVersion: '1.0.0' },
  { id: 't2', type: 'seleccionar_objetivo', skin: 'mariposa_flor', displayName: 'Mariposa y flor', schemaJson: schema(3), minAppVersion: '1.0.0' },
  { id: 't3', type: 'opcion_multiple', skin: 'rana_nenufar', displayName: 'Opción múltiple', schemaJson: schema(3), minAppVersion: '1.0.0' },
];
const users = [{ id: 'u1', email: 'profe@demo.test', password: 'Demo12345', name: 'Profe Demo', role: 'PROFESOR', avatarId: null, bannerId: null },
  { id: 'u2', email: 'alumno1@demo.test', password: 'Demo12345', name: 'Alumno Uno', role: 'ESTUDIANTE', avatarId: 'avatar-01', bannerId: null }];
const refreshes = new Map();
let classrooms = [{ id: 'c1', name: 'Grupo 3A', type: 'GRUPO', joinCode: 'ABC234', memberCount: 1, createdAt: new Date().toISOString() }];
let members = { c1: [{ studentId: 'u2', name: 'Alumno Uno', avatarId: 'avatar-01', joinedAt: new Date().toISOString() }] };
let activities = [];
let assignments = [];
let media = [];

const code = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
const problem = (res, status, title, extra = {}) => {
  res.writeHead(status, { 'Content-Type': 'application/problem+json' });
  res.end(JSON.stringify({ type: 'about:blank', title, status, code: extra.code || 'ERROR', errors: [], ...extra }));
};
const send = (res, status, body) => {
  if (status === 204) { res.writeHead(204); return res.end(); }
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};
const sesion = (u) => {
  const accessToken = `a-${randomUUID()}`;
  const refreshToken = `r-${randomUUID()}`;
  refreshes.set(refreshToken, u.id);
  accessTokens.set(accessToken, u.id);
  return { accessToken, refreshToken };
};
const accessTokens = new Map();
const publico = (u) => ({ id: u.id, email: u.email, name: u.name, role: u.role, avatarId: u.avatarId ?? null, bannerId: u.bannerId ?? null });

const server = http.createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks);
  const url = new URL(req.url, 'http://x');
  const path = url.pathname.replace(P, '') || '/';
  const m = req.method;
  let body = {};
  if ((req.headers['content-type'] || '').includes('json') && raw.length) body = JSON.parse(raw.toString());

  if (m === 'GET' && path === '/health') return send(res, 200, { status: 'ok', db: 'ok', storage: 'ok' });
  if (m === 'POST' && path === '/auth/registro') {
    if (!['PROFESOR', 'ESTUDIANTE'].includes(body.role)) return problem(res, 400, 'Datos inválidos', { code: 'VALIDATION_ERROR' });
    if (users.some((u) => u.email === body.email)) return problem(res, 409, 'Conflicto', { code: 'EMAIL_TAKEN', detail: 'Email repetido' });
    const u = { id: randomUUID(), ...body }; users.push(u);
    return send(res, 201, { ...sesion(u), user: publico(u) });
  }
  if (m === 'POST' && path === '/auth/login') {
    const u = users.find((x) => x.email === body.email && x.password === body.password);
    return u ? send(res, 200, { ...sesion(u), user: publico(u) }) : problem(res, 401, 'No autorizado', { code: 'INVALID_CREDENTIALS' });
  }
  if (m === 'POST' && path === '/auth/refrescar') {
    const id = refreshes.get(body.refreshToken);
    if (!id) return problem(res, 401, 'No autorizado');
    refreshes.delete(body.refreshToken);
    return send(res, 200, sesion(users.find((u) => u.id === id)));
  }
  if (m === 'POST' && path === '/auth/logout') { refreshes.delete(body.refreshToken); return send(res, 204); }

  const uid = accessTokens.get((req.headers.authorization || '').replace('Bearer ', ''));
  if (!uid) return problem(res, 401, 'No autorizado');
  let r;
  if (m === 'GET' && path === '/templates') return send(res, 200, templates);
  if (m === 'POST' && path === '/classrooms') {
    const c = { id: randomUUID(), name: body.name, type: body.type, joinCode: code(), active: true, createdAt: new Date().toISOString() };
    classrooms.push({ ...c, memberCount: 0 }); members[c.id] = [];
    return send(res, 201, c);
  }
  if (m === 'GET' && path === '/classrooms/mine') return send(res, 200, classrooms.map((c) => ({ ...c, memberCount: members[c.id].length })));
  if ((r = path.match(/^\/classrooms\/([^/]+)\/members$/)) && m === 'GET') return send(res, 200, members[r[1]] || []);
  if ((r = path.match(/^\/classrooms\/([^/]+)\/regenerate-code$/)) && m === 'POST') {
    const c = classrooms.find((x) => x.id === r[1]); c.joinCode = code(); return send(res, 200, { joinCode: c.joinCode });
  }
  if ((r = path.match(/^\/classrooms\/([^/]+)\/members\/([^/]+)$/)) && m === 'DELETE') {
    members[r[1]] = members[r[1]].filter((x) => x.studentId !== r[2]); return send(res, 204);
  }
  if ((r = path.match(/^\/classrooms\/([^/]+)\/progress$/)) && m === 'GET') {
    const as = assignments.filter((a) => a.classroomId === r[1]);
    const st = members[r[1]] || [];
    return send(res, 200, { assignments: as.map((a) => ({ id: a.id, title: a.title, dueDate: a.dueDate })), students: st.map((s) => ({ studentId: s.studentId, name: s.name, avatarId: s.avatarId ?? null })),
      cells: st.flatMap((s) => as.map((a) => ({ studentId: s.studentId, assignmentId: a.id, estado: new Date(a.dueDate) < new Date() ? 'atrasado' : 'pendiente', score: null, total: null, late: false, submittedAt: null }))) });
  }
  if ((r = path.match(/^\/classrooms\/([^/]+)\/badges-summary$/)) && m === 'GET') return send(res, 200, []);
  if (m === 'GET' && path === '/activities') {
    return send(res, 200, activities.filter((a) => !a.archivedAt).map((a) => ({ id: a.id, title: a.title, template: templates.find((t) => t.id === a.templateId) || null, mediaCount: a.mediaKeys.length, updatedAt: a.updatedAt })));
  }
  if (m === 'POST' && path === '/activities') {
    const preg = body.contentJson?.preguntas;
    if (body.templateId && !preg) return problem(res, 400, 'Datos inválidos', { code: 'VALIDATION_ERROR', errors: [{ field: '/preguntas', message: 'Requerido' }] });
    const a = { id: randomUUID(), instructions: null, settings: { letra: 20, espaciado: false }, mediaKeys: [], archivedAt: null, ...body, updatedAt: new Date().toISOString() };
    activities.push(a); return send(res, 201, a);
  }
  if ((r = path.match(/^\/activities\/([^/]+)$/))) {
    const a = activities.find((x) => x.id === r[1]);
    if (!a) return problem(res, 404, 'No encontrado');
    if (m === 'GET') return send(res, 200, { ...a, media: media.filter((x) => a.mediaKeys.includes(x.key)) });
    if (m === 'PATCH') { Object.assign(a, body, { updatedAt: new Date().toISOString() }); return send(res, 200, a); }
  }
  if ((r = path.match(/^\/activities\/([^/]+)\/archive$/)) && m === 'POST') { activities.find((x) => x.id === r[1]).archivedAt = new Date().toISOString(); return send(res, 204); }
  if (m === 'GET' && path === '/media') return send(res, 200, media);
  if (m === 'POST' && path === '/media/upload') {
    const nombre = /filename="([^"]+)"/.exec(raw.toString('latin1'))?.[1] || 'archivo';
    const item = { key: `u1/${randomUUID()}-${nombre}`, name: nombre, contentType: 'application/octet-stream', sizeBytes: raw.length, createdAt: new Date().toISOString(), url: '#' };
    media.push(item); return send(res, 201, item);
  }
  if (m === 'POST' && path === '/assignments') {
    const a = activities.find((x) => x.id === body.activityId);
    if (!a || !classrooms.some((c) => c.id === body.classroomId)) return problem(res, 404, 'No encontrado');
    const n = { id: randomUUID(), title: a.title, ...body }; assignments.push(n); return send(res, 201, n);
  }
  return problem(res, 404, 'No encontrado', { detail: `${m} ${path}` });
});

server.listen(PORT, () => console.log(`Mock InkluEdu en http://localhost:${PORT}${P}`));
