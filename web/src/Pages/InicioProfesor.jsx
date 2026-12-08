import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../auth/useAuth';
import { obtenerAsignacionesProfesor, obtenerMisSalones } from '../services/classroomService';
import { obtenerMisActividades } from '../services/activityService';
import { Cargando, ErrorEstado, Vacio } from '../components/Estados';
import { colorSalon } from '../components/shared/colorSalon';

const STALE = 30_000; // las listas de Inicio no necesitan estar al segundo
const fecha = (iso) => new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'long' });

/** Cada bloque de Inicio carga por su cuenta: uno que falle no tumba la pantalla. */
function Bloque({ id, titulo, ayuda, enlace, q, vacio, children }) {
  return (
    <section aria-labelledby={id} className="bloque-inicio">
      <div className="bloque-cab">
        <div>
          <h2 id={id} className="h3">{titulo}</h2>
          {ayuda && <p className="ayuda">{ayuda}</p>}
        </div>
        {enlace}
      </div>
      {q.isPending ? <Cargando texto="Cargando…" /> : q.isError ? <ErrorEstado error={q.error} onReintentar={() => q.refetch()} /> : !q.data?.length ? vacio : children}
    </section>
  );
}

export default function InicioProfesor() {
  const { usuario } = useAuth();
  const acts = useQuery({ queryKey: ['inicio', 'actividades'], queryFn: obtenerMisActividades, staleTime: STALE });
  const asig = useQuery({ queryKey: ['inicio', 'asignaciones'], queryFn: obtenerAsignacionesProfesor, staleTime: STALE });
  const salones = useQuery({ queryKey: ['inicio', 'salones'], queryFn: obtenerMisSalones, staleTime: STALE });

  const recientes = [...(acts.data || [])].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)).slice(0, 3);
  const porRevisar = (asig.data || []).slice(0, 4);

  return (
    <div className="pagina inicio-profesor">
      <header className="encabezado-pagina">
        <h1>Hola, {usuario?.name || 'profe'}</h1>
        <p>¿Qué quieres hacer hoy?</p>
      </header>

      <Link className="btn btn-grande" to="/actividades/nueva">Crear actividad</Link>

      <Bloque
        id="in-seguir" titulo="Seguir donde lo dejaste" q={acts}
        enlace={<Link to="/actividades">Ver todas</Link>}
        vacio={<Vacio titulo="Aún no tienes actividades">Crea la primera con el botón de arriba; puedes partir de una plantilla.</Vacio>}
      >
        <ul className="lista-simple">
          {recientes.map((a) => (
            <li key={a.id}>
              <Link className="fila-enlace" to={`/actividades/editar?actividad=${encodeURIComponent(a.id)}`}>
                <span className="fila-titulo">{a.title}</span>
                <span className="ayuda">Editada el {fecha(a.updatedAt)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Bloque>

      <Bloque
        id="in-revisar" titulo="Por calificar" ayuda="Tus publicaciones más recientes y cuántos alumnos ya entregaron." q={asig}
        vacio={<Vacio titulo="Todavía no has publicado nada">Cuando publiques una actividad en un grupo, verás aquí quién ya la entregó.</Vacio>}
      >
        <ul className="lista-simple">
          {porRevisar.map((a) => {
            const completo = a.memberCount > 0 && a.submittedCount >= a.memberCount;
            return (
              <li key={a.id}>
                <Link className="fila-enlace" to={`/grupos/${a.classroomId}?tab=calificacion`}>
                  <span className="fila-titulo">{a.title}<span className="chip chip-salon">{a.classroomName}</span></span>
                  <span className={`chip ${completo ? 'chip-ok' : 'chip-neutro'}`}>
                    <span aria-hidden="true">{completo ? '✔' : '…'}</span>
                    {a.submittedCount} de {a.memberCount} entregaron
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </Bloque>

      <Bloque
        id="in-grupos" titulo="Tus grupos" q={salones}
        enlace={<Link to="/grupos">Ver todos</Link>}
        vacio={<Vacio titulo="Aún no tienes grupos">Crea un grupo y comparte el código con tus alumnos.<div className="acciones"><Link className="btn" to="/salones/crear">Crear un grupo</Link></div></Vacio>}
      >
        <ul className="tarjetas tarjetas-chicas">
          {(salones.data || []).slice(0, 6).map((s) => (
            <li key={s.id} className="tarjeta tarjeta-salon" style={{ borderTopColor: colorSalon(s.id) }}>
              <h3 className="h3"><Link to={`/grupos/${s.id}`}>{s.name}</Link></h3>
              <p className="ayuda">{s.memberCount} {s.memberCount === 1 ? 'alumno' : 'alumnos'}{s.type === 'INDIVIDUAL' ? ' · tutoría' : ''}</p>
            </li>
          ))}
        </ul>
      </Bloque>
    </div>
  );
}
