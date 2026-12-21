import { useState } from 'react';
import { Link } from 'react-router-dom';
import { obtenerMisSalones } from '../services/classroomService';
import { useCarga } from './useCarga';
import { Cargando, ErrorEstado, Vacio } from './Estados';
import CodigoSalon from './CodigoSalon';
import ListaAlumnos from './ListaAlumnos';
import { colorSalon } from './shared/colorSalon';

export default function ListaSalones({ tipo, titulo, rutaCrear, textoCrear, vacioTexto }) {
  const { datos, cargando, error, recargar } = useCarga(obtenerMisSalones, []);
  const [abiertos, setAbiertos] = useState({});
  const individual = tipo === 'INDIVIDUAL';
  const lista = (datos || []).filter((s) => s.type === tipo);

  return (
    <div className="pagina pagina-ancha">
      <header className="encabezado-pagina">
        <div className="titulo-fila">
          <h1>{titulo}</h1>
          {lista.length > 0 && <Link className="btn" to={rutaCrear}>{textoCrear}</Link>}
        </div>
        <p>{individual ? 'Un salón por alumno, con su propio código.' : 'Cada grupo tiene un código para que tus alumnos se unan.'}</p>
      </header>
      {/* Tutorías individuales es una sub-sección de Grupos, no un destino aparte. */}
      <nav aria-label="Tipo de salón" className="subseccion">
        <Link to="/grupos" aria-current={individual ? undefined : 'page'}>Grupos</Link>
        <Link to="/individual" aria-current={individual ? 'page' : undefined}>Tutorías individuales</Link>
      </nav>
      {cargando ? <Cargando texto="Cargando…" /> : error ? <ErrorEstado error={error} onReintentar={recargar} /> : !lista.length ? (
        <Vacio titulo={vacioTexto}>
          <Link className="btn" to={rutaCrear}>{textoCrear}</Link>
        </Vacio>
      ) : (
        <ul className="tarjetas">
          {lista.map((s) => (
            <li key={s.id} className="tarjeta tarjeta-salon" style={{ borderTopColor: colorSalon(s.id) }}>
              <h2 className="h3">{s.name}</h2>
              <p>{s.memberCount} {s.memberCount === 1 ? 'alumno' : 'alumnos'}</p>
              <CodigoSalon salon={s} />
              <div className="acciones">
                <Link className="btn" to={`/grupos/${s.id}`}>Abrir</Link>
                <button type="button" className="btn btn-sec" aria-expanded={Boolean(abiertos[s.id])} aria-controls={`miembros-${s.id}`}
                  onClick={() => setAbiertos((a) => ({ ...a, [s.id]: !a[s.id] }))}>
                  {abiertos[s.id] ? 'Ocultar alumnos' : 'Ver alumnos'}
                </button>
              </div>
              <div id={`miembros-${s.id}`} hidden={!abiertos[s.id]}>
                {abiertos[s.id] && <ListaAlumnos salonId={s.id} individual={individual} puedeQuitar />}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
