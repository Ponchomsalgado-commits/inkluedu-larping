import { useMemo, useState } from 'react';
import { actualizarMiembro, obtenerMiembros, quitarMiembro } from '../services/classroomService';
import { useCarga } from './useCarga';
import { Cargando, ErrorEstado, Vacio } from './Estados';
import Avatar from './Avatar';
import Dialogo from './Dialogo';
import { mensajeDeError } from './shared/errorHandler';
import { faltaApellido, nombreLista, nombreNatural, ordenarAlumnos, validarNombreAlumno, NOMBRE_MAX } from './shared/nombreAlumno';

/** Diálogo para corregir nombre(s) y apellidos de un alumno. */
export function EditarNombreAlumno({ salonId, alumno, onCerrar, onGuardado }) {
  const [name, setName] = useState(alumno?.name || '');
  const [lastName, setLastName] = useState(alumno?.lastName || '');
  const [errores, setErrores] = useState({});
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const guardar = async (e) => {
    e.preventDefault();
    const v = validarNombreAlumno({ name, lastName });
    setErrores(v.errores);
    setError('');
    if (!v.ok) return;
    setEnviando(true);
    try {
      const nuevo = await actualizarMiembro(salonId, alumno.studentId, v.valores);
      onGuardado?.(nuevo);
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={guardar} className="formulario" noValidate>
      <p className="ayuda">Así se verá en las listas y en el tablero de calificación.</p>
      <label className="campo">
        <span>Nombre(s)</span>
        <input type="text" autoComplete="off" maxLength={NOMBRE_MAX} value={name} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(errores.name)} aria-describedby="ea-name-err" />
        <span id="ea-name-err" className="error-texto" role="alert">{errores.name}</span>
      </label>
      <label className="campo">
        <span>Apellidos</span>
        <input type="text" autoComplete="off" maxLength={NOMBRE_MAX} value={lastName} onChange={(e) => setLastName(e.target.value)} aria-invalid={Boolean(errores.lastName)} aria-describedby="ea-last-err" />
        <span id="ea-last-err" className="error-texto" role="alert">{errores.lastName}</span>
      </label>
      <p role="alert" className="error-texto">{error}</p>
      <div className="acciones">
        <button type="submit" className="btn" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar'}</button>
        <button type="button" className="btn btn-sec" onClick={onCerrar}>Cancelar</button>
      </div>
    </form>
  );
}

/** Correo de acceso del alumno (solo lo recibe el profesor del salón): enlace mailto y botón para copiarlo. */
function CorreoAlumno({ email, nombre }) {
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  };
  return (
    <span className="correo-alumno">
      <a href={`mailto:${email}`}>{email}</a>
      <button type="button" className="btn btn-sec btn-chico" onClick={copiar} aria-label={`Copiar correo de ${nombre}`}>{copiado ? 'Copiado' : 'Copiar'}</button>
    </span>
  );
}

/**
 * Alumnos de un salón como «Apellidos, Nombre» (orden por apellido), con foto y corrección de nombre.
 * Alumnos antiguos sin apellido: solo el nombre, con la pista «Falta apellido» y la acción de completarlo.
 */
export default function ListaAlumnos({ salonId, individual = false, puedeQuitar = false }) {
  const { datos, cargando, error, recargar } = useCarga(() => obtenerMiembros(salonId), [salonId]);
  const [editando, setEditando] = useState(null);
  const [err, setErr] = useState('');
  const alumnos = useMemo(() => ordenarAlumnos(datos || []), [datos]);

  const quitar = async (m) => {
    try {
      await quitarMiembro(salonId, m.studentId);
      setErr('');
      recargar();
    } catch (e) {
      setErr(mensajeDeError(e));
    }
  };

  if (cargando && !datos) return <Cargando texto="Cargando alumnos…" />;
  if (error && !datos) return <ErrorEstado error={error} onReintentar={recargar} />;
  if (!alumnos.length) return <Vacio titulo={individual ? 'Esperando al alumno' : 'Aún no se ha unido nadie'}>Comparte el código del salón para que se unan.</Vacio>;
  return (
    <>
      <ul className="miembros">
        {alumnos.map((m) => (
          <li key={m.studentId}>
            <span className="alumno-nombre">
              <Avatar id={m.avatarId} nombre={m.name} />
              <span>
                {nombreLista(m)}
                {faltaApellido(m) && <small className="pista-falta"> Falta apellido</small>}
              </span>
            </span>
            {m.email && <CorreoAlumno email={m.email} nombre={nombreNatural(m)} />}
            {m.joinedAt && <span className="ayuda">Desde {new Date(m.joinedAt).toLocaleDateString('es-MX')}</span>}
            <span className="miembro-acciones">
              <button type="button" className="btn btn-sec btn-chico" onClick={() => setEditando(m)} aria-label={`${faltaApellido(m) ? 'Completar nombre de' : 'Corregir nombre de'} ${nombreNatural(m)}`}>
                {faltaApellido(m) ? 'Completar nombre' : 'Corregir nombre'}
              </button>
              {puedeQuitar && (
                <button type="button" className="btn btn-peligro btn-chico" onClick={() => quitar(m)} aria-label={`Quitar a ${nombreNatural(m)}`}>Quitar</button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p role="alert" className="error-texto">{err}</p>
      <Dialogo abierto={Boolean(editando)} titulo="Corregir nombre" onCerrar={() => setEditando(null)}>
        {editando && (
          <EditarNombreAlumno
            key={editando.studentId}
            salonId={salonId}
            alumno={editando}
            onCerrar={() => setEditando(null)}
            onGuardado={() => { setEditando(null); recargar(); }}
          />
        )}
      </Dialogo>
    </>
  );
}
