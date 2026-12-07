import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { obtenerMiembros, obtenerMisSalones, obtenerProgreso, obtenerResumenBadges } from '../services/classroomService';
import { obtenerMisActividades, publicarActividad } from '../services/activityService';
import { useCarga } from '../components/useCarga';
import { Cargando, ErrorEstado, Vacio } from '../components/Estados';
import CodigoSalon from '../components/CodigoSalon';
import Avatar from '../components/Avatar';
import { mensajeDeError } from '../components/shared/errorHandler';

export const REFRESCO_TABLERO_MS = 20_000;
const PESTANAS = [['alumnos', 'Alumnos'], ['calificacion', 'Actividad / calificación'], ['crear', 'Crear actividad']];

const ETIQUETA = { completado: ['✔', 'Completado', 'chip-ok'], atrasado: ['!', 'Atrasado', 'chip-aviso'], pendiente: ['…', 'Pendiente', 'chip-neutro'] };

function Alumnos({ id }) {
  const { datos, cargando, error, recargar } = useCarga(() => obtenerMiembros(id), [id]);
  if (cargando) return <Cargando texto="Cargando alumnos…" />;
  if (error) return <ErrorEstado error={error} onReintentar={recargar} />;
  if (!datos.length) return <Vacio titulo="Aún no se ha unido nadie">Comparte el código del salón con tus alumnos.</Vacio>;
  return (
    <ul className="miembros">
      {datos.map((m) => <li key={m.studentId}><span className="alumno-nombre"><Avatar id={m.avatarId} nombre={m.name} />{m.name}</span><span className="ayuda">Desde {new Date(m.joinedAt).toLocaleDateString('es-MX')}</span></li>)}
    </ul>
  );
}

function Tablero({ id }) {
  const q = useQuery({ queryKey: ['progreso', id], queryFn: () => obtenerProgreso(id), refetchInterval: REFRESCO_TABLERO_MS });
  const badges = useQuery({ queryKey: ['badges', id], queryFn: () => obtenerResumenBadges(id), refetchInterval: REFRESCO_TABLERO_MS });
  if (q.isPending) return <Cargando texto="Cargando el avance…" />;
  if (q.isError) return <ErrorEstado error={q.error} onReintentar={() => q.refetch()} />;
  const { assignments = [], students = [], cells = [] } = q.data;
  if (!assignments.length) return <Vacio titulo="Todavía no hay actividades publicadas">Ve a «Crear actividad» para publicar la primera.</Vacio>;
  if (!students.length) return <Vacio titulo="Todavía no hay alumnos en este salón">Comparte el código para que se unan.</Vacio>;
  const celda = (s, a) => cells.find((c) => c.studentId === s && c.assignmentId === a);
  return (
    <div>
      <p className="ayuda" aria-live="polite">Se actualiza solo cada {REFRESCO_TABLERO_MS / 1000} segundos.{q.isFetching ? ' Actualizando…' : ''}</p>
      <div className="tabla-scroll">
        <table className="tablero">
          <caption className="solo-lectores">Avance por alumno y actividad</caption>
          <thead>
            <tr>
              <th scope="col">Alumno</th>
              {assignments.map((a) => (
                <th scope="col" key={a.id}>{a.title}<br /><span className="ayuda">Límite: {new Date(a.dueDate).toLocaleDateString('es-MX')}</span></th>
              ))}
            </tr>
          </thead>
          <tbody>
            {students.map((s) => (
              <tr key={s.studentId}>
                <th scope="row"><span className="alumno-nombre"><Avatar id={s.avatarId} nombre={s.name} tamano="s" />{s.name}</span></th>
                {assignments.map((a) => {
                  const c = celda(s.studentId, a.id);
                  const estado = c?.estado || 'pendiente';
                  const [icono, texto, clase] = ETIQUETA[estado] || ETIQUETA.pendiente;
                  return (
                    <td key={a.id} data-estado={estado}>
                      <span className={`chip ${clase}`}><span aria-hidden="true">{icono}</span>{texto}</span>
                      {estado === 'completado' && c && <span className="ayuda"> {c.score}/{c.total}{c.late ? ' (tarde)' : ''}</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {badges.data?.length > 0 && (
        <section aria-labelledby="bd">
          <h3 id="bd">Insignias del salón</h3>
          <ul>{badges.data.map((b) => <li key={b.code}>{b.name}: {b.count}</li>)}</ul>
        </section>
      )}
    </div>
  );
}

function CrearYPublicar({ id }) {
  const qc = useQueryClient();
  const acts = useCarga(obtenerMisActividades, []);
  const [activityId, setActivityId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [allowLate, setAllowLate] = useState(true);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [enviando, setEnviando] = useState(false);

  const publicar = async (e) => {
    e.preventDefault();
    setError('');
    setOk('');
    if (!activityId) return setError('Elige una actividad.');
    if (!dueDate) return setError('Elige la fecha límite.');
    setEnviando(true);
    try {
      await publicarActividad({ activityId, classroomId: id, dueDate: new Date(dueDate).toISOString(), allowLate });
      setOk('¡Publicada! Se congeló una copia del contenido para tus alumnos.');
      qc.invalidateQueries({ queryKey: ['progreso', id] });
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setEnviando(false);
    }
  };

  if (acts.cargando) return <Cargando texto="Cargando tus actividades…" />;
  if (acts.error) return <ErrorEstado error={acts.error} onReintentar={acts.recargar} />;
  if (!acts.datos.length) return <Vacio titulo="Primero crea una actividad"><Link className="btn" to="/editor">Ir al editor</Link></Vacio>;

  return (
    <form onSubmit={publicar} className="formulario" noValidate>
      <label className="campo">
        <span>Actividad</span>
        <select value={activityId} onChange={(e) => setActivityId(e.target.value)} required>
          <option value="">Elige una…</option>
          {acts.datos.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
        </select>
      </label>
      <label className="campo">
        <span>Fecha límite</span>
        <input type="datetime-local" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
      </label>
      <label className="radio-linea">
        <input type="checkbox" checked={allowLate} onChange={(e) => setAllowLate(e.target.checked)} />
        Permitir entregas tardías (se marcan como tarde)
      </label>
      <p className="ayuda">Al publicar se congela una copia: si luego editas la actividad, lo ya publicado no cambia.</p>
      <p role="alert" className="error-texto">{error}</p>
      <p role="status" className="ok">{ok}</p>
      <button className="btn" type="submit" disabled={enviando}>{enviando ? 'Publicando…' : 'Publicar en este salón'}</button>
    </form>
  );
}

export default function Clase() {
  const { id } = useParams();
  const [tab, setTab] = useState('alumnos');
  const salones = useCarga(obtenerMisSalones, []);
  const salon = salones.datos?.find((s) => s.id === id);

  return (
    <div className="pagina">
      <p><Link to="/grupos">← Grupos</Link></p>
      {salones.cargando ? <Cargando texto="Cargando salón…" /> : salones.error ? <ErrorEstado error={salones.error} onReintentar={salones.recargar} /> : !salon ? (
        <Vacio titulo="No encontramos este salón"><Link className="btn" to="/grupos">Volver a Grupos</Link></Vacio>
      ) : (
        <>
          <header className="encabezado-pagina">
            <h1>{salon.name}</h1>
            <p>Mira quién se unió, revisa el avance y publica actividades.</p>
          </header>
          <CodigoSalon salon={salon} />
          <div role="tablist" aria-label="Secciones del salón" className="pestanas">
            {PESTANAS.map(([k, t]) => (
              <button key={k} type="button" role="tab" id={`ct-${k}`} aria-selected={tab === k} aria-controls={`cp-${k}`} tabIndex={tab === k ? 0 : -1} onClick={() => setTab(k)}
                onKeyDown={(e) => {
                  const i = PESTANAS.findIndex(([x]) => x === tab);
                  if (e.key === 'ArrowRight') { setTab(PESTANAS[(i + 1) % 3][0]); e.preventDefault(); }
                  if (e.key === 'ArrowLeft') { setTab(PESTANAS[(i + 2) % 3][0]); e.preventDefault(); }
                }}>{t}</button>
            ))}
          </div>
          <div role="tabpanel" id={`cp-${tab}`} aria-labelledby={`ct-${tab}`}>
            {tab === 'alumnos' && <Alumnos id={id} />}
            {tab === 'calificacion' && <Tablero id={id} />}
            {tab === 'crear' && <CrearYPublicar id={id} />}
          </div>
        </>
      )}
    </div>
  );
}
