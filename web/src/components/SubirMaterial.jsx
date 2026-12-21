import { useRef, useState } from 'react';
import { subirMaterial as subirPorDefecto, anadirEnlace as enlacePorDefecto } from '../services/mediaService';
import { EXTENSIONES, MAX_BYTES, formatearTamano, validarArchivo, urlSegura, AYUDA_FORMATOS } from './shared/materialUtils';
import { mensajeDeError } from './shared/errorHandler';

let contador = 0;

/**
 * Arrastrar y soltar (o teclado), progreso, reintentar/quitar. Hasta 50 MB.
 * `subir` es inyectable para pruebas.
 */
export default function SubirMaterial({ onSubido, subir = subirPorDefecto, anadirEnlace = enlacePorDefecto, maxBytes = MAX_BYTES }) {
  const [items, setItems] = useState([]);
  const [arrastrando, setArrastrando] = useState(false);
  const [aviso, setAviso] = useState('');
  const inputRef = useRef(null);
  const [verEnlace, setVerEnlace] = useState(false);
  const [urlTxt, setUrlTxt] = useState('');
  const [nombreTxt, setNombreTxt] = useState('');
  const [errEnlace, setErrEnlace] = useState('');
  const [guardando, setGuardando] = useState(false);

  const guardarEnlace = async (e) => {
    e.preventDefault();
    const url = urlSegura(urlTxt);
    if (!url) return setErrEnlace('Escribe una dirección que empiece con http:// o https://');
    setErrEnlace('');
    setGuardando(true);
    try {
      const res = await anadirEnlace(url, nombreTxt.trim());
      onSubido?.(res);
      setUrlTxt('');
      setNombreTxt('');
      setVerEnlace(false);
    } catch (err) {
      setErrEnlace(mensajeDeError(err));
    } finally {
      setGuardando(false);
    }
  };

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
          Formatos: {EXTENSIONES.join(', ')}. Máximo {formatearTamano(maxBytes)} por archivo. {AYUDA_FORMATOS}
        </p>
        <button type="button" className="btn btn-sec" aria-expanded={verEnlace} onClick={() => setVerEnlace((v) => !v)}>
          Añadir enlace
        </button>
      </div>
      {verEnlace && (
        <form className="form-enlace" onSubmit={guardarEnlace}>
          <label>
            Dirección (URL)
            <input type="url" value={urlTxt} onChange={(e) => setUrlTxt(e.target.value)} placeholder="https://" required />
          </label>
          <label>
            Nombre (opcional)
            <input type="text" value={nombreTxt} onChange={(e) => setNombreTxt(e.target.value)} maxLength={120} />
          </label>
          {errEnlace && <p role="alert" className="error-texto">{errEnlace}</p>}
          <button type="submit" className="btn" disabled={guardando}>Guardar enlace</button>
        </form>
      )}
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
