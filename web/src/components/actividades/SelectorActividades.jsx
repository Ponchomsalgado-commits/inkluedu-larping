import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Miniatura from './Miniatura';
import { CuerpoPrevia, usePrevia } from './VistaPreviaActividad';
import { Cargando, ErrorEstado, Vacio } from '../Estados';
import { normalizar, nombrePlantilla, useActividades } from './consultas';
import { textoPreguntas } from './TarjetaActividad';

function PreviaInline({ id, titulo, elegida, onAlternar, onVolver }) {
  const { cargando, error, vista, reintentar } = usePrevia(id);
  const encabezado = useRef(null);
  useEffect(() => { encabezado.current?.focus(); }, []);
  return (
    <div className="ac-previa-inline">
      <div className="ac-previa-barra">
        <button type="button" className="btn btn-sec btn-chico" onClick={onVolver}>← Volver a la galería</button>
        <button type="button" className="btn btn-chico" aria-pressed={elegida} onClick={onAlternar}>{elegida ? 'Quitar de mi elección' : 'Elegir esta actividad'}</button>
      </div>
      <h3 tabIndex={-1} ref={encabezado}>{titulo}</h3>
      <p className="ayuda">Vista previa: nada de lo que respondas aquí se guarda.</p>
      {cargando ? <Cargando texto="Cargando vista previa…" /> : error ? <ErrorEstado error={error} onReintentar={reintentar} /> : <CuerpoPrevia vista={vista} />}
    </div>
  );
}

/**
 * Galería para elegir una o varias actividades: miniaturas, búsqueda y vista previa.
 * `seleccion` es un arreglo de ids; `onCambiar(nuevoArreglo)`.
 */
export default function SelectorActividades({ seleccion, onCambiar }) {
  const q = useActividades(false);
  const [busqueda, setBusqueda] = useState('');
  const [previa, setPrevia] = useState(null);

  const lista = q.data;
  const visibles = useMemo(() => {
    const t = normalizar(busqueda);
    return (lista || []).filter((a) => !t || normalizar(`${a.title} ${nombrePlantilla(a)}`).includes(t));
  }, [lista, busqueda]);

  const alternar = (id) => onCambiar(seleccion.includes(id) ? seleccion.filter((x) => x !== id) : [...seleccion, id]);

  if (q.isPending) return <Cargando texto="Cargando tus actividades…" />;
  if (q.isError) return <ErrorEstado error={q.error} onReintentar={() => q.refetch()} />;
  if (!lista.length) return <Vacio titulo="Primero crea una actividad"><Link className="btn" to="/actividades/nueva">Crear actividad</Link></Vacio>;

  const aPrevia = previa && lista.find((a) => a.id === previa);
  if (aPrevia) {
    return <PreviaInline id={aPrevia.id} titulo={aPrevia.title} elegida={seleccion.includes(aPrevia.id)} onAlternar={() => alternar(aPrevia.id)} onVolver={() => setPrevia(null)} />;
  }

  return (
    <div className="ac-selector">
      <label className="campo ac-buscar">
        <span className="solo-lectores">Buscar actividades</span>
        <input type="search" placeholder="Buscar por título o plantilla" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
      </label>
      <p className="ayuda" aria-live="polite">
        {seleccion.length ? `${seleccion.length} ${seleccion.length === 1 ? 'actividad elegida' : 'actividades elegidas'}` : 'Elige una o varias actividades.'}
      </p>
      {visibles.length === 0 ? (
        <p className="ayuda">Ninguna actividad coincide con «{busqueda}».</p>
      ) : (
        <ul className="ac-selector-grid" aria-label="Actividades">
          {visibles.map((a) => {
            const marcada = seleccion.includes(a.id);
            return (
              <li key={a.id} className={`ac-opcion${marcada ? ' marcada' : ''}`}>
                <button type="button" className="ac-opcion-btn" aria-pressed={marcada} onClick={() => alternar(a.id)}>
                  <Miniatura actividad={a} />
                  <span className="ac-opcion-texto">
                    <strong>{a.title}</strong>
                    <span className="ac-meta">{nombrePlantilla(a)} · {textoPreguntas(a.questionCount ?? 0)}</span>
                  </span>
                  <span className="ac-opcion-marca" aria-hidden="true">{marcada ? '✔' : ''}</span>
                  <span className="solo-lectores">{marcada ? 'Elegida' : 'No elegida'}</span>
                </button>
                <button type="button" className="btn btn-sec btn-chico ac-opcion-previa" onClick={() => setPrevia(a.id)} aria-label={`Vista previa de ${a.title}`}>Vista previa</button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
