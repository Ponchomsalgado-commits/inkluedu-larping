/** Valida un enlace: solo http/https con host, máx. 2000 caracteres. */
export function validarEnlace(raw: string): { url: string; host: string } | { error: string } {
  const s = (raw ?? '').trim();
  if (!s || s.length > 2000) return { error: 'La URL debe tener entre 1 y 2000 caracteres' };
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return { error: 'La URL no es válida' };
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return { error: 'Solo se permiten enlaces http o https' };
  if (!u.hostname) return { error: 'La URL no tiene un sitio válido' };
  return { url: u.toString(), host: u.hostname };
}
