// Preferencias de la interfaz del profesor: tamaño de letra, contraste, tema (claro/oscuro) y color de acento.
// No confundir con los `settings` de la actividad, que viven en el servidor.
// Compatibilidad: lo guardado antes de la ronda 3 solo traía `tamano` y `contraste`; lo demás toma su valor por defecto.
const CLAVE = 'inkluedu.ui';
export const TAMANOS = [100, 115, 130];
export const TEMAS = ['claro', 'oscuro'];
export const ACENTOS = ['azul', 'verde', 'morado', 'naranja'];
const POR_DEFECTO = { tamano: 100, contraste: false, tema: 'claro', acento: 'azul' };

export function normalizarPreferencias(p = {}) {
  return {
    tamano: TAMANOS.includes(p.tamano) ? p.tamano : POR_DEFECTO.tamano,
    contraste: p.contraste === true,
    tema: TEMAS.includes(p.tema) ? p.tema : POR_DEFECTO.tema,
    acento: ACENTOS.includes(p.acento) ? p.acento : POR_DEFECTO.acento,
  };
}

export function leerPreferencias() {
  try {
    return normalizarPreferencias(JSON.parse(localStorage.getItem(CLAVE) || '{}'));
  } catch {
    return { ...POR_DEFECTO };
  }
}

export function aplicarPreferencias(prefs) {
  const { tamano, contraste, tema, acento } = normalizarPreferencias(prefs);
  const r = document.documentElement;
  r.style.fontSize = `${tamano}%`;
  r.setAttribute('data-tema', tema);
  r.setAttribute('data-acento', acento);
  if (contraste) r.setAttribute('data-contraste', 'alto');
  else r.removeAttribute('data-contraste');
}

export function guardarPreferencias(p) {
  const n = normalizarPreferencias(p);
  try {
    localStorage.setItem(CLAVE, JSON.stringify(n));
  } catch {
    /* sin almacenamiento */
  }
  aplicarPreferencias(n);
}
