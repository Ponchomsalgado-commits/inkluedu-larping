// Un único traductor de errores. Entiende RFC 9457 (application/problem+json)
// con las extensiones `code` y `errors[]`.
const POR_STATUS = {
  400: 'Revisa los datos e inténtalo de nuevo.',
  401: 'Tu sesión no es válida. Inicia sesión otra vez.',
  403: 'No tienes permiso para hacer esto.',
  404: 'No encontramos lo que buscabas.',
  409: 'Ya existe un registro con esos datos.',
  413: 'El archivo es demasiado grande.',
  429: 'Demasiados intentos. Espera un momento e inténtalo de nuevo.',
};

const POR_CODE = {
  ROL_NO_PERMITIDO: 'Esta cuenta no es de profesor. Usa la app móvil si eres alumno.',
  VALIDATION_ERROR: 'Hay datos que corregir.',
};

/** @returns {{titulo:string, detalle:string, mensaje:string, status:number|null, code:string|null, errores:{field:string,message:string}[]}} */
export function normalizarError(err) {
  if (err?.code && POR_CODE[err.code] && !err.response) {
    return { titulo: 'No se pudo continuar', detalle: POR_CODE[err.code], mensaje: POR_CODE[err.code], status: null, code: err.code, errores: [] };
  }
  const res = err?.response;
  if (!res) {
    if (err?.code === 'ERR_CANCELED') {
      return { titulo: 'Cancelado', detalle: 'La operación se canceló.', mensaje: 'La operación se canceló.', status: null, code: 'CANCELED', errores: [] };
    }
    const texto = 'No hay conexión con el servidor. Revisa tu red e inténtalo de nuevo.';
    return { titulo: 'Sin conexión', detalle: texto, mensaje: texto, status: null, code: 'NETWORK_ERROR', errores: [] };
  }
  const p = typeof res.data === 'object' && res.data ? res.data : {};
  const status = p.status || res.status;
  const errores = Array.isArray(p.errors) ? p.errors.map((e) => ({ field: e.field || '', message: e.message || '' })) : [];
  const titulo = p.title || 'Algo salió mal';
  const detalle = (p.code && POR_CODE[p.code] && !p.detail ? POR_CODE[p.code] : p.detail) || POR_STATUS[status] || (status >= 500 ? 'El servidor tuvo un problema. Inténtalo más tarde.' : 'Ocurrió un error inesperado.');
  return { titulo, detalle, mensaje: detalle, status, code: p.code || null, errores };
}

export const mensajeDeError = (err) => normalizarError(err).mensaje;

/** Mensajes diferenciados para login/registro (rol, 401, 409). */
export function mensajeDeAuth(err, contexto = 'login') {
  const n = normalizarError(err);
  if (n.code === 'ROL_NO_PERMITIDO') return POR_CODE.ROL_NO_PERMITIDO;
  if (n.status === 401) return 'Correo o contraseña incorrectos.';
  if (n.status === 409) return 'Ya hay una cuenta con ese correo. Prueba iniciar sesión.';
  if (n.status === 429) return POR_STATUS[429];
  if (n.status === 400 && contexto === 'registro') return n.errores[0]?.message || n.detalle;
  return n.mensaje;
}
