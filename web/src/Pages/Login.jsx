import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { mensajeDeAuth } from '../components/shared/errorHandler';
import { rutaInterna } from '../components/shared/rutaInterna';

export default function Login() {
  const { iniciarSesion } = useAuth();
  const navigate = useNavigate();
  const loc = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e) => {
    e.preventDefault();
    setError('');
    setEnviando(true);
    try {
      await iniciarSesion(email.trim(), password);
      navigate(rutaInterna(loc.state?.desde, '/galeria'), { replace: true });
    } catch (err) {
      setError(mensajeDeAuth(err, 'login'));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="pagina pagina-estrecha">
      <header className="encabezado-pagina">
        <h1>Iniciar sesión</h1>
        <p>Entra para ver tus grupos y actividades.</p>
      </header>
      <form onSubmit={enviar} className="formulario" noValidate>
        <label className="campo">
          <span>Correo electrónico</span>
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="campo">
          <span>Contraseña</span>
          <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <p role="alert" id="login-error" className="error-texto">{error}</p>
        <button className="btn" type="submit" aria-describedby="login-error" disabled={enviando || !email || !password}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
      <p className="ayuda">¿No tienes cuenta? <Link to="/register">Crear cuenta</Link></p>
    </div>
  );
}
