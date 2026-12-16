// Nombres de alumnos: «Apellidos, Nombre», orden por apellido y validación de la edición.
export const NOMBRE_MAX = 120;

const limpio = (t) => (typeof t === 'string' ? t.trim() : '');

/** true si el alumno (antiguo) no tiene apellidos guardados. */
export const faltaApellido = (a) => !limpio(a?.lastName);

/** «Apellidos, Nombre»; sin apellidos, solo el nombre. */
export function nombreLista(a) {
  const n = limpio(a?.name);
  const ap = limpio(a?.lastName);
  return ap ? `${ap}, ${n}` : n;
}

/** «Nombre Apellidos», para frases ("Quitar a Ana García"). */
export function nombreNatural(a) {
  return [limpio(a?.name), limpio(a?.lastName)].filter(Boolean).join(' ');
}

/** Inicial para el avatar: la del nombre. */
export const inicialDe = (a) => limpio(a?.name).charAt(0).toUpperCase() || '?';

const cmp = new Intl.Collator('es', { sensitivity: 'base', numeric: true });

/** Ordena por apellido y luego nombre (sin apellido, al final). No muta la lista. El backend ya ordena; esto es un respaldo. */
export function ordenarAlumnos(lista = []) {
  return [...lista].sort((a, b) => {
    const fa = faltaApellido(a);
    const fb = faltaApellido(b);
    if (fa !== fb) return fa ? 1 : -1;
    return cmp.compare(limpio(a.lastName), limpio(b.lastName)) || cmp.compare(limpio(a.name), limpio(b.name));
  });
}

// Solo letras (incluye acentos, ñ, ü) separadas por espacios: sin números ni caracteres especiales.
const SOLO_LETRAS = /^[\p{L}\p{M}]+(?:\s+[\p{L}\p{M}]+)*$/u;

/** true si el texto (ya sin espacios en los extremos) solo tiene letras y espacios. Vacío cuenta como válido. */
export const soloLetras = (t) => !limpio(t) || SOLO_LETRAS.test(limpio(t));

export const MENSAJE_SOLO_LETRAS = 'Usa solo letras, sin números ni caracteres especiales.';

/** Valida nombre y apellidos para editar. Devuelve { ok, errores:{name,lastName}, valores }. */
export function validarNombreAlumno({ name, lastName }) {
  const valores = { name: limpio(name), lastName: limpio(lastName) };
  const errores = {};
  if (!valores.name) errores.name = 'Escribe el nombre.';
  else if (valores.name.length > NOMBRE_MAX) errores.name = `Máximo ${NOMBRE_MAX} letras.`;
  if (!valores.lastName) errores.lastName = 'Escribe los apellidos.';
  else if (valores.lastName.length > NOMBRE_MAX) errores.lastName = `Máximo ${NOMBRE_MAX} letras.`;
  return { ok: !Object.keys(errores).length, errores, valores };
}
