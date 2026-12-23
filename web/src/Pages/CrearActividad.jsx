import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { crearActividad, editarActividad, obtenerActividad } from '../services/activityService';
import { Cargando, ErrorEstado } from '../components/Estados';
import LienzoActividad from '../components/LienzoActividad';
import TemplateEditor from '../components/TemplateEditor';
import SubirMaterial from '../components/SubirMaterial';
import ElegirMaterialGaleria from '../components/ElegirMaterialGaleria';
import VistaPreviaActividad from '../components/actividades/VistaPreviaActividad';
import { claves, usePlantillas } from '../components/actividades/consultas';
import { iconosSkin } from '../components/shared/iconosSkin';
import { LETRA_MAX, LETRA_MIN, normalizarAjustes } from '../components/shared/ajustesLectura';
import { contenidoVacio } from '../components/shared/preguntaVacia';
import { limitesDeSchema, validarPreguntas } from '../components/shared/validarPreguntas';
import { mensajeDeError, normalizarError } from '../components/shared/errorHandler';
import { rutaInterna } from '../components/shared/rutaInterna';
import '../styles/actividades.css';

const PASOS = [['plantilla', 'Plantilla'], ['contenido', 'Contenido'], ['material', 'Material'], ['ajustes', 'Ajustes']];
const vacioPara = (p) => {
  const l = limitesDeSchema(p?.schemaJson);
  return p ? contenidoVacio(l.minPreguntas, l.minOpciones) : null;
};

function Formulario({ plantillas, actividad, plantillaId, volver }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const inicial = useMemo(() => {
    const tid = actividad ? actividad.templateId || null : plantillaId || null;
    const plantilla = plantillas.find((p) => p.id === tid);
    return {
      // undefined = aún sin elegir (actividad nueva); null = «Solo material».
      templateId: plantilla ? tid : actividad ? null : undefined,
      title: actividad?.title || '',
      contenido: actividad?.contentJson || vacioPara(plantilla),
      settings: normalizarAjustes(actividad?.settings),
      instructions: actividad?.instructions || '',
      mediaKeys: actividad?.mediaKeys || [],
    };
  // Solo al montar: el formulario se vuelve a crear (key) si cambia la actividad.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [paso, setPaso] = useState(actividad || plantillaId ? 'contenido' : 'plantilla');
  const [templateId, setTemplateId] = useState(inicial.templateId);
  const [title, setTitle] = useState(inicial.title);
  const [contenido, setContenido] = useState(inicial.contenido);
  const [settings, setSettings] = useState(inicial.settings);
  const [instructions, setInstructions] = useState(inicial.instructions);
  const [mediaKeys, setMediaKeys] = useState(inicial.mediaKeys);
  const [errores, setErrores] = useState([]);
  const [errorGeneral, setErrorGeneral] = useState('');
  const [previa, setPrevia] = useState(false);
  const [refresco, setRefresco] = useState(0);
  const tituloRef = useRef(null);
  const tipoOriginal = useRef(plantillas.find((p) => p.id === inicial.templateId)?.type || null);

  const plantilla = plantillas.find((p) => p.id === templateId) || null;
  const limites = limitesDeSchema(plantilla?.schemaJson);
  const indice = PASOS.findIndex(([k]) => k === paso);

  // Al editar una actividad con plantilla solo se puede cambiar de tema dentro del mismo tipo.
  const elegible = (p) => !actividad || !tipoOriginal.current || p.type === tipoOriginal.current;

  const elegirPlantilla = (p) => {
    const nueva = p?.id || null;
    if (nueva === templateId) return;
    const mismoTipo = p && plantilla && p.type === plantilla.type;
    setTemplateId(nueva);
    if (!mismoTipo) setContenido(vacioPara(p));
  };

  const validar = () => {
    const lista = [];
    if (!title.trim()) lista.push({ field: '/title', message: 'Escribe un título para la actividad.', paso: 'contenido' });
    if (plantilla) lista.push(...validarPreguntas(contenido, limites).map((e) => ({ ...e, paso: 'contenido' })));
    else if (!mediaKeys.length) lista.push({ field: '/mediaKeys', message: 'Una actividad sin plantilla necesita al menos un archivo.', paso: 'material' });
    return lista;
  };

  const guardado = useMutation({
    mutationFn: (datos) => (actividad ? editarActividad(actividad.id, datos) : crearActividad(datos)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['actividades'] });
      if (actividad) qc.invalidateQueries({ queryKey: claves.actividad(actividad.id) });
      navigate(volver, { state: { aviso: actividad ? 'Cambios guardados. Lo ya publicado no cambió.' : 'Actividad creada. Ya puedes asignarla.' } });
    },
    onError: (err) => {
      setErrores(normalizarError(err).errores);
      setErrorGeneral(mensajeDeError(err));
    },
  });

  const guardar = (e) => {
    e.preventDefault();
    setErrorGeneral('');
    const lista = validar();
    setErrores(lista);
    if (lista.length) {
      setPaso(lista[0].paso);
      return;
    }
    guardado.mutate({
      templateId: plantilla?.id,
      title: title.trim(),
      contentJson: plantilla ? contenido : undefined,
      mediaKeys,
      instructions: instructions.trim(),
      settings,
    });
  };

  const nombresMat = Object.fromEntries((actividad?.media || []).map((m) => [m.key, m.name]));
  const vistaBorrador = { titulo: title, contenido: plantilla ? contenido : null, skin: plantilla?.skin, settings, instrucciones: instructions, media: [] };
  const aviso = errorGeneral || errores.length > 0;

  return (
    <form onSubmit={guardar} noValidate className="ac-editor">
      <nav aria-label="Pasos para crear la actividad" className="ac-pasos">
        <ol>
          {PASOS.map(([k, t], i) => (
            <li key={k}>
              <button type="button" className="ac-paso-btn" aria-current={paso === k ? 'step' : undefined} onClick={() => setPaso(k)}>
                <span className="ac-num" aria-hidden="true">{i + 1}</span> {t}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div className="ac-editor-grid">
        <div className="ac-editor-panel">
          {actividad && (
            <p className="ac-nota" role="note">Editar no cambia lo que ya publicaste: tus alumnos siguen viendo la copia que se guardó al asignar. Para que vean los cambios, vuelve a asignarla.</p>
          )}

          <section hidden={paso !== 'plantilla'} aria-labelledby="p-plantilla">
            <h2 id="p-plantilla">1. Elige una plantilla</h2>
            <p className="ayuda">La plantilla define el minijuego. Puedes hacer una actividad solo con material, sin minijuego.</p>
            <fieldset className="ac-plantillas">
              <legend className="solo-lectores">Plantilla</legend>
              {plantillas.map((p) => (
                <label key={p.id} className={`ac-plantilla${templateId === p.id ? ' marcada' : ''}${elegible(p) ? '' : ' desactivada'}`}>
                  <input type="radio" name="plantilla" checked={templateId === p.id} disabled={!elegible(p)} onChange={() => elegirPlantilla(p)} />
                  <span className="ac-plantilla-icono" aria-hidden="true">{iconosSkin(p.skin).objetivo}</span>
                  <span><strong>{p.displayName}</strong><span className="ac-meta">{p.type.replaceAll('_', ' ')}</span></span>
                </label>
              ))}
              {!actividad && (
                <label className={`ac-plantilla${templateId === null ? ' marcada' : ''}`}>
                  <input type="radio" name="plantilla" checked={templateId === null} onChange={() => elegirPlantilla(null)} />
                  <span className="ac-plantilla-icono" aria-hidden="true">📎</span>
                  <span><strong>Solo material</strong><span className="ac-meta">Comparte archivos sin minijuego</span></span>
                </label>
              )}
            </fieldset>
          </section>

          <section hidden={paso !== 'contenido'} aria-labelledby="p-contenido">
            <h2 id="p-contenido">2. Escribe el contenido</h2>
            <label className="campo">
              <span>Título de la actividad</span>
              <input ref={tituloRef} type="text" value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} required aria-invalid={errores.some((er) => er.field === '/title') || undefined} />
            </label>
            {plantilla ? (
              <TemplateEditor schema={plantilla.schemaJson} value={contenido} onChange={setContenido} errores={errores} />
            ) : (
              <p className="ayuda">Sin plantilla no hay preguntas: en el siguiente paso eliges el material que verán tus alumnos.</p>
            )}
          </section>

          <section hidden={paso !== 'material'} aria-labelledby="p-material">
            <h2 id="p-material">3. Agrega material (opcional)</h2>
            {mediaKeys.length > 0 && <p>Seleccionado: {mediaKeys.map((k) => nombresMat[k] || k.split('/').pop()).join(', ')}</p>}
            <SubirMaterial onSubido={(m) => { setMediaKeys((ks) => (ks.includes(m.key) ? ks : [...ks, m.key])); setRefresco((n) => n + 1); }} />
            <h3 className="h3">O elige material que ya subiste</h3>
            <ElegirMaterialGaleria seleccion={mediaKeys} onCambiar={setMediaKeys} refresco={refresco} />
          </section>

          <section hidden={paso !== 'ajustes'} aria-labelledby="p-ajustes">
            <h2 id="p-ajustes">4. Ajustes de lectura</h2>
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
              <textarea rows={4} value={instructions} maxLength={1000} style={{ resize: 'vertical' }} onChange={(e) => setInstructions(e.target.value)} />
            </label>
          </section>

          {aviso && (
            <div role="alert" className="error-caja">
              {errorGeneral && <p>{errorGeneral}</p>}
              <ul>{errores.map((er, i) => <li key={i}>{er.message}</li>)}</ul>
            </div>
          )}
        </div>

        <aside className="ac-editor-vivo" aria-label="Vista en vivo">
          <h2>Vista en vivo</h2>
          {plantilla ? (
            <LienzoActividad contenido={contenido} skin={plantilla.skin} settings={settings} instrucciones={instructions} titulo={title} />
          ) : (
            <p className="ayuda">Esta actividad es solo material: se mostrará a los alumnos junto con las instrucciones.{instructions && ` Instrucciones: ${instructions}`}</p>
          )}
        </aside>
      </div>

      {/* Barra fija abajo: siempre visible, haya o no contenido. */}
      <div className="ac-barra-fija">
        <div className="acciones ac-barra-editor">
          <button className="btn" type="submit" disabled={guardado.isPending}>{guardado.isPending ? 'Guardando…' : 'Guardar actividad'}</button>
          <button type="button" className="btn btn-sec" disabled={indice === 0} onClick={() => setPaso(PASOS[indice - 1][0])}>Atrás</button>
          <button type="button" className="btn btn-sec" disabled={indice === PASOS.length - 1} onClick={() => setPaso(PASOS[indice + 1][0])}>Siguiente</button>
          <button type="button" className="btn btn-sec" onClick={() => setPrevia(true)}>Vista previa</button>
          <button type="button" className="btn btn-sec" onClick={() => navigate(volver)}>Cancelar</button>
        </div>
      </div>

      <VistaPreviaActividad abierto={previa} vista={vistaBorrador} titulo={title || 'Vista previa'} onCerrar={() => setPrevia(false)} />
    </form>
  );
}

export default function CrearActividad() {
  const [params] = useSearchParams();
  const actividadId = params.get('actividad');
  const plantillaId = params.get('plantilla');
  const volver = rutaInterna(params.get('volver'), '/actividades');
  const plantillas = usePlantillas();
  // Sin caché: el formulario parte de lo que hay en el servidor, no de una copia vieja.
  const actividad = useQuery({
    queryKey: claves.actividad(actividadId),
    queryFn: () => obtenerActividad(actividadId),
    enabled: Boolean(actividadId),
    staleTime: 0,
    gcTime: 0,
  });

  const cargando = plantillas.isPending || (actividadId && actividad.isPending);
  const error = plantillas.error || actividad.error;

  return (
    <div className="pagina ac-pagina">
      <header className="ac-encabezado">
        <div>
          <p className="ac-migas"><Link to={volver}>← Actividades</Link></p>
          <h1>{actividadId ? 'Editar actividad' : 'Nueva actividad'}</h1>
          <p className="ac-sub">Avanza por los pasos y revisa a la derecha cómo la verá el alumno.</p>
        </div>
      </header>
      {cargando ? <Cargando texto="Preparando el editor…" /> : error ? (
        <ErrorEstado error={error} onReintentar={() => { plantillas.refetch(); actividad.refetch(); }} />
      ) : (
        <Formulario key={`${actividadId}-${plantillaId}`} plantillas={plantillas.data} actividad={actividadId ? actividad.data : null} plantillaId={plantillaId} volver={volver} />
      )}
    </div>
  );
}
