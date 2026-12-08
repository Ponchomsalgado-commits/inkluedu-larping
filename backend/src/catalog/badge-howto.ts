/** Frase corta y amable de cómo se gana cada insignia (para la pantalla de logros). */
export const BADGE_HOW_TO: Record<string, string> = {
  PRIMER_PASO: 'Completa tu primera actividad.',
  CONSTANCIA: 'Entrega una actividad el mismo día en que tu profe la publica.',
  RACHA_SEMANAL: 'Haz actividades en dos semanas seguidas.',
  EXPLORADOR: 'Abre todo el material antes de jugar el minijuego.',
};

export const howToFor = (code: string, fallback: string) => BADGE_HOW_TO[code] ?? fallback;
