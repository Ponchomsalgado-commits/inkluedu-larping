import { mensajeDeAuth, normalizarError } from './errorHandler';

const problema = (status, extra = {}) => ({ response: { status, data: { type: 't', title: 'Título', status, ...extra } } });

describe('errorHandler (RFC 9457)', () => {
  it('lee title, detail, code y errors[]', () => {
    const n = normalizarError(problema(400, { detail: 'Falta algo', code: 'VALIDATION_ERROR', errors: [{ field: '/a', message: 'Requerido' }] }));
    expect(n).toMatchObject({ titulo: 'Título', detalle: 'Falta algo', code: 'VALIDATION_ERROR', status: 400 });
    expect(n.errores).toEqual([{ field: '/a', message: 'Requerido' }]);
  });
  it('sin respuesta = sin conexión', () => expect(normalizarError(new Error('x')).code).toBe('NETWORK_ERROR'));
  it('mensajes diferenciados de auth', () => {
    expect(mensajeDeAuth(problema(401))).toMatch(/incorrectos/);
    expect(mensajeDeAuth(problema(409), 'registro')).toMatch(/Ya hay una cuenta/);
    expect(mensajeDeAuth({ code: 'ROL_NO_PERMITIDO' })).toMatch(/no es de profesor/);
  });
});
