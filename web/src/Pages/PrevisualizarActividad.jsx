import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Cargando, ErrorEstado, Vacio } from '../components/Estados';
import { CuerpoPrevia, usePrevia } from '../components/actividades/VistaPreviaActividad';
import { rutaInterna } from '../components/shared/rutaInterna';
import '../styles/actividades.css';

/** Ruta /actividades/previa: vista del alumno a pantalla completa (por `?actividad=ID`). No guarda nada. */
export default function PrevisualizarActividad() {
  const location = useLocation();
  const [params] = useSearchParams();
  const actividadId = params.get('actividad');
  const volver = rutaInterna(location.state?.volver || params.get('volver'), '/actividades');
  const { cargando, error, vista, reintentar } = usePrevia(actividadId);

  return (
    <div className="pagina pagina-estrecha">
      <header className="encabezado-pagina">
        <h1>Vista del alumno</h1>
        <p>Así verá el alumno esta actividad. Nada de lo que respondas aquí se guarda.</p>
      </header>
      <p><Link to={volver}>← Volver</Link></p>
      {!actividadId ? (
        <Vacio titulo="No hay nada que previsualizar">Elige una actividad desde la biblioteca.</Vacio>
      ) : cargando ? <Cargando texto="Cargando previsualización…" /> : error ? <ErrorEstado error={error} onReintentar={reintentar} /> : <CuerpoPrevia vista={vista} />}
    </div>
  );
}
