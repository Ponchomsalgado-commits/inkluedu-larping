const PALETA = ['#2f6fed', '#0f8a6a', '#b4541a', '#7b3fc4', '#b02a5b', '#566a00'];

// Color estable por id (todos con contraste suficiente sobre texto blanco).
export function colorSalon(id = '') {
  let h = 0;
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETA[h % PALETA.length];
}
