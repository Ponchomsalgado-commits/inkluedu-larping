import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import SelectorActividades from './SelectorActividades';
import { useActividades, useSalonesAsignables } from './consultas';
import { Cargando, ErrorEstado } from '../Estados';
import { publicarEnVarios } from '../../services/assignmentService';
import { mensajeDeError } from '../shared/errorHandler';
import { colorSalon } from '../shared/colorSalon';

export const MAX_SALONES = 20;

const pad = (n) => String(n).padStart(2, '0');
/** Valor para <input type="datetime-local"> en hora local. */
export const aInputLocal = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const enDias = (dias, hora = 18) => {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  d.setHours(hora, 0, 0, 0);
  return aInputLocal(d);
};

/** Atajos de fecha límite: [días desde hoy, texto]. Siempre a las 18:00. */
export const ATAJOS_FECHA = [
  [1, 'Mañana'],
  [2, 'Pasado mañana'],
  [3, 'En 3 días'],
  [7, 'En 1 semana'],
  [14, 'En 2 semanas'],
  [21, 'En 3 semanas'],
];

/** Una actividad tiene minijuego si lleva plantilla; sin ella es solo material didáctico (no se entrega). */
export const tieneMinijuego = (a) => Boolean(a?.template);

export const resumenSalones = (n) => `${n} ${n === 1 ? 'salón' : 'salones'}`;

/**
 * Asignar actividades a salones (galería con vista previa + salones + fecha).
 * - `actividadesIniciales`: ids preseleccionados (p. ej. desde una tarjeta).
 * - `salonFijo`: id de un salón preseleccionado y bloqueado (pestaña dentro de un salón).
 * - `onTerminado`: se llama al pulsar «Listo» tras publicar; `onCancelar`: muestra «Cancelar».
 */
export default function AsignarActividad({ actividadesIniciales = [], salonFijo = null, onTerminado, onCancelar }) {
  const qc = useQueryClient();
  const salones = useSalonesAsignables();
  const catalogo = useActividades(false);
  const [actividades, setActividades] = useState(actividadesIniciales);
  const [elegidos, setElegidos] = useState(salonFijo ? [salonFijo] : []);
  const [dueDate, setDueDate] = useState('');
  const [conFecha, setConFecha] = useState(true); // false = sin fecha de entrega
  const [allowLate, setAllowLate] = useState(true);
  const [errores, setErrores] = useState([]);
  const [resultado, setResultado] = useState(null);

  const publicar = useMutation({
    mutationFn: async ({ ids, salonesIds, fecha, tarde, sinFecha }) => {
      // Una petición por actividad (el contrato es por actividad); cada una es todo o nada.
      // Las de solo material no llevan fecha de entrega (no hay nada que entregar).
      const res = await Promise.allSettled(ids.map((activityId) => publicarEnVarios({ activityId, classroomIds: salonesIds, dueDate: sinFecha.has(activityId) ? null : fecha, allowLate: tarde })));
      return res.map((r, i) => ({ activityId: ids[i], ok: r.status === 'fulfilled', error: r.status === 'rejected' ? mensajeDeError(r.reason) : null }));
    },
    onSettled: (_d, _e, vars) => {
      qc.invalidateQueries({ queryKey: ['actividades'] });
      qc.invalidateQueries({ queryKey: ['progreso'] });
      (vars?.salonesIds || []).forEach((id) => qc.invalidateQueries({ queryKey: ['progreso', id] }));
    },
  });

  const alternarSalon = (id) => setElegidos((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const lista = salones.data || [];
  const todos = lista.length > 0 && elegidos.length === lista.length;

  // ¿Alguna de las elegidas tiene minijuego? Solo entonces tiene sentido pedir fecha de entrega.
  const catalogoListo = Boolean(catalogo.data);
  const soloMaterialIds = new Set((catalogo.data || []).filter((a) => !tieneMinijuego(a)).map((a) => a.id));
  const sinFecha = new Set(actividades.filter((id) => soloMaterialIds.has(id)));
  const hayElegidas = actividades.length > 0 && catalogoListo;
  const todasSoloMaterial = hayElegidas && sinFecha.size === actividades.length;
  const algunaSoloMaterial = sinFecha.size > 0 && !todasSoloMaterial;

  const enviar = (e) => {
    e.preventDefault();
    const fallos = [];
    if (!actividades.length) fallos.push('Elige al menos una actividad.');
    if (!elegidos.length) fallos.push('Elige al menos un salón.');
    if (elegidos.length > MAX_SALONES) fallos.push(`Puedes publicar en un máximo de ${MAX_SALONES} salones a la vez.`);
    if (conFecha && !todasSoloMaterial) {
      if (!dueDate) fallos.push('Elige la fecha límite.');
      else if (new Date(dueDate) <= new Date()) fallos.push('La fecha límite ya pasó. Elige una fecha futura.');
    }
    setErrores(fallos);
    if (fallos.length) return;
    publicar.mutate(
      { ids: actividades, salonesIds: elegidos, fecha: conFecha && !todasSoloMaterial ? new Date(dueDate).toISOString() : null, tarde: allowLate, sinFecha },
      { onSuccess: (r) => setResultado(r) },
    );
  };

  if (resultado) {
    const buenas = resultado.filter((r) => r.ok);
    const malas = resultado.filter((r) => !r.ok);
    const nAct = buenas.length;
    return (
      <div className="ac-resultado">
        {nAct > 0 && (
          <p role="status" className="ok ac-ok-grande">
            {nAct === 1 ? 'Publicada' : `${nAct} actividades publicadas`} en {resumenSalones(elegidos.length)}.
          </p>
        )}
        {malas.length > 0 && (
          <div role="alert" className="error-caja">
            <p>{malas.length === 1 ? 'Una actividad no se pudo publicar' : `${malas.length} actividades no se pudieron publicar`}. No se creó nada para {malas.length === 1 ? 'ella' : 'ellas'}.</p>
            <ul>{malas.map((m) => <li key={m.activityId}>{m.error}</li>)}</ul>
          </div>
        )}
        <p className="ayuda">Se guardó una copia del contenido para tus alumnos: si luego editas la actividad, lo ya publicado no cambia.</p>
        <div className="acciones">
          {malas.length > 0 && (
            <button type="button" className="btn" onClick={() => { setActividades(malas.map((m) => m.activityId)); setResultado(null); }}>Reintentar las que fallaron</button>
          )}
          {onTerminado ? (
            <button type="button" className={malas.length ? 'btn btn-sec' : 'btn'} onClick={() => onTerminado(resultado)}>Listo</button>
          ) : (
            <button type="button" className={malas.length ? 'btn btn-sec' : 'btn'} onClick={() => { setResultado(null); setActividades([]); setDueDate(''); }}>Publicar otra</button>
          )}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} className="ac-asignar" noValidate>
      <section aria-labelledby="as-act" className="ac-paso">
        <h3 id="as-act" className="h3"><span className="ac-num" aria-hidden="true">1</span> Actividades</h3>
        <SelectorActividades seleccion={actividades} onCambiar={setActividades} />
      </section>

      <section aria-labelledby="as-sal" className="ac-paso">
        <h3 id="as-sal" className="h3"><span className="ac-num" aria-hidden="true">2</span> Salones</h3>
        {salones.isPending ? <Cargando texto="Cargando tus salones…" /> : salones.isError ? <ErrorEstado error={salones.error} onReintentar={() => salones.refetch()} /> : !lista.length ? (
          <p className="ayuda">Aún no tienes salones. <Link to="/salones/crear">Crea un salón</Link> para poder publicar.</p>
        ) : (
          <fieldset className="campo ac-salones">
            <legend className="solo-lectores">Salones donde se publicará</legend>
            {salonFijo ? (
              <p className="ayuda">Se publicará en este salón.</p>
            ) : (
              <label className="radio-linea ac-todos">
                <input type="checkbox" checked={todos} onChange={() => setElegidos(todos ? [] : lista.map((s) => s.id))} />
                <span>Todos mis salones</span>
              </label>
            )}
            <ul className="ac-lista-limpia">
              {lista.filter((s) => !salonFijo || s.id === salonFijo).map((s) => (
                <li key={s.id}>
                  <label className="radio-linea ac-salon">
                    <input type="checkbox" checked={elegidos.includes(s.id)} disabled={Boolean(salonFijo)} onChange={() => alternarSalon(s.id)} />
                    <span className="ac-salon-punto" style={{ background: colorSalon(s.id) }} aria-hidden="true" />
                    <span>{s.name}</span>
                    <span className="chip chip-neutro">{s.type === 'INDIVIDUAL' ? 'Tutoría' : 'Grupo'}</span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        )}
      </section>

      <section aria-labelledby="as-fecha" className="ac-paso">
        <h3 id="as-fecha" className="h3"><span className="ac-num" aria-hidden="true">3</span> Fecha límite</h3>
        {todasSoloMaterial ? (
          <p className="ayuda" role="note">
            {actividades.length === 1 ? 'Esta actividad es solo material didáctico' : 'Estas actividades son solo material didáctico'}: no hay minijuego que entregar, así que no lleva fecha límite.
            Tus alumnos la verán en cuanto la publiques.
          </p>
        ) : (
          <>
            <label className="interruptor">
              <input type="checkbox" role="switch" checked={conFecha} onChange={(e) => setConFecha(e.target.checked)} />
              <span className="interruptor-pista" aria-hidden="true" />
              <span>Fecha de entrega obligatoria</span>
            </label>
            {algunaSoloMaterial && (
              <p className="ayuda" role="note">
                {sinFecha.size === 1 ? '1 de las actividades elegidas es solo material didáctico' : `${sinFecha.size} de las actividades elegidas son solo material didáctico`} y se publicará sin fecha límite: no hay nada que entregar.
              </p>
            )}
            {!conFecha ? (
              <p className="ayuda">Sin fecha límite: tus alumnos pueden hacerla cuando quieran y nunca aparece como atrasada.</p>
            ) : (
              <>
                <label className="campo">
                  <span>Entrega hasta</span>
                  <input type="datetime-local" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
                </label>
                <div className="filtros" role="group" aria-label="Atajos de fecha">
                  {ATAJOS_FECHA.map(([dias, texto]) => {
                    const valor = enDias(dias);
                    return (
                      <button key={dias} type="button" className="btn btn-sec btn-chico" aria-pressed={dueDate === valor} onClick={() => setDueDate(valor)}>{texto}</button>
                    );
                  })}
                </div>
                <label className="radio-linea">
                  <input type="checkbox" checked={allowLate} onChange={(e) => setAllowLate(e.target.checked)} />
                  Permitir entregas tardías (se marcan como tarde)
                </label>
              </>
            )}
          </>
        )}
      </section>

      <p className="ayuda">Al publicar se congela una copia: si luego editas la actividad, lo ya publicado no cambia.</p>
      {errores.length > 0 && (
        <div role="alert" className="error-caja"><ul>{errores.map((er) => <li key={er}>{er}</li>)}</ul></div>
      )}
      {publicar.isError && <p role="alert" className="error-texto">{mensajeDeError(publicar.error)}</p>}
      <div className="acciones ac-barra">
        <button className="btn" type="submit" disabled={publicar.isPending}>
          {publicar.isPending ? 'Publicando…' : actividades.length > 1 ? `Publicar ${actividades.length} actividades` : 'Publicar'}
        </button>
        {onCancelar && <button type="button" className="btn btn-sec" onClick={onCancelar}>Cancelar</button>}
        <span className="ayuda ac-resumen" aria-live="polite">
          {actividades.length || elegidos.length ? `${actividades.length} ${actividades.length === 1 ? 'actividad' : 'actividades'} · ${resumenSalones(elegidos.length)}` : ''}
        </span>
      </div>
    </form>
  );
}

