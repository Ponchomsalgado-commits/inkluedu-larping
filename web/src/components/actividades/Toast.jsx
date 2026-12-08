import { useEffect } from 'react';

const DURACION_MS = 10_000;

/**
 * Aviso breve con región `aria-live` (el contenedor existe siempre para que los lectores
 * de pantalla anuncien el cambio). `aviso` = { id, texto, accion?: { texto, onClick }, tipo? }.
 */
export default function Toast({ aviso, onCerrar }) {
  useEffect(() => {
    if (!aviso) return undefined;
    const t = setTimeout(onCerrar, DURACION_MS);
    return () => clearTimeout(t);
  }, [aviso, onCerrar]);

  return (
    <div className="ac-toast-zona" role="status" aria-live="polite" aria-atomic="true">
      {aviso && (
        <div className={`ac-toast${aviso.tipo === 'error' ? ' ac-toast-error' : ''}`} key={aviso.id}>
          <span>{aviso.texto}</span>
          {aviso.accion && (
            <button type="button" className="ac-toast-btn" onClick={() => { aviso.accion.onClick(); onCerrar(); }}>
              {aviso.accion.texto}
            </button>
          )}
          <button type="button" className="ac-toast-cerrar" aria-label="Cerrar aviso" onClick={onCerrar}>×</button>
        </div>
      )}
    </div>
  );
}
