// Preferencias de la interfaz del profesor (tamaño de letra de la app y contraste).
// No confundir con los `settings` de la actividad, que viven en el servidor.
const CLAVE = 'inkluedu.ui';
export const TAMANOS = [100, 115, 130];

export function leerPreferencias() {
  try {
    const p = JSON.parse(localStorage.getItem(CLAVE) || '{}');
    return { tamano: TAMANOS.includes(p.tamano) ? p.tamano : 100, contraste: p.contraste === true };
  } catch {
    return { tamano: 100, contraste: false };
  }
}

export function aplicarPreferencias({ tamano, contraste }) {
  const r = document.documentElement;
  r.style.fontSize = `${tamano}%`;
  if (contraste) r.setAttribute('data-contraste', 'alto');
  else r.removeAttribute('data-contraste');
}

export function guardarPreferencias(p) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(p));
  } catch {
    /* sin almacenamiento */
  }
  aplicarPreferencias(p);
}
