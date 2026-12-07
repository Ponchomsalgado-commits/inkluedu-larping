const TEMAS = {
  rana_nenufar: { fondo: '#e6f6ea', tarjeta: '#ffffff', acento: '#1c7a3e', borde: '#8ccf9f' },
  mariposa_flor: { fondo: '#fdeef6', tarjeta: '#ffffff', acento: '#a8316c', borde: '#eba6c6' },
};
const GENERICO = { fondo: '#eef2fb', tarjeta: '#ffffff', acento: '#2f4fa8', borde: '#aebbe0' };

export const temaSkin = (skin) => TEMAS[skin] || GENERICO;
