import { BadRequestException, HttpException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { badRequest } from '../app-exception';
import { ProblemDetailsFilter } from './problem-details.filter';

function run(exception: unknown) {
  const out: { status?: number; type?: string; body?: any } = {};
  const res = {
    status(s: number) { out.status = s; return res; },
    type(t: string) { out.type = t; return res; },
    send(b: string) { out.body = JSON.parse(b); return res; },
  };
  new ProblemDetailsFilter().catch(exception, { switchToHttp: () => ({ getResponse: () => res }) } as any);
  return out;
}

describe('ProblemDetailsFilter (RFC 9457)', () => {
  it('AppException conserva code, title y errors', () => {
    const r = run(badRequest('algo', [{ field: '/x', message: 'mal' }]));
    expect(r.status).toBe(400);
    expect(r.type).toBe('application/problem+json');
    expect(r.body).toEqual({ type: 'https://inkluedu.mx/errores/validacion', title: 'Datos inválidos', status: 400, detail: 'algo', code: 'VALIDATION_ERROR', errors: [{ field: '/x', message: 'mal' }] });
  });
  it('HttpException estándar de Nest se normaliza', () => {
    expect(run(new NotFoundException('nada')).body).toMatchObject({ status: 404, code: 'NOT_FOUND', detail: 'nada', errors: [] });
    expect(run(new BadRequestException(['a', 'b'])).body.detail).toBe('a; b');
    expect(run(new HttpException('x', 429)).body.code).toBe('TOO_MANY_REQUESTS');
  });
  it('errores desconocidos -> 500 sin filtrar detalles internos', () => {
    const r = run(new Error('password=secreto en la consulta'));
    expect(r.status).toBe(500);
    expect(r.body.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(r.body)).not.toContain('secreto');
  });
  it('Prisma P2002 -> 409 y P2025 -> 404', () => {
    const mk = (code: string) => new Prisma.PrismaClientKnownRequestError('x', { code, clientVersion: '6' });
    expect(run(mk('P2002')).status).toBe(409);
    expect(run(mk('P2025')).status).toBe(404);
    expect(run(mk('P9999')).status).toBe(500);
  });
});
