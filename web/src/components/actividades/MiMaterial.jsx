import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import SubirMaterial from '../SubirMaterial';
import { Cargando, ErrorEstado, Vacio } from '../Estados';
import { VistaMaterial } from './VistaPreviaActividad';
import { claves, useMaterial } from './consultas';
import { ICONO_TIPO, formatearTamano, tipoDeMaterial } from '../shared/materialUtils';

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

  const filtrados = useMemo(() => (q.data || []).filter((m) => filtro === 'todos' || tipoDeMaterial(m) === filtro), [q.data, filtro]);
  const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const actual = Math.min(pagina, paginas - 1);
  const visibles = filtrados.slice(actual * POR_PAGINA, (actual + 1) * POR_PAGINA);

  if (vista) {
    return (
      <div className="ac-ancho">
        <h3 className="nombre-archivo">{vista.name}</h3>
        <VistaMaterial item={vista} />
        <div className="acciones"><button type="button" className="btn btn-sec" autoFocus onClick={() => setVista(null)}>← Volver a mi material</button></div>
      </div>
    );
  }

  return (
    <div className="ac-ancho ac-material">
      <SubirMaterial onSubido={() => qc.invalidateQueries({ queryKey: claves.material })} />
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
                <button type="button" className="btn btn-sec btn-chico" onClick={() => setVista(m)} aria-label={`Vista previa de ${m.name}`}>Vista previa</button>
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
