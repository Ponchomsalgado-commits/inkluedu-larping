import { useEffect, useRef } from 'react';

/** ¿El punto (x, y) cae fuera del rectángulo del diálogo? (el fondo oscuro es parte del <dialog>). */
const fueraDe = (el, x, y) => {
  const r = el.getBoundingClientRect();
  return x < r.left || x > r.right || y < r.top || y > r.bottom;
};

/** Diálogo modal con <dialog> nativo. Se cierra con Escape o al hacer clic en el fondo oscuro. */
export default function Dialogo({ abierto, titulo, onCerrar, children }) {
  const ref = useRef(null);
  // El clic debe empezar Y terminar fuera: arrastrar al seleccionar texto no cierra.
  const empezoFuera = useRef(false);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) {
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', '');
    } else if (!abierto && d.open) {
      if (typeof d.close === 'function') d.close();
      else d.removeAttribute('open');
    }
  }, [abierto]);

  const alPresionar = (e) => {
    empezoFuera.current = e.target === ref.current && fueraDe(ref.current, e.clientX, e.clientY);
  };
  const alSoltar = (e) => {
    const fuera = empezoFuera.current && e.target === ref.current && fueraDe(ref.current, e.clientX, e.clientY);
    empezoFuera.current = false;
    if (fuera) onCerrar?.();
  };

  return (
    <dialog ref={ref} className="dialogo" aria-labelledby="dialogo-titulo" onClose={onCerrar} onCancel={onCerrar} onPointerDown={alPresionar} onClick={alSoltar}>
      {abierto && (
        <div className="dialogo-cuerpo">
          <h2 id="dialogo-titulo">{titulo}</h2>
          {children}
        </div>
      )}
    </dialog>
  );
}
