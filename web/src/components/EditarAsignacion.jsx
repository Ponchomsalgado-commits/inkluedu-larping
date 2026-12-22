import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { editarAsignacion, obtenerAsignacion } from '../services/assignmentService';
import { listarMaterial } from '../services/mediaService';
import { Cargando, ErrorEstado } from './Estados';
import { ATAJOS_FECHA, aInputLocal, enDias } from './actividades/AsignarActividad';
import { mensajeDeError } from './shared/errorHandler';
import { formatearTamano, tipoDeMaterial } from './shared/materialUtils';

/** Estado inicial del formulario a partir del detalle que devuelve el servidor. */
const desdeDetalle = (d) => ({
  soloMaterial: !d.templateType, // sin minijuego no hay nada que entregar: no lleva fecha
  conFecha: Boolean(d.dueDate),
  dueDate: d.dueDate ? aInputLocal(new Date(d.dueDate)) : '',
  allowLate: d.allowLate,
  instructions: d.instructions || '',
  media: d.media.map(({ key, name }) => ({ key, name })),
});

function Formulario({ detalle, onGuardado, onCancelar }) {
  const qc = useQueryClient();
  const [f, setF] = useState(() => desdeDetalle(detalle));
  const [agregando, setAgregando] = useState(false);
  const [errores, setErrores] = useState([]);
  const cambiar = (parche) => setF((x) => ({ ...x, ...parche }));
  const material = useQuery({ queryKey: ['material'], queryFn: listarMaterial, enabled: agregando, staleTime: 30_000 });
  const disponibles = (material.data || []).filter((m) => !f.media.some((x) => x.key === m.key));

  const guardar = useMutation({
    mutationFn: (cambios) => editarAsignacion(detalle.id, cambios),
    onSuccess: (actualizado) => {
      qc.setQueryData(['asignacion', detalle.id], actualizado);
      qc.invalidateQueries({ queryKey: ['progreso', detalle.classroomId] });
      qc.invalidateQueries({ queryKey: ['calendario'] });
      onGuardado?.(actualizado);
    },
  });

  const enviar = (e) => {
    e.preventDefault();
    const fallos = [];
    const due = !f.soloMaterial && f.conFecha && f.dueDate ? new Date(f.dueDate) : null;
    if (!f.soloMaterial && f.conFecha && !f.dueDate) fallos.push('Elige la nueva fecha límite.');
    // Solo se exige fecha futura si el profesor la cambió (conservar una ya vencida es válido).
    const original = detalle.dueDate ? aInputLocal(new Date(detalle.dueDate)) : '';
    if (due && f.dueDate !== original && due <= new Date()) fallos.push('La fecha límite ya pasó. Elige una fecha futura.');
    setErrores(fallos);
    if (fallos.length) return;
    guardar.mutate({
      dueDate: due ? due.toISOString() : null,
      allowLate: f.allowLate,
      mediaKeys: f.media.map((m) => m.key),
      instructions: f.instructions.trim() || null,
    });
  };

  return (
    <form onSubmit={enviar} className="editar-asignacion" noValidate>
      <p className="ayuda">Salón: <strong>{detalle.classroomName}</strong>. Al guardar, tus alumnos verán un aviso de que hubo cambios. Las preguntas del minijuego no cambian.</p>

      {f.soloMaterial ? (
        <p className="ayuda" role="note">Esta actividad es solo material didáctico: no hay minijuego que entregar, así que no lleva fecha límite.</p>
      ) : (
        <fieldset className="ea-bloque">
          <legend className="h3">Fecha y hora de entrega</legend>
          <label className="interruptor">
            <input type="checkbox" role="switch" checked={f.conFecha} onChange={(e) => cambiar({ conFecha: e.target.checked })} />
            <span className="interruptor-pista" aria-hidden="true" />
            <span>Fecha de entrega obligatoria</span>
          </label>
          {f.conFecha && (
            <>
              <label className="campo">
                <span>Entrega hasta</span>
                <input type="datetime-local" value={f.dueDate} onChange={(e) => cambiar({ dueDate: e.target.value })} required />
              </label>
              <div className="filtros" role="group" aria-label="Atajos de fecha">
                {ATAJOS_FECHA.map(([dias, texto]) => {
                  const valor = enDias(dias);
                  return <button key={dias} type="button" className="btn btn-sec btn-chico" aria-pressed={f.dueDate === valor} onClick={() => cambiar({ dueDate: valor })}>{texto}</button>;
                })}
              </div>
              <label className="radio-linea">
                <input type="checkbox" checked={f.allowLate} onChange={(e) => cambiar({ allowLate: e.target.checked })} />
                Permitir entregas tardías (se marcan como tarde)
              </label>
            </>
          )}
        </fieldset>
      )}

      <fieldset className="ea-bloque">
        <legend className="h3">Material didáctico</legend>
        {!f.media.length ? <p className="ayuda">Sin material.</p> : (
          <ul className="ea-material">
            {f.media.map((m) => (
              <li key={m.key}>
                <span className="nombre-archivo">{m.name}</span>
                <button type="button" className="btn btn-sec btn-chico" aria-label={`Quitar ${m.name}`} onClick={() => cambiar({ media: f.media.filter((x) => x.key !== m.key) })}>Quitar</button>
              </li>
            ))}
          </ul>
        )}
        {!agregando ? (
          <button type="button" className="btn btn-sec btn-chico" onClick={() => setAgregando(true)}>+ Agregar de mi material</button>
        ) : material.isPending ? <Cargando texto="Cargando tu material…" /> : material.isError ? <ErrorEstado error={material.error} onReintentar={() => material.refetch()} /> : !disponibles.length ? (
          <p className="ayuda">No hay más archivos en tu material. Súbelos desde «Actividades → Mi material».</p>
        ) : (
          <ul className="ea-material ea-disponibles" aria-label="Archivos que puedes agregar">
            {disponibles.map((m) => (
              <li key={m.key}>
                <span className="nombre-archivo">{m.name} <span className="ayuda">· {tipoDeMaterial(m)} · {formatearTamano(m.sizeBytes)}</span></span>
                <button type="button" className="btn btn-sec btn-chico" aria-label={`Agregar ${m.name}`} onClick={() => cambiar({ media: [...f.media, { key: m.key, name: m.name }] })}>Agregar</button>
              </li>
            ))}
          </ul>
        )}
      </fieldset>

      <label className="campo">
        <span>Instrucciones para tus alumnos</span>
        <textarea rows={3} maxLength={1000} value={f.instructions} style={{ resize: 'vertical' }} onChange={(e) => cambiar({ instructions: e.target.value })} />
      </label>

      {errores.length > 0 && <div role="alert" className="error-caja"><ul>{errores.map((x) => <li key={x}>{x}</li>)}</ul></div>}
      {guardar.isError && <p role="alert" className="error-texto">{mensajeDeError(guardar.error)}</p>}
      <div className="acciones">
        <button type="submit" className="btn" disabled={guardar.isPending}>{guardar.isPending ? 'Guardando…' : 'Guardar cambios'}</button>
        <button type="button" className="btn btn-sec" onClick={onCancelar}>Cancelar</button>
      </div>
    </form>
  );
}

/** Editar una actividad ya publicada en un salón: fecha y hora, material e instrucciones. */
export default function EditarAsignacion({ id, onGuardado, onCancelar }) {
  const q = useQuery({ queryKey: ['asignacion', id], queryFn: () => obtenerAsignacion(id), staleTime: 0 });
  if (q.isPending) return <Cargando texto="Cargando la actividad…" />;
  if (q.isError) return <ErrorEstado error={q.error} onReintentar={() => q.refetch()} />;
  return <Formulario key={q.dataUpdatedAt} detalle={q.data} onGuardado={onGuardado} onCancelar={onCancelar} />;
}
