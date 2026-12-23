import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { obtenerMisSalones, obtenerProgreso, obtenerResumenBadges } from '../services/classroomService';
import { Cargando, ErrorEstado, Vacio } from '../components/Estados';
import CodigoSalon from '../components/CodigoSalon';
import Avatar from '../components/Avatar';
import ListaAlumnos from '../components/ListaAlumnos';
import PublicarEnSalon from '../components/PublicarEnSalon';
import AjustesSalon from '../components/AjustesSalon';
import Dialogo from '../components/Dialogo';
import EditarAsignacion from '../components/EditarAsignacion';
import { faltaApellido, nombreLista, ordenarAlumnos } from '../components/shared/nombreAlumno';

export const REFRESCO_TABLERO_MS = 20_000;
const PESTANAS = [['alumnos', 'Alumnos'], ['calificacion', 'Calificación'], ['crear', 'Publicar'], ['ajustes', 'Ajustes']];

const ETIQUETA = { completado: ['✔', 'Completado', 'chip-ok'], atrasado: ['!', 'Atrasado', 'chip-aviso'], pendiente: ['…', 'Pendiente', 'chip-neutro'] };

const limite = (a) => (a.dueDate ? `Límite: ${new Date(a.dueDate).toLocaleDateString('es-MX')}` : 'Sin fecha límite');

/** Botón «Editar» de una actividad publicada (fecha, material e instrucciones). */
function EditarPublicada({ asignacion, onEditar }) {
  return (
    <button type="button" className="btn btn-sec btn-chico tablero-editar" onClick={() => onEditar(asignacion)} aria-label={`Editar ${asignacion.title}`}>
      Editar
    </button>
  );
}

function Tablero({ id }) {
  const [editando, setEditando] = useState(null); // asignación que se edita
  const [aviso, setAviso] = useState('');
  const [filtroAbierto, setFiltroAbierto] = useState(false);
  const filtroRef = useRef(null);
  // El menú se cierra al hacer clic fuera o con Escape.
  useEffect(() => {
    if (!filtroAbierto) return undefined;
    const fuera = (e) => { if (!filtroRef.current?.contains(e.target)) setFiltroAbierto(false); };
    const tecla = (e) => { if (e.key === 'Escape') setFiltroAbierto(false); };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla); };
  }, [filtroAbierto]);
  // Guardamos las actividades ocultas: las nuevas que se publiquen aparecen solas.
  const [ocultas, setOcultas] = useState(() => new Set());
  const alternarActividad = (actividadId) => setOcultas((prev) => {
    const sig = new Set(prev);
    if (sig.has(actividadId)) sig.delete(actividadId); else sig.add(actividadId);
    return sig;
  });
  const q = useQuery({ queryKey: ['progreso', id], queryFn: () => obtenerProgreso(id), refetchInterval: REFRESCO_TABLERO_MS, staleTime: 5_000 });
  const badges = useQuery({ queryKey: ['badges', id], queryFn: () => obtenerResumenBadges(id), refetchInterval: REFRESCO_TABLERO_MS, staleTime: 5_000 });
  if (q.isPending) return <Cargando texto="Cargando el avance…" />;
  if (q.isError) return <ErrorEstado error={q.error} onReintentar={() => q.refetch()} />;
  const { assignments = [], cells = [] } = q.data;
  const students = ordenarAlumnos(q.data.students || []);
  if (!assignments.length) return <Vacio titulo="Todavía no hay actividades publicadas">Ve a «Publicar» para asignar la primera.</Vacio>;
  const dialogoEditar = (
    <Dialogo abierto={Boolean(editando)} titulo={editando ? `Editar «${editando.title}»` : 'Editar'} onCerrar={() => setEditando(null)}>
      {editando && (
        <EditarAsignacion
          id={editando.id}
          onCancelar={() => setEditando(null)}
          onGuardado={() => { setAviso(`Se guardaron los cambios de «${editando.title}». Tus alumnos verán un aviso.`); setEditando(null); }}
        />
      )}
    </Dialogo>
  );
  const abrirEditar = (a) => { setAviso(''); setEditando(a); };
  const avisoGuardado = <p role="status" className="ok">{aviso}</p>;
  if (!students.length) {
    return (
      <div>
        {avisoGuardado}
        <Vacio titulo="Todavía no hay alumnos en este salón">Comparte el código para que se unan.</Vacio>
        <ul className="publicadas">
          {assignments.map((a) => (
            <li key={a.id}><span><strong>{a.title}</strong> <span className="ayuda">{limite(a)}</span></span><EditarPublicada asignacion={a} onEditar={abrirEditar} /></li>
          ))}
        </ul>
        {dialogoEditar}
      </div>
    );
  }
  const celda = (s, a) => cells.find((c) => c.studentId === s && c.assignmentId === a);
  const visibles = assignments.filter((a) => !ocultas.has(a.id));
  const filtrando = visibles.length < assignments.length;
  return (
    <div>
      {avisoGuardado}
      <div className="tablero-barra">
        <p className="ayuda" aria-live="polite">Se actualiza solo cada {REFRESCO_TABLERO_MS / 1000} segundos.{q.isFetching ? ' Actualizando…' : ''}</p>
        <div className="filtro" ref={filtroRef}>
          <button type="button" className="btn btn-sec btn-chico" aria-expanded={filtroAbierto} aria-controls="filtro-actividades" onClick={() => setFiltroAbierto((v) => !v)}>
            {filtrando ? `Filtrar (${visibles.length}/${assignments.length})` : 'Filtrar'}
          </button>
          {filtroAbierto && (
            <div id="filtro-actividades" role="group" aria-label="Actividades a mostrar" className="filtro-panel">
              {assignments.map((a) => (
                <label key={a.id} className="filtro-opcion">
                  <input type="checkbox" checked={!ocultas.has(a.id)} onChange={() => alternarActividad(a.id)} />
                  {a.title}
                </label>
              ))}
              <button type="button" className="btn btn-sec btn-chico" onClick={() => setOcultas(new Set())} disabled={!filtrando}>Mostrar todas</button>
            </div>
          )}
        </div>
      </div>
      {visibles.length ? (
      <div className="tabla-scroll">
        <table className="tablero">
          <caption className="solo-lectores">Avance por alumno y actividad</caption>
          <thead>
            <tr>
              <th scope="col">Alumno</th>
              {visibles.map((a) => (
                <th scope="col" key={a.id}>{a.title}<br /><span className="ayuda">{limite(a)}</span><br /><EditarPublicada asignacion={a} onEditar={abrirEditar} /></th>
              ))}
            </tr>
          </thead>
          <tbody>
            {students.map((s) => (
              <tr key={s.studentId}>
                <th scope="row"><span className="alumno-nombre"><Avatar id={s.avatarId} nombre={s.name} tamano="s" />{nombreLista(s)}{faltaApellido(s) && <small className="pista-falta"> Falta apellido</small>}</span></th>
                {visibles.map((a) => {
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
      ) : (
        <Vacio titulo="Ninguna actividad seleccionada"></Vacio>
      )}
      {badges.data?.length > 0 && (
        <section aria-labelledby="bd">
          <h3 id="bd">Insignias del salón</h3>
          <ul>{badges.data.map((b) => <li key={b.code}>{b.name}: {b.count}</li>)}</ul>
        </section>
      )}
      {dialogoEditar}
    </div>
  );
}


export default function Clase() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const inicial = PESTANAS.some(([k]) => k === params.get('tab')) ? params.get('tab') : 'alumnos';
  const [tab, setTab] = useState(inicial);
  const salones = useQuery({ queryKey: ['salones', 'mios'], queryFn: obtenerMisSalones, staleTime: 30_000 });
  const salon = salones.data?.find((s) => s.id === id);
  const irA = (k) => {
    setTab(k);
    requestAnimationFrame(() => document.getElementById(`ct-${k}`)?.focus());
  };

  return (
    <div className="pagina pagina-ancha">
      <p><Link to={salon?.type === 'INDIVIDUAL' ? '/individual' : '/grupos'}>← {salon?.type === 'INDIVIDUAL' ? 'Tutorías individuales' : 'Grupos'}</Link></p>
      {salones.isPending ? <Cargando texto="Cargando salón…" /> : salones.isError ? <ErrorEstado error={salones.error} onReintentar={() => salones.refetch()} /> : !salon ? (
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
                  if (e.key === 'ArrowRight') { irA(PESTANAS[(i + 1) % PESTANAS.length][0]); e.preventDefault(); }
                  if (e.key === 'ArrowLeft') { irA(PESTANAS[(i + PESTANAS.length - 1) % PESTANAS.length][0]); e.preventDefault(); }
                }}>{t}</button>
            ))}
          </div>
          <div role="tabpanel" id={`cp-${tab}`} aria-labelledby={`ct-${tab}`}>
            {tab === 'alumnos' && <ListaAlumnos salonId={id} individual={salon.type === 'INDIVIDUAL'} />}
            {tab === 'calificacion' && <Tablero id={id} />}
            {tab === 'crear' && <PublicarEnSalon id={id} />}
            {tab === 'ajustes' && <AjustesSalon salon={salon} />}
          </div>
        </>
      )}
    </div>
  );
}
