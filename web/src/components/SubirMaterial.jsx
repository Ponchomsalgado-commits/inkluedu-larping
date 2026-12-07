import { useRef, useState } from 'react';
import { subirMaterial as subirPorDefecto } from '../services/mediaService';
import { EXTENSIONES, MAX_BYTES, formatearTamano, validarArchivo } from './shared/materialUtils';
import { mensajeDeError } from './shared/errorHandler';

let contador = 0;

/**
 * Arrastrar y soltar (o teclado), progreso, reintentar/quitar. Hasta 50 MB.
 * `subir` es inyectable para pruebas.
 */
export default function SubirMaterial({ onSubido, subir = subirPorDefecto, maxBytes = MAX_BYTES }) {
  const [items, setItems] = useState([]);
  const [arrastrando, setArrastrando] = useState(false);
  const [aviso, setAviso] = useState('');
  const inputRef = useRef(null);

  const actualizar = (id, parche) => setItems((arr) => arr.map((it) => (it.id === id ? { ...it, ...parche } : it)));

  const enviar = async (item) => {
    actualizar(item.id, { estado: 'subiendo', progreso: 0, error: '' });
    try {
      const res = await subir(item.file, { onProgress: (p) => actualizar(item.id, { progreso: p }) });
      actualizar(item.id, { estado: 'listo', progreso: 100 });
      onSubido?.(res);
    } catch (err) {
      actualizar(item.id, { estado: 'error', error: mensajeDeError(err) });
    }
  };

  const agregar = (lista) => {
    const rechazos = [];
    const nuevos = [];
    for (const file of Array.from(lista || [])) {
      const problema = validarArchivo(file, maxBytes);
      if (problema) rechazos.push(problema);
      else nuevos.push({ id: ++contador, file, estado: 'subiendo', progreso: 0, error: '' });
    }
    setAviso(rechazos.join(' '));
    if (nuevos.length) {
      setItems((arr) => [...arr, ...nuevos]);
      nuevos.forEach(enviar);
    }
  };

  const quitar = (id) => setItems((arr) => arr.filter((it) => it.id !== id));

  return (
    <div className="subir-material">
      <div
        className={`zona-soltar${arrastrando ? ' activa' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setArrastrando(true);
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setArrastrando(false);
          agregar(e.dataTransfer?.files);
        }}
      >
        <p>Arrastra archivos aquí o</p>
        <button type="button" className="btn" onClick={() => inputRef.current?.click()}>
          Elegir archivos
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          hidden
          data-testid="input-archivo"
          accept={EXTENSIONES.map((e) => `.${e}`).join(',')}
          onChange={(e) => {
            agregar(e.target.files);
            e.target.value = '';
          }}
        />
        <p className="ayuda">
          Formatos: {EXTENSIONES.join(', ')}. Máximo {formatearTamano(maxBytes)} por archivo.
        </p>
      </div>
      <p role="alert" className="error-texto">
        {aviso}
      </p>
      {items.length > 0 && (
        <ul className="lista-subidas" aria-live="polite">
          {items.map((it) => (
            <li key={it.id} data-estado={it.estado}>
              <span className="nombre">{it.file.name}</span>
              {it.estado === 'subiendo' && (
                <progress value={it.progreso} max="100" aria-label={`Subiendo ${it.file.name}`}>
                  {it.progreso}%
                </progress>
              )}
              {it.estado === 'listo' && <span className="ok">Listo</span>}
              {it.estado === 'error' && (
                <>
                  <span className="error-texto" role="alert">
                    {it.error}
                  </span>
                  <button type="button" className="btn btn-sec" onClick={() => enviar(it)}>
                    Reintentar
                  </button>
                </>
              )}
              {it.estado !== 'subiendo' && (
                <button type="button" className="btn btn-sec" onClick={() => quitar(it.id)} aria-label={`Quitar ${it.file.name} de la lista`}>
                  Quitar
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
