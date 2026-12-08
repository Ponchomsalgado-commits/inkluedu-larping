import { memo } from 'react';
import Miniatura from './Miniatura';
import MenuAcciones from './MenuAcciones';
import { nombrePlantilla } from './consultas';

const fechaCorta = (iso) => (iso ? new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

export const textoPreguntas = (n) => (n > 0 ? `${n} ${n === 1 ? 'pregunta' : 'preguntas'}` : 'Solo material');
export const textoSalones = (n) => (n > 0 ? `Asignada en ${n} ${n === 1 ? 'salón' : 'salones'}` : 'Sin asignar');

/**
 * Tarjeta de la biblioteca. Los manejadores reciben la actividad; el padre los mantiene estables
 * (useCallback) para que `memo` evite re-renders al escribir en el buscador.
 */
function TarjetaActividad({ actividad: a, archivada = false, onVistaPrevia, onEditar, onDuplicar, onBorrar, onRestaurar, onAsignar }) {
  const acciones = archivada
    ? [
        { id: 'previa', texto: 'Vista previa', onClick: () => onVistaPrevia(a) },
        { id: 'restaurar', texto: 'Restaurar', onClick: () => onRestaurar(a) },
      ]
    : [
        { id: 'previa', texto: 'Vista previa', onClick: () => onVistaPrevia(a) },
        { id: 'editar', texto: 'Editar', onClick: () => onEditar(a) },
        { id: 'duplicar', texto: 'Duplicar', onClick: () => onDuplicar(a) },
        { id: 'borrar', texto: 'Borrar', peligro: true, onClick: () => onBorrar(a) },
      ];

  return (
    <li className="ac-tarjeta" data-testid="tarjeta-actividad">
      <button type="button" className="ac-tarjeta-previa" onClick={() => onVistaPrevia(a)} aria-label={`Vista previa de ${a.title}`}>
        <Miniatura actividad={a} />
      </button>
      <div className="ac-tarjeta-cuerpo">
        <h3 className="ac-tarjeta-titulo">{a.title}</h3>
        <p className="ac-meta">{nombrePlantilla(a)} · {textoPreguntas(a.questionCount ?? 0)}</p>
        <p className="ac-meta">
          {archivada ? `Archivada el ${fechaCorta(a.archivedAt)}` : textoSalones(a.assignedCount ?? 0)}
          {a.updatedAt && !archivada ? ` · Editada ${fechaCorta(a.updatedAt)}` : ''}
        </p>
      </div>
      <div className="ac-tarjeta-pie">
        {archivada ? (
          <button type="button" className="btn btn-sec btn-chico" onClick={() => onRestaurar(a)}>Restaurar</button>
        ) : (
          <button type="button" className="btn btn-chico" onClick={() => onAsignar(a)} aria-label={`Asignar ${a.title}`}>Asignar</button>
        )}
        <MenuAcciones etiqueta={`Más acciones de ${a.title}`} acciones={acciones} />
      </div>
    </li>
  );
}

export default memo(TarjetaActividad);
