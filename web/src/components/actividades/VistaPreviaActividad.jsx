import { useEffect, useState } from 'react';
import Dialogo from '../Dialogo';
import LienzoActividad from '../LienzoActividad';
import { Cargando, ErrorEstado, Vacio } from '../Estados';
import { tipoDeMaterial, urlSegura } from '../shared/materialUtils';
import { useActividad, usePlantillas } from './consultas';
import VisorDesplazable from './VisorDesplazable';

/** Descarga el texto de una URL firmada (docx convertido o enlace). */
function useTexto(url) {
  const [estado, setEstado] = useState({ texto: null, error: false });
  useEffect(() => {
    let vivo = true;
    fetch(url)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error('http'))))
      .then((texto) => vivo && setEstado({ texto, error: false }))
      .catch(() => vivo && setEstado({ texto: null, error: true }));
    return () => { vivo = false; };
  }, [url]);
  return estado;
}

function VistaWord({ item }) {
  const { texto, error } = useTexto(item.url);
  return (
    <>
      {texto != null && <iframe sandbox="" srcDoc={texto} title={`Documento ${item.name}`} className="vista-word" style={{ width: '100%', height: '60vh', border: '1px solid #ccc', background: '#fff' }} />}
      {texto == null && !error && <p>Cargando documento…</p>}
      <p><a href={item.url} target="_blank" rel="noopener noreferrer">Abrir «{item.name}» en una pestaña nueva</a></p>
    </>
  );
}

function VistaEnlace({ item }) {
  const { texto, error } = useTexto(item.url);
  const destino = urlSegura(texto);
  return (
    <p>
      <span aria-hidden="true">🔗 </span>
      {error ? 'No se pudo cargar el enlace.' : texto == null ? 'Cargando enlace…' : <span className="nombre-archivo">{texto.trim()}</span>}{' '}
      {destino && <a className="btn btn-sec btn-chico" href={destino} target="_blank" rel="noopener noreferrer">Abrir</a>}
    </p>
  );
}

export function VistaMaterial({ item }) {
  const t = tipoDeMaterial(item);
  if (t === 'imagen') return <img src={item.url} alt={`Vista previa de ${item.name}`} className="vista-media" loading="lazy" />;
  if (t === 'video') return <video src={item.url} controls className="vista-media"><track kind="captions" /></video>;
  if (t === 'word') return <VistaWord item={item} />;
  if (t === 'enlace') return <VistaEnlace item={item} />;
  if (t === 'audio') return <audio src={item.url} controls aria-label={item.name} />;
  return <p>«{item.name}» es un documento. <a href={item.url} target="_blank" rel="noopener noreferrer">Abrir en una pestaña nueva</a></p>;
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
