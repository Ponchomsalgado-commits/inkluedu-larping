import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { Cargando } from './Estados';
import Icono from './Iconos';
import { ACENTOS, TAMANOS, guardarPreferencias, leerPreferencias } from './preferenciasUI';

const NOMBRE_ACENTO = { azul: 'Azul', verde: 'Verde', morado: 'Morado', naranja: 'Naranja' };

/**
 * Una sola puerta a todos los ajustes (lectura, modo oscuro, color, salir): menos botones compitiendo por la atención.
 * Con `usuario` es el bloque de cuenta de la barra lateral; sin él (páginas públicas) es solo «Apariencia».
 */
export function MenuUsuario({ usuario, onSalir }) {
  const [prefs, setPrefs] = useState(leerPreferencias);
  const ref = useRef(null);
  // Se cierra con Escape (devolviendo el foco al botón) y al hacer clic o enfocar fuera.
  useEffect(() => {
    const cerrar = (devolverFoco) => {
      const d = ref.current;
      if (d?.open) {
        d.open = false;
        if (devolverFoco) d.querySelector('summary')?.focus();
      }
    };
    const alTeclear = (e) => { if (e.key === 'Escape') cerrar(true); };
    const alTocar = (e) => { if (ref.current && !ref.current.contains(e.target)) cerrar(false); };
    document.addEventListener('keydown', alTeclear);
    document.addEventListener('pointerdown', alTocar);
    document.addEventListener('focusin', alTocar);
    return () => {
      document.removeEventListener('keydown', alTeclear);
      document.removeEventListener('pointerdown', alTocar);
      document.removeEventListener('focusin', alTocar);
    };
  }, []);
  const cambiar = (parche) => {
    const n = { ...prefs, ...parche };
    setPrefs(n);
    guardarPreferencias(n);
  };
  const nombre = [usuario?.name, usuario?.lastName].filter(Boolean).join(' ');
  return (
    <details className="menu-usuario" ref={ref}>
      <summary className="mu-boton" aria-label={usuario ? `Cuenta de ${nombre} y ajustes` : 'Apariencia y lectura'}>
        <span className="mu-inicial" aria-hidden="true">{usuario ? (usuario.name || '?').charAt(0).toUpperCase() : 'Aa'}</span>
        <span className="mu-texto">
          <strong>{usuario ? nombre || 'Mi cuenta' : 'Apariencia'}</strong>
          <small>{usuario ? 'Ajustes y salir' : 'Lectura y colores'}</small>
        </span>
      </summary>
      <div className="mu-panel">
        <h2 className="mu-titulo">Ajustes</h2>
        <section className="mu-seccion" aria-labelledby="ml-lectura">
          <h3 id="ml-lectura">Lectura</h3>
          <p className="mu-etiqueta" id="ml-tam">Tamaño de letra</p>
          <div className="mu-segmentos" role="group" aria-labelledby="ml-tam">
            {TAMANOS.map((t) => (
              <button key={t} type="button" aria-pressed={prefs.tamano === t} onClick={() => cambiar({ tamano: t })}>
                {t}%
              </button>
            ))}
          </div>
          <button type="button" className="mu-interruptor" aria-pressed={prefs.contraste} onClick={() => cambiar({ contraste: !prefs.contraste })}>
            Alto contraste
            <span className="mu-switch" aria-hidden="true" />
          </button>
        </section>
        <section className="mu-seccion" aria-labelledby="ml-apariencia">
          <h3 id="ml-apariencia">Apariencia</h3>
          <button type="button" className="mu-interruptor" aria-pressed={prefs.tema === 'oscuro'} onClick={() => cambiar({ tema: prefs.tema === 'oscuro' ? 'claro' : 'oscuro' })}>
            Modo oscuro
            <span className="mu-switch" aria-hidden="true" />
          </button>
          <p className="mu-etiqueta" id="ml-acento">Color de acento</p>
          <div className="mu-acentos" role="group" aria-labelledby="ml-acento">
            {ACENTOS.map((a) => (
              <button key={a} type="button" className={`acento-${a}`} aria-pressed={prefs.acento === a} onClick={() => cambiar({ acento: a })}>
                <span className="muestra-acento" aria-hidden="true" />
                {NOMBRE_ACENTO[a]}
              </button>
            ))}
          </div>
        </section>
        {onSalir && (
          <button type="button" className="btn btn-sec mu-salir" onClick={onSalir}>
            Cerrar sesión
          </button>
        )}
      </div>
    </details>
  );
}

// Destinos de la barra lateral. `tambien`: rutas que mantienen marcado el destino
// («Tutorías individuales» vive dentro de Grupos como sub-sección, no como 5.º destino).
const DESTINOS = [
  { a: '/', t: 'Inicio', i: 'inicio', exacto: true },
  { a: '/actividades', t: 'Actividades', i: 'actividades' },
  { a: '/grupos', t: 'Grupos', i: 'grupos', tambien: ['/individual', '/salones'] },
  { a: '/calendario', t: 'Calendario', i: 'calendario' },
];

const esActivo = (d, ruta) =>
  d.exacto ? ruta === d.a : [d.a, ...(d.tambien || [])].some((p) => ruta === p || ruta.startsWith(`${p}/`));

const Marca = ({ a }) => (
  <Link to={a} className="marca">
    <span className="marca-icono" aria-hidden="true">✦</span>
    InkluEdu
  </Link>
);

const CLAVE_BARRA = 'inkluedu.barra';
const esAngosta = () => typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 900px)').matches;

/** Barra oculta o visible. En escritorio se recuerda la elección; en pantallas angostas arranca recogida. */
function useBarraOculta() {
  const [oculta, setOculta] = useState(() => (esAngosta() ? true : localStorage.getItem(CLAVE_BARRA) === 'oculta'));
  const alternar = () => setOculta((v) => {
    if (!esAngosta()) localStorage.setItem(CLAVE_BARRA, v ? 'visible' : 'oculta');
    return !v;
  });
  return [oculta, setOculta, alternar];
}

/** Barra lateral (escritorio, se puede ocultar) / barra superior con cuerpo desplegable (< 900 px). */
function BarraLateral({ usuario, onSalir, oculta, setOculta, alternar }) {
  const { pathname } = useLocation();
  useEffect(() => { if (esAngosta()) setOculta(true); }, [pathname, setOculta]);
  useEffect(() => {
    if (oculta) return undefined;
    const alTeclear = (e) => { if (e.key === 'Escape' && esAngosta()) setOculta(true); };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [oculta, setOculta]);
  return (
    <>
      <aside className="barra-lateral" id="barra-lateral" data-oculta={oculta}>
        <div className="bl-cabecera">
          <Marca a="/" />
        </div>
        <div className="bl-cuerpo" id="bl-cuerpo">
          <Link className="btn bl-crear" to="/actividades/nueva">
            <Icono nombre="mas" tam={20} />
            Crear actividad
          </Link>
          <nav aria-label="Principal" className="bl-nav">
            <ul>
              {DESTINOS.map((d) => {
                const activo = esActivo(d, pathname);
                return (
                  <li key={d.a}>
                    <Link to={d.a} aria-current={activo ? 'page' : undefined} className="bl-enlace">
                      <Icono nombre={d.i} />
                      {d.t}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <MenuUsuario usuario={usuario} onSalir={onSalir} />
        </div>
      </aside>
      <button
        type="button"
        className="bl-toggle"
        aria-expanded={!oculta}
        aria-controls="barra-lateral"
        aria-label={oculta ? 'Mostrar menú lateral' : 'Ocultar menú lateral'}
        title={oculta ? 'Mostrar menú lateral' : 'Ocultar menú lateral'}
        onClick={alternar}
      >
        <Icono nombre="flecha" tam={18} />
      </button>
    </>
  );
}

/** Cabecera sencilla para quien aún no inició sesión. */
function CabeceraPublica() {
  return (
    <header className="cabecera">
      <Marca a="/inicio" />
      <nav aria-label="Principal">
        <ul>
          <li><NavLink to="/login">Iniciar sesión</NavLink></li>
          <li><NavLink to="/register">Crear cuenta</NavLink></li>
        </ul>
      </nav>
      <div className="cabecera-der"><MenuUsuario /></div>
    </header>
  );
}

export default function Layout() {
  const { haySesion, usuario, cerrarSesion } = useAuth();
  const navigate = useNavigate();
  const [oculta, setOculta, alternar] = useBarraOculta();
  const salir = async () => {
    await cerrarSesion();
    navigate('/login', { replace: true });
  };
  return (
    <div className={haySesion ? 'app-shell' : 'app-publico'} data-barra-oculta={haySesion ? oculta : undefined}>
      <a className="saltar" href="#contenido">
        Saltar al contenido
      </a>
      {haySesion ? <BarraLateral usuario={usuario} onSalir={salir} oculta={oculta} setOculta={setOculta} alternar={alternar} /> : <CabeceraPublica />}
      <main id="contenido" tabIndex={-1}>
        <Suspense fallback={<Cargando texto="Cargando pantalla…" />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
