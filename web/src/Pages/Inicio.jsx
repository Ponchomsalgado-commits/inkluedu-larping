import { Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import InicioProfesor from './InicioProfesor';

/** Con sesión: panel de Inicio del profesor. Sin sesión: la página de bienvenida. */
export default function Inicio() {
  const { haySesion } = useAuth();
  return haySesion ? <InicioProfesor /> : <Bienvenida />;
}

function Bienvenida() {
  return (
    <div className="pagina inicio">
      <section className="hero" aria-labelledby="inicio-titulo">
        <h1 id="inicio-titulo">Actividades cortas para aprender con calma</h1>
        <p className="lead">
          Crea actividades con respuesta inmediata para alumnos con TDAH y sigue su avance en un tablero claro.
        </p>
        <div className="acciones">
          <Link className="btn" to="/register">Crear cuenta de profesor</Link>
          <Link className="btn btn-sec" to="/login">Ya tengo cuenta</Link>
        </div>
      </section>
      <section aria-labelledby="como">
        <h2 id="como">Cómo funciona</h2>
        <ol className="pasos">
          <li><span><strong>Crea un grupo</strong><br />Comparte el código con tus alumnos.</span></li>
          <li><span><strong>Diseña una actividad</strong><br />Parte de una plantilla y sube tu material.</span></li>
          <li><span><strong>Publícala</strong><br />Pon una fecha límite y mira el avance, sin comparar alumnos.</span></li>
        </ol>
      </section>
      <section aria-labelledby="pensado">
        <h2 id="pensado">Pensado para la atención</h2>
        <ul>
          <li>Una tarea por pantalla y progreso siempre visible.</li>
          <li>Sin cronómetros obligatorios y con mensajes siempre positivos.</li>
          <li>Letra legible, alto contraste y movimiento reducido.</li>
          <li>Sin rastreadores ni fuentes de terceros.</li>
        </ul>
      </section>
    </div>
  );
}
