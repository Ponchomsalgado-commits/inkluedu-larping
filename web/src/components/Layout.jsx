import { Suspense, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { Cargando } from './Estados';
import { TAMANOS, guardarPreferencias, leerPreferencias } from './preferenciasUI';

/** Una sola puerta a las opciones de lectura: menos botones compitiendo por la atención. */
function MenuLectura() {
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
  return (
    <details className="menu-lectura" ref={ref}>
      <summary className="btn btn-sec btn-chico" aria-label="Opciones de lectura: tamaño de letra y contraste">
        <span aria-hidden="true">Aa</span> Lectura
      </summary>
      <div className="menu-lectura-panel">
        <h2>Lectura</h2>
        <p className="ayuda" id="ml-tam">Tamaño de letra</p>
        <div className="grupo" role="group" aria-labelledby="ml-tam">
          {TAMANOS.map((t) => (
            <button key={t} type="button" className="btn btn-sec btn-chico" aria-pressed={prefs.tamano === t} onClick={() => cambiar({ tamano: t })}>
              {t}%
            </button>
          ))}
        </div>
        <p className="ayuda" id="ml-col">Colores</p>
        <div className="grupo" role="group" aria-labelledby="ml-col">
          <button type="button" className="btn btn-sec btn-chico" aria-pressed={prefs.contraste} onClick={() => cambiar({ contraste: !prefs.contraste })}>
            Alto contraste
          </button>
        </div>
      </div>
    </details>
  );
}

const ENLACES = [
  ['/galeria', 'Galería'],
  ['/editor', 'Editor'],
  ['/grupos', 'Grupos'],
  ['/individual', 'Individual'],
  ['/calendario', 'Calendario'],
];

export default function Layout() {
  const { haySesion, usuario, cerrarSesion } = useAuth();
  const navigate = useNavigate();
  const salir = async () => {
    await cerrarSesion();
    navigate('/login', { replace: true });
  };
  return (
    <>
      <a className="saltar" href="#contenido">
        Saltar al contenido
      </a>
      <header className="cabecera">
        <NavLink to={haySesion ? '/galeria' : '/inicio'} className="marca">
          <span className="marca-icono" aria-hidden="true">✦</span>
          InkluEdu
        </NavLink>
        {haySesion ? (
          <nav aria-label="Principal">
            <ul>
              {ENLACES.map(([a, t]) => (
                <li key={a}>
                  <NavLink to={a}>{t}</NavLink>
                </li>
              ))}
            </ul>
          </nav>
        ) : (
          <nav aria-label="Principal">
            <ul>
              <li><NavLink to="/login">Iniciar sesión</NavLink></li>
              <li><NavLink to="/register">Crear cuenta</NavLink></li>
            </ul>
          </nav>
        )}
        <div className="cabecera-der">
          <MenuLectura />
          {haySesion && (
            <>
              <span className="usuario">{usuario?.name}</span>
              <button type="button" className="btn btn-sec btn-chico" onClick={salir}>
                Cerrar sesión
              </button>
            </>
          )}
        </div>
      </header>
      <main id="contenido" tabIndex={-1}>
        <Suspense fallback={<Cargando texto="Cargando pantalla…" />}>
          <Outlet />
        </Suspense>
      </main>
    </>
  );
}
