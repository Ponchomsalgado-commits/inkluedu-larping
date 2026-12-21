import Dialogo from '../Dialogo';
import LienzoActividad from '../LienzoActividad';
import { Cargando, ErrorEstado, Vacio } from '../Estados';
import { tipoDeMaterial } from '../shared/materialUtils';
import { useActividad, usePlantillas } from './consultas';
import VisorDesplazable from './VisorDesplazable';

export function VistaMaterial({ item }) {
  const t = tipoDeMaterial(item);
  if (t === 'imagen') return <img src={item.url} alt={`Vista previa de ${item.name}`} className="vista-media" loading="lazy" />;
  if (t === 'video') return <video src={item.url} controls className="vista-media"><track kind="captions" /></video>;
  if (t === 'audio') return <audio src={item.url} controls aria-label={item.name} />;
  // PDF y TXT: se muestran dentro de la página, en una ventana con su propio desplazamiento.
  return (
    <div className="vista-documento">
      <iframe src={item.url} title={`Documento ${item.name}`} className="vista-documento-marco" loading="lazy" />
      <p className="ayuda"><a href={item.url} target="_blank" rel="noreferrer">Abrir «{item.name}» en una pestaña nueva</a></p>
    </div>
  );
}

/**
 * Cuerpo de la vista previa a partir de datos ya cargados:
 * `vista` = { titulo, contenido, skin, settings, instrucciones, media? }. No guarda nada.
 */
export function CuerpoPrevia({ vista, onSalir }) {
  if (!vista) return null;
  const tieneJuego = Boolean(vista.contenido?.preguntas?.length);
  const media = vista.media || [];
  if (!tieneJuego && !media.length) {
    return <Vacio titulo="No hay nada que previsualizar">Esta actividad aún no tiene preguntas ni material.</Vacio>;
  }
  return (
    <div className="ac-previa">
      {tieneJuego && (
        <LienzoActividad modo="paginado" contenido={vista.contenido} skin={vista.skin} settings={vista.settings} instrucciones={vista.instrucciones} titulo={vista.titulo} />
      )}
      {!tieneJuego && vista.instrucciones && <p className="lienzo-instrucciones"><strong>Instrucciones: </strong>{vista.instrucciones}</p>}
      {media.length > 0 && (
        <section aria-label="Material de la actividad" className="ac-previa-material">
          <h3>Material</h3>
          <VisorDesplazable etiqueta="Material de la actividad" onSalir={onSalir} textoSalir="← Salir de la vista previa">
            <ul className="ac-lista-limpia">
              {media.map((m) => <li key={m.key}><p className="nombre-archivo">{m.name}</p><VistaMaterial item={m} /></li>)}
            </ul>
          </VisorDesplazable>
        </section>
      )}
    </div>
  );
}

/** Convierte la respuesta de GET /activities/:id en `vista`. */
export function vistaDeActividad(act, plantillas = []) {
  if (!act) return null;
  const pl = plantillas.find((p) => p.id === act.templateId);
  return { titulo: act.title, contenido: act.contentJson, skin: pl?.skin, settings: act.settings, instrucciones: act.instructions, media: act.media };
}

/** Hook: carga lo necesario para previsualizar una actividad guardada. */
export function usePrevia(id, enabled = true) {
  const act = useActividad(id, enabled);
  const pls = usePlantillas();
  const error = act.error || pls.error;
  return {
    cargando: (act.isPending && act.fetchStatus !== 'idle') || pls.isPending,
    error,
    vista: act.data && pls.data ? vistaDeActividad(act.data, pls.data) : null,
    reintentar: () => { act.refetch(); pls.refetch(); },
  };
}

/** Diálogo de vista previa de una actividad guardada (por id) o de un borrador (`vista`). */
export default function VistaPreviaActividad({ id, vista: vistaDirecta, abierto, titulo, onCerrar, acciones }) {
  const carga = usePrevia(id, abierto && !vistaDirecta);
  const vista = vistaDirecta || carga.vista;
  return (
    <Dialogo abierto={abierto} titulo={titulo || 'Vista del alumno'} onCerrar={onCerrar}>
      <div className="ac-ancho">
        <p className="ayuda">Así la verá el alumno. Nada de lo que respondas aquí se guarda.</p>
        {!vistaDirecta && carga.cargando ? <Cargando texto="Cargando vista previa…" /> : !vistaDirecta && carga.error ? <ErrorEstado error={carga.error} onReintentar={carga.reintentar} /> : <CuerpoPrevia vista={vista} onSalir={onCerrar} />}
        <div className="acciones">
          <button type="button" className="btn" onClick={onCerrar} autoFocus>Cerrar</button>
          {acciones}
        </div>
      </div>
    </Dialogo>
  );
}
