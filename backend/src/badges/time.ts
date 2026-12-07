export const TZ_MEXICO = 'America/Mexico_City';

const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ_MEXICO, year: 'numeric', month: '2-digit', day: '2-digit' });

/** Fecha local (YYYY-MM-DD) en America/Mexico_City, no UTC. */
export function fechaMexico(d: Date): string {
  return fmt.format(d);
}

/** Número de día desde 1970-01-01 de la fecha local de México. */
export function diaMexico(d: Date): number {
  const [y, m, day] = fechaMexico(d).split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, day) / 86_400_000);
}

/** Índice de semana (lunes a domingo) según la fecha local de México. */
export function semanaMexico(d: Date): number {
  return Math.floor((diaMexico(d) + 3) / 7);
}
