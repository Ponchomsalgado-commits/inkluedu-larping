import { randomInt } from 'node:crypto';

/** Sin 0, O, 1, I, L (documentacion.md 3.4). */
export const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export const crearCodigo = (largo: number, rnd: (max: number) => number = randomInt): string =>
  Array.from({ length: largo }, () => ALFABETO[rnd(ALFABETO.length)]).join('');

export const largoCodigo = (tipo: 'GRUPO' | 'INDIVIDUAL') => (tipo === 'GRUPO' ? 6 : 5);

/** Reintenta solo si el insert choca con UNIQUE (máx. 5 intentos). */
export async function insertarConCodigoUnico<T>(
  tipo: 'GRUPO' | 'INDIVIDUAL',
  insertar: (codigo: string) => Promise<T>,
  esViolacionUnique: (e: unknown) => boolean = esUniquePrisma,
  generar: (largo: number) => string = crearCodigo,
): Promise<T> {
  for (let i = 0; i < 5; i++) {
    try {
      return await insertar(generar(largoCodigo(tipo)));
    } catch (e) {
      if (!esViolacionUnique(e)) throw e;
    }
  }
  throw new Error('No se pudo generar un código único');
}

export function esUniquePrisma(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { code?: string }).code === 'P2002';
}
