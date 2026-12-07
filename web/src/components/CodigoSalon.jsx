import { useState } from 'react';
import { regenerarCodigo } from '../services/classroomService';
import { mensajeDeError } from './shared/errorHandler';
import Dialogo from './Dialogo';

/** Muestra el código con "Copiar" y "Regenerar" (con confirmación). */
export default function CodigoSalon({ salon, onCambio }) {
  const [codigo, setCodigo] = useState(salon.joinCode);
  const [mensaje, setMensaje] = useState('');
  const [confirmar, setConfirmar] = useState(false);
  const [error, setError] = useState('');

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(codigo);
      setMensaje('Código copiado.');
    } catch {
      setMensaje('No se pudo copiar automáticamente. Selecciónalo y cópialo a mano.');
    }
  };

  const regenerar = async () => {
    try {
      const r = await regenerarCodigo(salon.id);
      setCodigo(r.joinCode);
      setConfirmar(false);
      setError('');
      setMensaje('Código nuevo generado. El anterior ya no funciona.');
      onCambio?.(r.joinCode);
    } catch (e) {
      setError(mensajeDeError(e));
    }
  };

  if (!codigo) return null;
  return (
    <div className="codigo-salon">
      <span>Código: </span>
      <code aria-label={`Código del salón ${salon.name}`}>{codigo}</code>
      <button type="button" className="btn btn-sec btn-chico" onClick={copiar} aria-label={`Copiar código de ${salon.name}`}>Copiar</button>
      <button type="button" className="btn btn-sec btn-chico" onClick={() => setConfirmar(true)} aria-label={`Regenerar código de ${salon.name}`}>Regenerar</button>
      <p role="status" className="ayuda">{mensaje}</p>
      <Dialogo abierto={confirmar} titulo="¿Regenerar el código?" onCerrar={() => setConfirmar(false)}>
        <p>El código actual dejará de servir para unirse. Los alumnos que ya están dentro siguen en el salón.</p>
        <p role="alert" className="error-texto">{error}</p>
        <div className="acciones">
          <button type="button" className="btn" onClick={regenerar}>Regenerar</button>
          <button type="button" className="btn btn-sec" onClick={() => setConfirmar(false)}>Cancelar</button>
        </div>
      </Dialogo>
    </div>
  );
}
