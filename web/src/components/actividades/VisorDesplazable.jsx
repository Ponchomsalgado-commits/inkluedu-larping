import { useCallback, useEffect, useRef, useState } from 'react';

const PASO = 0.8; // fracción del área visible que avanza cada pulsación

/**
 * Zona con scroll + botones de desplazamiento (arriba/abajo/izquierda/derecha) para material multimedia.
 * `onSalir` añade un botón para salir de la vista previa en la misma barra.
 */
export default function VisorDesplazable({ children, onSalir, textoSalir = '← Volver', etiqueta = 'Material', enfocarSalir = false }) {
  const ref = useRef(null);
  const [lim, setLim] = useState({ arriba: false, abajo: false, izq: false, der: false });

  const medir = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const v = el.scrollHeight - el.clientHeight;
    const h = el.scrollWidth - el.clientWidth;
    setLim({
      arriba: el.scrollTop > 1,
      abajo: el.scrollTop < v - 1,
      izq: el.scrollLeft > 1,
      der: el.scrollLeft < h - 1,
    });
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    medir();
    // El contenido (imágenes, vídeos) cambia de tamaño al cargar.
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(medir) : null;
    ro?.observe(el);
    Array.from(el.children).forEach((c) => ro?.observe(c));
    el.addEventListener('load', medir, true);
    return () => { ro?.disconnect(); el.removeEventListener('load', medir, true); };
  }, [medir, children]);

  const mover = (dx, dy) => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: dx * el.clientWidth * PASO, top: dy * el.clientHeight * PASO, behavior: 'smooth' });
  };

  const hayScroll = lim.arriba || lim.abajo || lim.izq || lim.der;

  return (
    <div className="visor">
      <div className="visor-barra" role="toolbar" hidden={!onSalir && !hayScroll} aria-label={`Desplazar ${etiqueta.toLowerCase()}`}>
        {onSalir && <button type="button" className="btn btn-sec btn-chico visor-salir" autoFocus={enfocarSalir} onClick={onSalir}>{textoSalir}</button>}
        {hayScroll && <div className="visor-flechas">
          <button type="button" className="btn btn-sec btn-chico" aria-label="Desplazar hacia arriba" disabled={!lim.arriba} onClick={() => mover(0, -1)}>↑</button>
          <button type="button" className="btn btn-sec btn-chico" aria-label="Desplazar hacia abajo" disabled={!lim.abajo} onClick={() => mover(0, 1)}>↓</button>
          <button type="button" className="btn btn-sec btn-chico" aria-label="Desplazar a la izquierda" disabled={!lim.izq} onClick={() => mover(-1, 0)}>←</button>
          <button type="button" className="btn btn-sec btn-chico" aria-label="Desplazar a la derecha" disabled={!lim.der} onClick={() => mover(1, 0)}>→</button>
        </div>}
      </div>
      <div
        ref={ref}
        className="visor-zona"
        onScroll={medir}
        tabIndex={hayScroll ? 0 : undefined}
        role="region"
        aria-label={etiqueta}
      >
        {children}
      </div>
    </div>
  );
}
