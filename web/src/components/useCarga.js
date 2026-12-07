import { useCallback, useEffect, useRef, useState } from 'react';

/** Carga asíncrona con estados cargando / error / datos y `recargar`. */
export function useCarga(fn, deps = []) {
  const [estado, setEstado] = useState({ datos: null, cargando: true, error: null });
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const version = useRef(0);

  const ejecutar = useCallback(() => {
    const mia = ++version.current;
    setEstado((s) => ({ ...s, cargando: true, error: null }));
    Promise.resolve()
      .then(() => fnRef.current())
      .then((datos) => mia === version.current && setEstado({ datos, cargando: false, error: null }))
      .catch((error) => mia === version.current && setEstado((s) => ({ ...s, cargando: false, error })));
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { ejecutar(); return () => { version.current++; }; }, deps);

  return { ...estado, recargar: ejecutar };
}
