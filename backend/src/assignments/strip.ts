/** Elimina `correcta` de todo el árbol (defensa en profundidad: nunca viaja al cliente antes de responder). */
export function stripCorrecta<T>(value: T): T {
  if (Array.isArray(value)) return value.map(stripCorrecta) as unknown as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === 'correcta') continue;
      out[k] = stripCorrecta(v);
    }
    return out as T;
  }
  return value;
}
