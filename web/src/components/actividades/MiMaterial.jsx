import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import SubirMaterial from '../SubirMaterial';
import { Cargando, ErrorEstado, Vacio } from '../Estados';
import { VistaMaterial } from './VistaPreviaActividad';
import VisorDesplazable from './VisorDesplazable';
import { claves, useMaterial } from './consultas';
import { ICONO_TIPO, formatearTamano, tipoDeMaterial } from '../shared/materialUtils';
import { borrarMaterial, renombrarMaterial } from '../../services/mediaService';
import { mensajeDeError } from '../shared/errorHandler';

const FILTROS = [['todos', 'Todos'], ['imagen', 'Imágenes'], ['video', 'Videos'], ['audio', 'Audios'], ['documento', 'PDF y texto'], ['word', 'Word'], ['enlace', 'Enlaces']];
const ETIQUETA_TIPO = { imagen: 'Imagen', video: 'Video', audio: 'Audio', documento: 'Documento', word: 'Word', enlace: 'Enlace' };
const POR_PAGINA = 8;

/** Contenido del panel «Mi material»: subir, filtrar y previsualizar archivos. */
export default function MiMaterial() {
  const qc = useQueryClient();
  const q = useMaterial();
  const [filtro, setFiltro] = useState('todos');
  const [pagina, setPagina] = useState(0);
  const [vista, setVista] = useState(null);
  const [porBorrar, setPorBorrar] = useState(null); // key del archivo a confirmar
  const [aviso, setAviso] = useState('');

  const [renombrando, setRenombrando] = useState(null); // { key, texto }

  const renombrar = useMutation({
    mutationFn: ({ key, texto }) => renombrarMaterial(key, texto.trim()),
    onSuccess: (nuevo, { key }) => {
      setRenombrando(null);
      setAviso(`Ahora se llama «${nuevo.name}» en todas tus actividades.`);
      qc.setQueryData(claves.material, (l) => (l || []).map((x) => (x.key === key ? { ...x, name: nuevo.name } : x)));
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: claves.material });
      qc.invalidateQueries({ queryKey: ['actividad'] });
    },
  });
  /** Nombre sin la extensión: el servidor la conserva sola. */
  const sinExtension = (n) => n.replace(/\.[^.]+$/, '');
  const empezarRenombrar = (m) => { setRenombrando({ key: m.key, texto: sinExtension(m.name) }); setPorBorrar(null); setAviso(''); renombrar.reset(); };

  const borrar = useMutation({
    mutationFn: (m) => borrarMaterial(m.key),
    onSuccess: (_r, m) => {
      setPorBorrar(null);
      setAviso(`Se eliminó «${m.name}» de tu material.`);
      qc.setQueryData(claves.material, (l) => (l || []).filter((x) => x.key !== m.key));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: claves.material }),
  });

  const filtrados = useMemo(() => (q.data || []).filter((m) => filtro === 'todos' || tipoDeMaterial(m) === filtro), [q.data, filtro]);
  const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const actual = Math.min(pagina, paginas - 1);
  const visibles = filtrados.slice(actual * POR_PAGINA, (actual + 1) * POR_PAGINA);

  if (vista) {
    return (
      <div className="ac-ancho">
        <h3 className="nombre-archivo">{vista.name}</h3>
        <VisorDesplazable onSalir={() => setVista(null)} enfocarSalir textoSalir="← Volver a mi material" etiqueta={`Vista previa de ${vista.name}`}>
          <VistaMaterial item={vista} />
        </VisorDesplazable>
      </div>
    );
  }

  return (
    <div className="ac-ancho ac-material">
      <SubirMaterial onSubido={() => qc.invalidateQueries({ queryKey: claves.material })} />
      <p role="status" className="ok">{aviso}</p>
      <div role="group" aria-label="Filtrar por tipo" className="filtros">
        {FILTROS.map(([v, t]) => (
          <button key={v} type="button" className="btn btn-sec btn-chico" aria-pressed={filtro === v} onClick={() => { setFiltro(v); setPagina(0); }}>{t}</button>
        ))}
      </div>
      {q.isPending ? <Cargando texto="Cargando material…" /> : q.isError ? <ErrorEstado error={q.error} onReintentar={() => q.refetch()} /> : !filtrados.length ? (
        <Vacio titulo={filtro === 'todos' ? 'Todavía no has subido material' : 'No hay archivos de este tipo'}>Arrastra un archivo a la zona de arriba para empezar.</Vacio>
      ) : (
        <>
          <ul className="ac-material-grid">
            {visibles.map((m) => (
              <li key={m.key} className="ac-material-item">
                <p className="nombre-archivo"><span aria-hidden="true">{ICONO_TIPO[tipoDeMaterial(m)]} </span><strong>{m.name}</strong></p>
                <p className="ac-meta">{ETIQUETA_TIPO[tipoDeMaterial(m)]}{tipoDeMaterial(m) === 'enlace' ? '' : ` · ${formatearTamano(m.sizeBytes)}`}</p>
                {renombrando?.key === m.key ? (
                  <form className="ac-confirmar" onSubmit={(e) => { e.preventDefault(); if (renombrando.texto.trim()) renombrar.mutate(renombrando); }}>
                    <label className="campo">
                      <span>Nuevo nombre</span>
                      <input type="text" value={renombrando.texto} maxLength={190} autoFocus required onChange={(e) => setRenombrando({ ...renombrando, texto: e.target.value })} />
                    </label>
                    <p className="ayuda">Cambia en todas las actividades que lo usan.</p>
                    <div className="acciones">
                      <button type="submit" className="btn btn-chico" disabled={renombrar.isPending || !renombrando.texto.trim()}>{renombrar.isPending ? 'Guardando…' : 'Guardar'}</button>
                      <button type="button" className="btn btn-sec btn-chico" onClick={() => setRenombrando(null)}>Cancelar</button>
                    </div>
                    {renombrar.isError && <p role="alert" className="error-texto">{mensajeDeError(renombrar.error)}</p>}
                  </form>
                ) : porBorrar === m.key ? (
                  <div className="ac-confirmar" role="group" aria-label={`Confirmar eliminar ${m.name}`}>
                    <p className="ayuda">¿Eliminar de tu material? Las actividades que ya lo usan lo conservan.</p>
                    <div className="acciones">
                      <button type="button" className="btn btn-peligro btn-chico" disabled={borrar.isPending} onClick={() => borrar.mutate(m)}>{borrar.isPending ? 'Eliminando…' : 'Eliminar'}</button>
                      <button type="button" className="btn btn-sec btn-chico" autoFocus onClick={() => { setPorBorrar(null); borrar.reset(); }}>Cancelar</button>
                    </div>
                    {borrar.isError && <p role="alert" className="error-texto">{mensajeDeError(borrar.error)}</p>}
                  </div>
                ) : (
                  <div className="acciones">
                    <button type="button" className="btn btn-sec btn-chico" onClick={() => setVista(m)} aria-label={`Vista previa de ${m.name}`}>Vista previa</button>
                    <button type="button" className="btn btn-sec btn-chico" onClick={() => empezarRenombrar(m)} aria-label={`Renombrar ${m.name}`}>Renombrar</button>
                    <button type="button" className="btn btn-sec btn-chico" onClick={() => { setPorBorrar(m.key); setRenombrando(null); setAviso(''); borrar.reset(); }} aria-label={`Eliminar ${m.name}`}>Eliminar</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {paginas > 1 && (
            <nav className="paginacion" aria-label="Paginación de material">
              <button type="button" className="btn btn-sec btn-chico" disabled={actual === 0} onClick={() => setPagina(actual - 1)}>Anterior</button>
              <span aria-live="polite">Página {actual + 1} de {paginas}</span>
              <button type="button" className="btn btn-sec btn-chico" disabled={actual >= paginas - 1} onClick={() => setPagina(actual + 1)}>Siguiente</button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
