import { useState } from 'react';
import { Link } from 'react-router-dom';
import { archivarActividad, obtenerMisActividades, obtenerPlantillas } from '../services/activityService';
import { useCarga } from '../components/useCarga';
import { Cargando, ErrorEstado, Vacio } from '../components/Estados';
import Dialogo from '../components/Dialogo';
import { iconosSkin } from '../components/shared/iconosSkin';
import { mensajeDeError } from '../components/shared/errorHandler';

export default function Editor() {
  const plantillas = useCarga(obtenerPlantillas, []);
  const acts = useCarga(obtenerMisActividades, []);
  const [porArchivar, setPorArchivar] = useState(null);
  const [errorArchivar, setErrorArchivar] = useState('');

  const archivar = async () => {
    try {
      await archivarActividad(porArchivar.id);
      setPorArchivar(null);
      setErrorArchivar('');
      acts.recargar();
    } catch (e) {
      setErrorArchivar(mensajeDeError(e));
    }
  };

  return (
    <div className="pagina">
      <header className="encabezado-pagina">
        <h1>Editor</h1>
        <p>Elige una plantilla para crear una actividad o sigue con una que ya empezaste.</p>
      </header>
      <section aria-labelledby="e-pl">
        <h2 id="e-pl">Empieza desde una plantilla</h2>
        {plantillas.cargando ? <Cargando texto="Cargando plantillas…" /> : plantillas.error ? <ErrorEstado error={plantillas.error} onReintentar={plantillas.recargar} /> : !plantillas.datos?.length ? (
          <Vacio titulo="No hay plantillas disponibles">Puedes crear una actividad solo con material.</Vacio>
        ) : (
          <ul className="tarjetas">
            {plantillas.datos.map((p) => (
              <li key={p.id} className="tarjeta">
                <h3><span aria-hidden="true">{iconosSkin(p.skin).objetivo} </span>{p.displayName}</h3>
                <p>{p.type.replaceAll('_', ' ')}</p>
                <Link className="btn" to={`/actividades/nueva?plantilla=${p.id}&volver=/editor`}>Usar plantilla</Link>
              </li>
            ))}
            <li className="tarjeta">
              <h3>Solo material</h3>
              <p>Comparte archivos sin minijuego.</p>
              <Link className="btn btn-sec" to="/actividades/nueva?volver=/editor">Crear</Link>
            </li>
          </ul>
        )}
      </section>

      <section aria-labelledby="e-ed">
        <h2 id="e-ed">Seguir editando</h2>
        {acts.cargando ? <Cargando texto="Cargando tus actividades…" /> : acts.error ? <ErrorEstado error={acts.error} onReintentar={acts.recargar} /> : !acts.datos?.length ? (
          <Vacio titulo="Todavía no hay actividades en edición">Elige una plantilla para crear la primera.</Vacio>
        ) : (
          <ul className="tarjetas">
            {acts.datos.map((a) => (
              <li key={a.id} className="tarjeta">
                <h3>{a.title}</h3>
                <p>{a.template?.displayName || 'Solo material'} · {a.mediaCount} archivo(s)</p>
                <div className="acciones">
                  <Link className="btn" to={`/actividades/editar?actividad=${a.id}&volver=/editor`}>Editar</Link>
                  <Link className="btn btn-sec" to={`/actividades/previa?actividad=${a.id}&volver=/editor`}>Previsualizar</Link>
                  <button type="button" className="btn btn-peligro" onClick={() => setPorArchivar(a)} aria-label={`Archivar ${a.title}`}>Archivar</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Dialogo abierto={Boolean(porArchivar)} titulo="¿Archivar actividad?" onCerrar={() => setPorArchivar(null)}>
        <p>«{porArchivar?.title}» dejará de aparecer en tu lista. Las asignaciones ya publicadas no cambian.</p>
        <p role="alert" className="error-texto">{errorArchivar}</p>
        <div className="acciones">
          <button type="button" className="btn btn-peligro" onClick={archivar}>Archivar</button>
          <button type="button" className="btn btn-sec" onClick={() => setPorArchivar(null)}>Cancelar</button>
        </div>
      </Dialogo>
    </div>
  );
}
