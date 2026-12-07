import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  archivarActividad, crearActividad, editarActividad, obtenerActividad, obtenerPlantillas,
} from '../services/activityService';
import { useCarga } from '../components/useCarga';
import { Cargando, ErrorEstado } from '../components/Estados';
import LienzoActividad from '../components/LienzoActividad';
import TemplateEditor from '../components/TemplateEditor';
import SubirMaterial from '../components/SubirMaterial';
import ElegirMaterialGaleria from '../components/ElegirMaterialGaleria';
import { LETRA_MAX, LETRA_MIN, normalizarAjustes } from '../components/shared/ajustesLectura';
import { contenidoVacio } from '../components/shared/preguntaVacia';
import { limitesDeSchema, validarPreguntas } from '../components/shared/validarPreguntas';
import { mensajeDeError, normalizarError } from '../components/shared/errorHandler';
import { rutaInterna } from '../components/shared/rutaInterna';

const PESTANAS = [['contenido', 'Contenido'], ['diseno', 'Diseño'], ['ajustes', 'Ajustes']];
export const claveBorrador = (id) => `inkluedu.borrador.${id || 'nuevo'}`;

function leerBorrador(clave) {
  try {
    return JSON.parse(sessionStorage.getItem(clave) || 'null');
  } catch {
    return null;
  }
}

function Formulario({ plantillas, actividad, plantillaId, volver }) {
  const navigate = useNavigate();
  const location = useLocation();
  const claveB = claveBorrador(actividad?.id || plantillaId);
  const inicial = useMemo(() => {
    const b = leerBorrador(claveB);
    if (b) return b;
    const tid = actividad?.templateId || plantillaId || null;
    const plantilla = plantillas.find((p) => p.id === tid);
    return {
      templateId: tid,
      title: actividad?.title || '',
      contenido: actividad?.contentJson || (plantilla ? contenidoVacio(limitesDeSchema(plantilla.schemaJson).minPreguntas, limitesDeSchema(plantilla.schemaJson).minOpciones) : null),
      settings: normalizarAjustes(actividad?.settings),
      instructions: actividad?.instructions || '',
      mediaKeys: actividad?.mediaKeys || [],
    };
  }, [actividad, plantillaId, plantillas, claveB]);

  // El borrador solo sirve para el viaje de ida y vuelta a la previsualización.
  useEffect(() => { sessionStorage.removeItem(claveB); }, [claveB]);

  const [templateId, setTemplateId] = useState(inicial.templateId);
  const [title, setTitle] = useState(inicial.title);
  const [contenido, setContenido] = useState(inicial.contenido);
  const [settings, setSettings] = useState(inicial.settings);
  const [instructions, setInstructions] = useState(inicial.instructions);
  const [mediaKeys, setMediaKeys] = useState(inicial.mediaKeys);
  const [tab, setTab] = useState('contenido');
  const [errores, setErrores] = useState([]);
  const [errorGeneral, setErrorGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [refresco, setRefresco] = useState(0);

  const plantilla = plantillas.find((p) => p.id === templateId) || null;
  const hermanas = plantilla ? plantillas.filter((p) => p.type === plantilla.type) : [];
  const limites = limitesDeSchema(plantilla?.schemaJson);

  const validar = () => {
    const lista = [];
    if (!title.trim()) lista.push({ field: '/title', message: 'Escribe un título para la actividad.' });
    if (plantilla) lista.push(...validarPreguntas(contenido, limites));
    else if (!mediaKeys.length) lista.push({ field: '/mediaKeys', message: 'Una actividad sin plantilla necesita al menos un archivo.' });
    return lista;
  };

  const guardar = async (e) => {
    e.preventDefault();
    setErrorGeneral('');
    const lista = validar();
    setErrores(lista);
    if (lista.length) return;
    setGuardando(true);
    const datos = {
      templateId: plantilla?.id,
      title: title.trim(),
      contentJson: plantilla ? contenido : undefined,
      mediaKeys,
      instructions: instructions.trim(),
      settings,
    };
    try {
      if (actividad) await editarActividad(actividad.id, datos);
      else await crearActividad(datos);
      navigate(volver);
    } catch (err) {
      const n = normalizarError(err);
      setErrores(n.errores);
      setErrorGeneral(mensajeDeError(err));
    } finally {
      setGuardando(false);
    }
  };

  const previsualizar = () => {
    sessionStorage.setItem(claveB, JSON.stringify({ templateId, title, contenido, settings, instructions, mediaKeys }));
    navigate('/actividades/previa', {
      state: {
        borrador: { contenido, skin: plantilla?.skin, settings, instructions, title },
        volver: location.pathname + location.search,
      },
    });
  };

  const archivar = async () => {
    try {
      await archivarActividad(actividad.id);
      navigate(volver);
    } catch (err) {
      setErrorGeneral(mensajeDeError(err));
    }
  };

  const nombresMat = Object.fromEntries((actividad?.media || []).map((m) => [m.key, m.name]));

  return (
    <form onSubmit={guardar} noValidate className="crear-actividad">
      <div className="ca-lienzo">
        <h2>Vista en vivo</h2>
        {plantilla ? (
          <LienzoActividad contenido={contenido} skin={plantilla.skin} settings={settings} instrucciones={instructions} titulo={title} />
        ) : (
          <p className="ayuda">Esta actividad es solo material: se mostrará a los alumnos junto con las instrucciones.{instructions && ` Instrucciones: ${instructions}`}</p>
        )}
      </div>

      <div className="ca-panel">
        <div role="tablist" aria-label="Panel de la actividad" className="pestanas">
          {PESTANAS.map(([id, t]) => (
            <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls={`panel-${id}`} tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)}
              onKeyDown={(e) => {
                const i = PESTANAS.findIndex(([k]) => k === tab);
                if (e.key === 'ArrowRight') { setTab(PESTANAS[(i + 1) % 3][0]); e.preventDefault(); }
                if (e.key === 'ArrowLeft') { setTab(PESTANAS[(i + 2) % 3][0]); e.preventDefault(); }
              }}>
              {t}
            </button>
          ))}
        </div>

        <div role="tabpanel" id="panel-contenido" aria-labelledby="tab-contenido" hidden={tab !== 'contenido'}>
          <label className="campo">
            <span>Título de la actividad</span>
            <input type="text" value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} required />
          </label>
          {plantilla && <TemplateEditor schema={plantilla.schemaJson} value={contenido} onChange={setContenido} errores={errores} />}
          <h3>Material</h3>
          {mediaKeys.length > 0 && (
            <p>Seleccionado: {mediaKeys.map((k) => nombresMat[k] || k.split('/').pop()).join(', ')}</p>
          )}
          <SubirMaterial onSubido={(m) => { setMediaKeys((ks) => (ks.includes(m.key) ? ks : [...ks, m.key])); setRefresco((n) => n + 1); }} />
          <h4>O elige material ya subido</h4>
          <ElegirMaterialGaleria seleccion={mediaKeys} onCambiar={setMediaKeys} refresco={refresco} />
        </div>

        <div role="tabpanel" id="panel-diseno" aria-labelledby="tab-diseno" hidden={tab !== 'diseno'}>
          {plantilla ? (
            <fieldset className="campo">
              <legend>Tema visual (skin)</legend>
              {hermanas.map((p) => (
                <label key={p.id} className="radio-linea">
                  <input type="radio" name="skin" checked={p.id === templateId} onChange={() => setTemplateId(p.id)} />
                  {p.displayName}
                </label>
              ))}
            </fieldset>
          ) : (
            <p className="ayuda">Sin plantilla no hay tema visual que elegir.</p>
          )}
        </div>

        <div role="tabpanel" id="panel-ajustes" aria-labelledby="tab-ajustes" hidden={tab !== 'ajustes'}>
          <label className="campo">
            <span>Tamaño de letra para el alumno: {settings.letra} px</span>
            <input type="range" min={LETRA_MIN} max={LETRA_MAX} step={2} value={settings.letra} onChange={(e) => setSettings((s) => ({ ...s, letra: Number(e.target.value) }))} />
          </label>
          <label className="radio-linea">
            <input type="checkbox" checked={settings.espaciado} onChange={(e) => setSettings((s) => ({ ...s, espaciado: e.target.checked }))} />
            Más espacio entre líneas y palabras
          </label>
          <label className="campo">
            <span>Instrucciones para el alumno</span>
            <textarea rows={4} value={instructions} maxLength={1000} onChange={(e) => setInstructions(e.target.value)} />
          </label>
        </div>

        {(errores.length > 0 || errorGeneral) && (
          <div role="alert" className="error-caja">
            {errorGeneral && <p>{errorGeneral}</p>}
            <ul>{errores.map((er, i) => <li key={i}>{er.message}</li>)}</ul>
          </div>
        )}
        <div className="acciones barra-acciones">
          <button className="btn" type="submit" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar actividad'}</button>
          {plantilla && <button type="button" className="btn btn-sec" onClick={previsualizar}>Previsualizar</button>}
          {actividad && <button type="button" className="btn btn-peligro" onClick={archivar}>Archivar</button>}
          <button type="button" className="btn btn-sec" onClick={() => navigate(volver)}>Cancelar</button>
        </div>
      </div>
    </form>
  );
}

export default function CrearActividad() {
  const [params] = useSearchParams();
  const actividadId = params.get('actividad');
  const plantillaId = params.get('plantilla');
  const volver = rutaInterna(params.get('volver'), '/editor');
  const { datos, cargando, error, recargar } = useCarga(
    async () => {
      const [plantillas, actividad] = await Promise.all([obtenerPlantillas(), actividadId ? obtenerActividad(actividadId) : null]);
      return { plantillas, actividad };
    },
    [actividadId],
  );

  return (
    <div className="pagina">
      <header className="encabezado-pagina">
        <h1>{actividadId ? 'Editar actividad' : 'Nueva actividad'}</h1>
        <p>Escribe el contenido a la izquierda y revisa cómo lo verá el alumno a la derecha.</p>
      </header>
      {cargando ? <Cargando texto="Preparando el editor…" /> : error ? <ErrorEstado error={error} onReintentar={recargar} /> : (
        <Formulario key={`${actividadId}-${plantillaId}`} plantillas={datos.plantillas} actividad={datos.actividad} plantillaId={plantillaId} volver={volver} />
      )}
    </div>
  );
}
