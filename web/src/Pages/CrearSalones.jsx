import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { crearSalon } from '../services/classroomService';
import CodigoSalon from '../components/CodigoSalon';
import { mensajeDeError } from '../components/shared/errorHandler';

export default function CrearSalones({ tipo = 'GRUPO' }) {
  const individual = tipo === 'INDIVIDUAL';
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [creado, setCreado] = useState(null);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e) => {
    e.preventDefault();
    setError('');
    setEnviando(true);
    try {
      setCreado(await crearSalon({ name: name.trim(), type: tipo }));
      qc.invalidateQueries({ queryKey: ['inicio', 'salones'] });
      qc.invalidateQueries({ queryKey: ['salones'] });
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="pagina pagina-estrecha">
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
    </div>
  );
}
