import { useState } from 'react';
import { API_URL } from '../services/apiClient';

/** URL de una imagen del catálogo de perfil (la sirve la API; solo el desarrollador las sube). */
export const urlPerfil = (id) => (id ? `${API_URL}/profile/assets/${encodeURIComponent(id)}` : null);

/**
 * Foto de perfil del alumno. Si no eligió una, o la imagen falla, muestra su inicial:
 * nunca queda un hueco roto.
 */
export default function Avatar({ id, nombre = '', tamano = 'm' }) {
  const [fallo, setFallo] = useState(false);
  const url = urlPerfil(id);
  const inicial = nombre.trim().charAt(0).toUpperCase() || '?';
  return (
    <span className={`avatar${tamano === 's' ? ' avatar-s' : tamano === 'l' ? ' avatar-l' : ''}`} aria-hidden="true">
      {url && !fallo ? <img src={url} alt="" loading="lazy" onError={() => setFallo(true)} /> : inicial}
    </span>
  );
}
