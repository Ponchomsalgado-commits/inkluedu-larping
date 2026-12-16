import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { mensajeDeAuth } from '../components/shared/errorHandler';
import { MENSAJE_SOLO_LETRAS, soloLetras } from '../components/shared/nombreAlumno';

export const PASSWORD_MIN_LENGTH = 8;

export default function Register() {
  const { registrarse } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', lastName: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const errorNombre = soloLetras(form.name) ? '' : MENSAJE_SOLO_LETRAS;
  const errorApellido = soloLetras(form.lastName) ? '' : MENSAJE_SOLO_LETRAS;

  const enviar = async (e) => {
    e.preventDefault();
    setError('');
    if (errorNombre || errorApellido) {
      setError('Revisa tu nombre y apellidos: solo pueden llevar letras.');
      return;
    }
    if (form.password.length < PASSWORD_MIN_LENGTH) {
      setError(`La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`);
      return;
    }
    setEnviando(true);
    try {
      await registrarse({ name: form.name.trim(), lastName: form.lastName.trim(), email: form.email.trim(), password: form.password });
      navigate('/', { replace: true });
    } catch (err) {
      setError(mensajeDeAuth(err, 'registro'));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="pagina pagina-estrecha">
      <header className="encabezado-pagina">
        <h1>Crear cuenta de profesor</h1>
        <p>Tarda un minuto. Después podrás crear tu primer grupo.</p>
      </header>
      <form onSubmit={enviar} className="formulario" noValidate>
        <label className="campo">
          <span>Nombre(s)</span>
          <input
            type="text" autoComplete="given-name" required maxLength={120} value={form.name} onChange={set('name')}
            aria-invalid={errorNombre ? 'true' : undefined} aria-describedby={errorNombre ? 'reg-nom-error' : undefined}
          />
          {errorNombre && <small className="error-texto" id="reg-nom-error">{errorNombre}</small>}
        </label>
        <label className="campo">
          <span>Apellidos</span>
          <input
            type="text" autoComplete="family-name" maxLength={120} value={form.lastName} onChange={set('lastName')}
            aria-invalid={errorApellido ? 'true' : undefined}
            aria-describedby={errorApellido ? 'reg-ap-error reg-ap-ayuda' : 'reg-ap-ayuda'}
          />
          {errorApellido && <small className="error-texto" id="reg-ap-error">{errorApellido}</small>}
          <small className="ayuda" id="reg-ap-ayuda">Opcional, pero te lo recomendamos: así te identifican tus alumnos.</small>
        </label>
        <label className="campo">
          <span>Correo electrónico</span>
          <input type="email" autoComplete="email" required value={form.email} onChange={set('email')} />
        </label>
        <label className="campo">
          <span>Contraseña</span>
          <input type="password" autoComplete="new-password" required minLength={PASSWORD_MIN_LENGTH} value={form.password} onChange={set('password')} aria-describedby="reg-pass-ayuda" />
          <small className="ayuda" id="reg-pass-ayuda">Mínimo {PASSWORD_MIN_LENGTH} caracteres.</small>
        </label>
        <p role="alert" className="error-texto">{error}</p>
        <button className="btn" type="submit" disabled={enviando || !form.name || !form.email || !form.password || !!errorNombre || !!errorApellido}>
          {enviando ? 'Creando…' : 'Crear cuenta'}
        </button>
      </form>
      <p className="ayuda">¿Ya tienes cuenta? <Link to="/login">Iniciar sesión</Link></p>
    </div>
  );
}
