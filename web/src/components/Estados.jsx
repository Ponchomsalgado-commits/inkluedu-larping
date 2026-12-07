import { normalizarError } from './shared/errorHandler';

export function Cargando({ texto = 'Cargando…' }) {
  return (
    <div className="estado estado-carga" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span>{texto}</span>
    </div>
  );
}

export function Vacio({ titulo, children }) {
  return (
    <div className="estado estado-vacio">
      <p className="estado-titulo">{titulo}</p>
      {children && <div>{children}</div>}
    </div>
  );
}

export function ErrorEstado({ error, onReintentar }) {
  const n = error?.response || error?.code ? normalizarError(error) : { detalle: String(error?.message || error || 'Ocurrió un error.') };
  return (
    <div className="estado estado-error" role="alert">
      <p className="estado-titulo">No pudimos cargar esto</p>
      <p>{n.detalle}</p>
      {onReintentar && (
        <button type="button" className="btn" onClick={onReintentar}>
          Reintentar
        </button>
      )}
    </div>
  );
}
