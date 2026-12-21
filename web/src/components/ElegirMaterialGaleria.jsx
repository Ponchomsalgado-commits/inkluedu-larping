import { listarMaterial } from '../services/mediaService';
import { useCarga } from './useCarga';
import { Cargando, ErrorEstado, Vacio } from './Estados';
import { ICONO_TIPO, formatearTamano, tipoDeMaterial } from './shared/materialUtils';

/** Reutiliza material ya subido; solo maneja `key`s. */
export default function ElegirMaterialGaleria({ seleccion = [], onCambiar, cargar = listarMaterial, refresco }) {
  const { datos, cargando, error, recargar } = useCarga(cargar, [refresco]);

  if (cargando) return <Cargando texto="Cargando tu material…" />;
  if (error) return <ErrorEstado error={error} onReintentar={recargar} />;
  if (!datos?.length) return <Vacio titulo="Todavía no hay material">Sube un archivo y aparecerá aquí.</Vacio>;

  const alternar = (key) =>
    onCambiar(seleccion.includes(key) ? seleccion.filter((k) => k !== key) : [...seleccion, key]);

  return (
    <ul className="galeria-eleccion">
      {datos.map((m) => {
        const marcado = seleccion.includes(m.key);
        return (
          <li key={m.key}>
            <button type="button" className={`tarjeta-material${marcado ? ' marcado' : ''}`} aria-pressed={marcado} onClick={() => alternar(m.key)}>
              <span className="tipo"><span aria-hidden="true">{ICONO_TIPO[tipoDeMaterial(m)]} </span>{tipoDeMaterial(m)}</span>
              <span className="nombre">{m.name}</span>
              <span className="peso">{formatearTamano(m.sizeBytes)}</span>
              <span className="estado-sel">{marcado ? '✔ Seleccionado' : 'Seleccionar'}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
