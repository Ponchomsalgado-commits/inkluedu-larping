// Valores por defecto; los reales viven en el servidor (`settings`).
export const AJUSTES_POR_DEFECTO = Object.freeze({ letra: 20, espaciado: false });
export const LETRA_MIN = 16;
export const LETRA_MAX = 32;

export function normalizarAjustes(s) {
  const letra = Number(s?.letra);
  return {
    letra: Number.isFinite(letra) ? Math.min(LETRA_MAX, Math.max(LETRA_MIN, Math.round(letra))) : AJUSTES_POR_DEFECTO.letra,
    espaciado: typeof s?.espaciado === 'boolean' ? s.espaciado : AJUSTES_POR_DEFECTO.espaciado,
  };
}

export function estiloLectura(settings) {
  const a = normalizarAjustes(settings);
  return {
    fontSize: `${a.letra}px`,
    lineHeight: a.espaciado ? 2 : 1.5,
    letterSpacing: a.espaciado ? '0.06em' : 'normal',
    wordSpacing: a.espaciado ? '0.16em' : 'normal',
  };
}
