const ICONOS = {
  rana_nenufar: { objetivo: '🐸', fondo: '🪷', acierto: '🪷' },
  mariposa_flor: { objetivo: '🦋', fondo: '🌸', acierto: '🌸' },
};
const GENERICO = { objetivo: '⭐', fondo: '⚪', acierto: '✔' };

export const iconosSkin = (skin) => ICONOS[skin] || GENERICO;
