import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { obtenerActividad, obtenerPlantillas } from '../services/activityService';
import { useCarga } from '../components/useCarga';
import { Cargando, ErrorEstado, Vacio } from '../components/Estados';
import LienzoActividad from '../components/LienzoActividad';
import { rutaInterna } from '../components/shared/rutaInterna';

export default function PrevisualizarActividad() {
  const location = useLocation();
  const [params] = useSearchParams();
  const borrador = location.state?.borrador || null;
  const actividadId = params.get('actividad');
  const volver = rutaInterna(location.state?.volver || params.get('volver'), '/editor');

  const { datos, cargando, error, recargar } = useCarga(async () => {
    if (borrador || !actividadId) return null;
    const [act, plantillas] = await Promise.all([obtenerActividad(actividadId), obtenerPlantillas()]);
    const pl = plantillas.find((p) => p.id === act.templateId);
    // Los ajustes se leen del servidor, no del navegador.
    return { contenido: act.contentJson, skin: pl?.skin, settings: act.settings, instructions: act.instructions, title: act.title };
  }, [actividadId]);

  const vista = borrador || datos;
  return (
    <div className="pagina pagina-estrecha">
      <header className="encabezado-pagina">
        <h1>Vista del alumno</h1>
        <p>Así verá el alumno esta actividad. Nada de lo que respondas aquí se guarda.</p>
      </header>
      <p><Link to={volver}>← Volver</Link></p>
      {cargando ? <Cargando texto="Cargando previsualización…" /> : error ? <ErrorEstado error={error} onReintentar={recargar} /> : !vista || !vista.contenido ? (
        <Vacio titulo="No hay nada que previsualizar">Elige una actividad con plantilla desde el Editor.</Vacio>
      ) : (
        <LienzoActividad modo="paginado" contenido={vista.contenido} skin={vista.skin} settings={vista.settings} instrucciones={vista.instructions} titulo={vista.title} />
      )}
    </div>
  );
}
