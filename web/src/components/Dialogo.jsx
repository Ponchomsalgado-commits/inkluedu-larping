import { useEffect, useRef } from 'react';

/** Diálogo modal con <dialog> nativo. */
export default function Dialogo({ abierto, titulo, onCerrar, children }) {
  const ref = useRef(null);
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

  return (
    <dialog ref={ref} className="dialogo" aria-labelledby="dialogo-titulo" onClose={onCerrar} onCancel={onCerrar}>
      {abierto && (
        <div className="dialogo-cuerpo">
          <h2 id="dialogo-titulo">{titulo}</h2>
          {children}
        </div>
      )}
    </dialog>
  );
}
