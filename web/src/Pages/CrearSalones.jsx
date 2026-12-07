import { useState } from 'react';
import { Link } from 'react-router-dom';
import { crearSalon } from '../services/classroomService';
import { obtenerPlantillas } from '../services/activityService';
import { useCarga } from '../components/useCarga';
import { Cargando, ErrorEstado, Vacio } from '../components/Estados';
import CodigoSalon from '../components/CodigoSalon';
import { mensajeDeError } from '../components/shared/errorHandler';
import { iconosSkin } from '../components/shared/iconosSkin';

export default function CrearSalones({ tipo = 'GRUPO' }) {
  const individual = tipo === 'INDIVIDUAL';
  const [name, setName] = useState('');
  const [creado, setCreado] = useState(null);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const plantillas = useCarga(obtenerPlantillas, []);

  const enviar = async (e) => {
    e.preventDefault();
    setError('');
    setEnviando(true);
    try {
      setCreado(await crearSalon({ name: name.trim(), type: tipo }));
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="pagina">
      <header className="encabezado-pagina">
        <h1>{individual ? 'Crear tutoría' : 'Crear grupo'}</h1>
        <p>{individual ? 'Ponle un nombre y comparte el código con tu alumno.' : 'Ponle un nombre y comparte el código con tus alumnos.'}</p>
      </header>
      {creado ? (
        <section className="tarjeta" aria-live="polite">
          <h2 className="h3">¡Listo! «{creado.name}» fue creado</h2>
          <p>Comparte este código con {individual ? 'tu alumno' : 'tus alumnos'}:</p>
          <CodigoSalon salon={creado} />
          <div className="acciones">
            <Link className="btn" to={`/grupos/${creado.id}`}>Ir al salón</Link>
            <Link className="btn btn-sec" to={individual ? '/individual' : '/grupos'}>Ver todos</Link>
          </div>
        </section>
      ) : (
        <form onSubmit={enviar} className="formulario" noValidate>
          <label className="campo">
            <span>Nombre {individual ? 'de la tutoría' : 'del grupo'}</span>
            <input type="text" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <p role="alert" className="error-texto">{error}</p>
          <button className="btn" type="submit" disabled={enviando || !name.trim()}>{enviando ? 'Creando…' : 'Crear'}</button>
        </form>
      )}

      <section aria-labelledby="cs-pl">
        <h2 id="cs-pl">Plantillas de actividades disponibles</h2>
        {plantillas.cargando ? <Cargando texto="Cargando plantillas…" /> : plantillas.error ? <ErrorEstado error={plantillas.error} onReintentar={plantillas.recargar} /> : !plantillas.datos?.length ? (
          <Vacio titulo="No hay plantillas todavía">Podrás crear actividades solo con material.</Vacio>
        ) : (
          <ul className="tarjetas">
            {plantillas.datos.map((p) => (
              <li key={p.id} className="tarjeta">
                <h3 className="h3"><span aria-hidden="true">{iconosSkin(p.skin).objetivo} </span>{p.displayName}</h3>
                <p>{p.type.replaceAll('_', ' ')}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
