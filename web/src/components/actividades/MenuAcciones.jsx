import { useEffect, useId, useRef, useState } from 'react';

/**
 * Menú «⋯» accesible (patrón menu button): flechas, Inicio/Fin, Esc devuelve el foco al botón,
 * clic fuera cierra. `acciones` = [{ id, texto, onClick, peligro? }]
 */
export default function MenuAcciones({ etiqueta, acciones }) {
  const [abierto, setAbierto] = useState(false);
  const raiz = useRef(null);
  const boton = useRef(null);
  const id = useId();

  const items = () => Array.from(raiz.current?.querySelectorAll('[role="menuitem"]') || []);

  useEffect(() => {
    if (!abierto) return undefined;
    items()[0]?.focus();
    const fuera = (e) => { if (!raiz.current?.contains(e.target)) setAbierto(false); };
    document.addEventListener('pointerdown', fuera);
    return () => document.removeEventListener('pointerdown', fuera);
  }, [abierto]);

  const cerrar = (devolverFoco = true) => {
    setAbierto(false);
    if (devolverFoco) boton.current?.focus();
  };

  const teclas = (e) => {
    const lista = items();
    const i = lista.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); lista[(i + 1) % lista.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); lista[(i - 1 + lista.length) % lista.length]?.focus(); }
    else if (e.key === 'Home') { e.preventDefault(); lista[0]?.focus(); }
    else if (e.key === 'End') { e.preventDefault(); lista[lista.length - 1]?.focus(); }
    else if (e.key === 'Tab') setAbierto(false);
  };

  return (
    <div className="ac-menu" ref={raiz} onKeyDown={abierto ? teclas : undefined}>
      <button
        ref={boton}
        type="button"
        className="ac-menu-boton"
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-controls={abierto ? id : undefined}
        aria-label={etiqueta}
        onClick={() => setAbierto((v) => !v)}
        onKeyDown={(e) => { if (e.key === 'ArrowDown' && !abierto) { e.preventDefault(); setAbierto(true); } }}
      >
        <span aria-hidden="true">⋯</span>
      </button>
      {abierto && (
        <ul className="ac-menu-lista" role="menu" id={id} aria-label={etiqueta}>
          {acciones.map((a) => (
            <li key={a.id} role="none">
              <button type="button" role="menuitem" tabIndex={-1} className={`ac-menu-item${a.peligro ? ' ac-peligro' : ''}`} onClick={() => { cerrar(true); a.onClick(); }}>
                {a.texto}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
