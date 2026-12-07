import Ajv2019, { ErrorObject, ValidateFunction } from 'ajv/dist/2019';
import { badRequest, FieldError } from '../common/app-exception';

const ajv = new Ajv2019({ allErrors: true, strict: false });
const cache = new Map<string, ValidateFunction>();

const FRIENDLY: Record<string, string> = {
  maxContains: 'Cada pregunta debe tener exactamente una opción correcta (hay más de una)',
  minContains: 'Cada pregunta debe tener exactamente una opción correcta (no hay ninguna)',
  contains: 'Cada pregunta debe tener exactamente una opción correcta',
};

function toFieldErrors(errors: ErrorObject[] | null | undefined): FieldError[] {
  // Los errores anidados dentro de `contains` son ruido: lo útil es el error de `contains` en el arreglo.
  return (errors ?? []).filter((e) => !e.schemaPath.includes('/contains/')).map((e) => {
    let field = e.instancePath || '/';
    if (e.keyword === 'required' && (e.params as any).missingProperty) {
      field = `${e.instancePath}/${(e.params as any).missingProperty}`;
    }
    if (e.keyword === 'additionalProperties' && (e.params as any).additionalProperty) {
      field = `${e.instancePath}/${(e.params as any).additionalProperty}`;
    }
    return { field, message: FRIENDLY[e.keyword] ?? e.message ?? 'Valor inválido' };
  });
}

/** Valida contra el JSON Schema 2019-09 (validador compilado cacheado por clave) y aplica reglas de dominio. */
export function validarContenido(schema: object, contenido: unknown, cacheKey?: string): void {
  let validar = cacheKey ? cache.get(cacheKey) : undefined;
  if (!validar) {
    validar = ajv.compile(schema);
    if (cacheKey) cache.set(cacheKey, validar);
  }
  if (!validar(contenido)) {
    const errors = toFieldErrors(validar.errors);
    const dedup = errors.filter((e, i) => errors.findIndex((x) => x.field === e.field && x.message === e.message) === i);
    throw badRequest(`${dedup[0].field}: ${dedup[0].message}`, dedup);
  }
  validarDominio(contenido);
}

/** Reglas que JSON Schema no expresa bien: ids únicos y exactamente una correcta. */
export function validarDominio(contenido: unknown): void {
  const preguntas = ((contenido as any)?.preguntas ?? []) as {
    id: string;
    opciones: { id: number; correcta: boolean }[];
  }[];
  const errors: FieldError[] = [];
  const vistos = new Set<string>();
  preguntas.forEach((p, i) => {
    if (vistos.has(p.id)) errors.push({ field: `/preguntas/${i}/id`, message: 'Hay preguntas con el mismo id' });
    vistos.add(p.id);
    const ids = new Set<number>();
    p.opciones.forEach((o, j) => {
      if (ids.has(o.id)) errors.push({ field: `/preguntas/${i}/opciones/${j}/id`, message: `La pregunta ${p.id} tiene opciones repetidas` });
      ids.add(o.id);
    });
    if (p.opciones.filter((o) => o.correcta === true).length !== 1) {
      errors.push({ field: `/preguntas/${i}/opciones`, message: FRIENDLY.maxContains });
    }
  });
  if (errors.length) throw badRequest(`${errors[0].field}: ${errors[0].message}`, errors);
}
