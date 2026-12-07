import { useState } from 'react';
import { Link } from 'react-router-dom';
import { obtenerMisActividades } from '../services/activityService';
import { listarMaterial } from '../services/mediaService';
import { useCarga } from '../components/useCarga';
import { Cargando, ErrorEstado, Vacio } from '../components/Estados';
import SubirMaterial from '../components/SubirMaterial';
import Dialogo from '../components/Dialogo';
import { formatearTamano, tipoDeMaterial } from '../components/shared/materialUtils';

const FILTROS = [['todos', 'Todos'], ['imagen', 'Imágenes'], ['video', 'Videos'], ['audio', 'Audios'], ['documento', 'Documentos']];
const POR_PAGINA = 8;

function Vista({ item }) {
  const t = tipoDeMaterial(item);
  if (t === 'imagen') return <img src={item.url} alt={`Vista previa de ${item.name}`} className="vista-media" />;
  if (t === 'video') return <video src={item.url} controls className="vista-media"><track kind="captions" /></video>;
  if (t === 'audio') return <audio src={item.url} controls />;
  return <p>Este archivo es un documento. <a href={item.url} target="_blank" rel="noreferrer">Abrir en una pestaña nueva</a></p>;
}

export default function Galeria() {
  const acts = useCarga(obtenerMisActividades, []);
  const [refresco, setRefresco] = useState(0);
  const media = useCarga(listarMaterial, [refresco]);
  const [filtro, setFiltro] = useState('todos');
  const [pagina, setPagina] = useState(0);
  const [vista, setVista] = useState(null);

  const filtrados = (media.datos || []).filter((m) => filtro === 'todos' || tipoDeMaterial(m) === filtro);
  const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const actual = Math.min(pagina, paginas - 1);
  const visibles = filtrados.slice(actual * POR_PAGINA, (actual + 1) * POR_PAGINA);

  return (
    <div className="pagina">
      <header className="encabezado-pagina">
        <h1>Galería</h1>
        <p>Tus actividades y tu material, en un solo lugar.</p>
      </header>

      <section aria-labelledby="g-acts">
        <h2 id="g-acts">Actividades recientes</h2>
        {acts.cargando ? <Cargando texto="Cargando actividades…" /> : acts.error ? <ErrorEstado error={acts.error} onReintentar={acts.recargar} /> : !acts.datos?.length ? (
          <Vacio titulo="Aún no tienes actividades">
            <Link className="btn" to="/editor">Crear mi primera actividad</Link>
          </Vacio>
        ) : (
          <ul className="tarjetas">
            {acts.datos.slice(0, 6).map((a) => (
              <li key={a.id} className="tarjeta">
                <h3>{a.title}</h3>
                <p>{a.template?.displayName || 'Solo material'} · {a.mediaCount} archivo(s)</p>
                <Link className="btn btn-sec" to={`/actividades/editar?actividad=${a.id}&volver=/galeria`}>Editar</Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="g-mat">
        <h2 id="g-mat">Mi material</h2>
        <SubirMaterial onSubido={() => setRefresco((n) => n + 1)} />
        <div role="group" aria-label="Filtrar por tipo" className="filtros">
          {FILTROS.map(([v, t]) => (
            <button key={v} type="button" className="btn btn-sec btn-chico" aria-pressed={filtro === v} onClick={() => { setFiltro(v); setPagina(0); }}>{t}</button>
          ))}
        </div>
        {media.cargando ? <Cargando texto="Cargando material…" /> : media.error ? <ErrorEstado error={media.error} onReintentar={media.recargar} /> : !filtrados.length ? (
          <Vacio titulo={filtro === 'todos' ? 'Todavía no has subido material' : 'No hay archivos de este tipo'}>
            Arrastra un archivo a la zona de arriba para empezar.
          </Vacio>
        ) : (
          <>
            <ul className="tarjetas">
              {visibles.map((m) => (
                <li key={m.key} className="tarjeta">
                  <h3 className="nombre-archivo">{m.name}</h3>
                  <p>{tipoDeMaterial(m)} · {formatearTamano(m.sizeBytes)}</p>
                  <button type="button" className="btn btn-sec" onClick={() => setVista(m)}>Vista previa</button>
                </li>
              ))}
            </ul>
            {paginas > 1 && (
              <nav className="paginacion" aria-label="Paginación de material">
                <button type="button" className="btn btn-sec" disabled={actual === 0} onClick={() => setPagina(actual - 1)}>Anterior</button>
                <span aria-live="polite">Página {actual + 1} de {paginas}</span>
                <button type="button" className="btn btn-sec" disabled={actual >= paginas - 1} onClick={() => setPagina(actual + 1)}>Siguiente</button>
              </nav>
            )}
          </>
        )}
      </section>

      <Dialogo abierto={Boolean(vista)} titulo={vista?.name || ''} onCerrar={() => setVista(null)}>
        {vista && <Vista item={vista} />}
        <button type="button" className="btn" onClick={() => setVista(null)}>Cerrar</button>
      </Dialogo>
    </div>
  );
}
