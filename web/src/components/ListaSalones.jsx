import { useState } from 'react';
import { Link } from 'react-router-dom';
import { obtenerMiembros, obtenerMisSalones, quitarMiembro } from '../services/classroomService';
import { useCarga } from './useCarga';
import { Cargando, ErrorEstado, Vacio } from './Estados';
import CodigoSalon from './CodigoSalon';
import Avatar from './Avatar';
import { colorSalon } from './shared/colorSalon';
import { mensajeDeError } from './shared/errorHandler';

function Miembros({ salon, individual }) {
  const { datos, cargando, error, recargar } = useCarga(() => obtenerMiembros(salon.id), [salon.id]);
  const [err, setErr] = useState('');
  const quitar = async (m) => {
    try {
      await quitarMiembro(salon.id, m.studentId);
      setErr('');
      recargar();
    } catch (e) {
      setErr(mensajeDeError(e));
    }
  };
  if (cargando) return <Cargando texto="Cargando alumnos…" />;
  if (error) return <ErrorEstado error={error} onReintentar={recargar} />;
  if (!datos.length) return <Vacio titulo={individual ? 'Esperando al alumno' : 'Aún no hay alumnos'}>Comparte el código para que se unan.</Vacio>;
  return (
    <>
      <ul className="miembros">
        {datos.map((m) => (
          <li key={m.studentId}>
            <span className="alumno-nombre"><Avatar id={m.avatarId} nombre={m.name} />{m.name}</span>
            {individual && <span className="ayuda"> · se unió el {new Date(m.joinedAt).toLocaleDateString('es-MX')}</span>}
            <button type="button" className="btn btn-peligro btn-chico" onClick={() => quitar(m)} aria-label={`Quitar a ${m.name}`}>Quitar</button>
          </li>
        ))}
      </ul>
      <p role="alert" className="error-texto">{err}</p>
    </>
  );
}

export default function ListaSalones({ tipo, titulo, rutaCrear, textoCrear, vacioTexto }) {
  const { datos, cargando, error, recargar } = useCarga(obtenerMisSalones, []);
  const [abiertos, setAbiertos] = useState({});
  const individual = tipo === 'INDIVIDUAL';
  const lista = (datos || []).filter((s) => s.type === tipo);

  return (
    <div className="pagina">
      <header className="encabezado-pagina">
        <div className="titulo-fila">
          <h1>{titulo}</h1>
          {lista.length > 0 && <Link className="btn" to={rutaCrear}>{textoCrear}</Link>}
        </div>
        <p>{individual ? 'Un salón por alumno, con su propio código.' : 'Cada grupo tiene un código para que tus alumnos se unan.'}</p>
      </header>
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
                {abiertos[s.id] && <Miembros salon={s} individual={individual} />}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
