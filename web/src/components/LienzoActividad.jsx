import { useEffect, useRef, useState } from 'react';
import { temaSkin } from './shared/temaSkin';
import { iconosSkin } from './shared/iconosSkin';
import { estiloLectura } from './shared/ajustesLectura';

/**
 * Dibuja la actividad con el tema del skin.
 * modo 'completo': todas las preguntas. modo 'paginado': una por página, con aria-live
 * y foco al encabezado al cambiar de pregunta.
 */
export default function LienzoActividad({ contenido, skin, settings, instrucciones, modo = 'completo', titulo }) {
  const preguntas = contenido?.preguntas || [];
  const [pagina, setPagina] = useState(0);
  const [elegidas, setElegidas] = useState({});
  const encabezado = useRef(null);
  const primera = useRef(true);
  const tema = temaSkin(skin);
  const iconos = iconosSkin(skin);
  const total = preguntas.length;
  const idx = Math.min(pagina, Math.max(0, total - 1));

  useEffect(() => {
    if (primera.current) {
      primera.current = false;
      return;
    }
    encabezado.current?.focus();
  }, [idx]);

  const estilo = {
    ...estiloLectura(settings),
    background: tema.fondo,
    '--skin-acento': tema.acento,
    '--skin-borde': tema.borde,
    '--skin-tarjeta': tema.tarjeta,
  };

  if (!total) {
    return (
      <div className="lienzo" style={estilo} data-skin={skin || 'generico'}>
        <p>{titulo ? <strong>{titulo}. </strong> : null}Aún no hay preguntas para mostrar.</p>
      </div>
    );
  }

  const elegir = (qid, oid) => setElegidas((e) => ({ ...e, [qid]: oid }));

  const bloque = (p, n, enfocable) => {
    const sel = elegidas[p.id];
    const op = p.opciones?.find((o) => o.id === sel);
    return (
      <section key={p.id} className="lienzo-pregunta" aria-labelledby={`lp-${p.id}`}>
        <h3 id={`lp-${p.id}`} tabIndex={enfocable ? -1 : undefined} ref={enfocable ? encabezado : undefined}>
          <span aria-hidden="true">{iconos.objetivo} </span>
          {n}. {p.pregunta || 'Pregunta sin escribir'}
        </h3>
        <div className="lienzo-opciones" role="group" aria-labelledby={`lp-${p.id}`}>
          {(p.opciones || []).map((o) => (
            <button
              key={o.id}
              type="button"
              className="lienzo-opcion"
              aria-pressed={sel === o.id}
              onClick={() => elegir(p.id, o.id)}
            >
              <span aria-hidden="true">{iconos.fondo} </span>
              {o.texto || 'Opción sin escribir'}
            </button>
          ))}
        </div>
        <p className="lienzo-feedback" aria-live="polite">
          {op ? (op.correcta ? '¡Muy bien! Esa es la respuesta correcta.' : 'Casi. Inténtalo con otra opción.') : ''}
        </p>
      </section>
    );
  };

  return (
    <div className="lienzo" style={estilo} data-skin={skin || 'generico'} data-modo={modo}>
      {titulo && <h2 className="lienzo-titulo">{titulo}</h2>}
      {instrucciones && (
        <p className="lienzo-instrucciones">
          <strong>Instrucciones: </strong>
          {instrucciones}
        </p>
      )}
      {modo === 'paginado' ? (
        <>
          <p className="lienzo-progreso" aria-live="polite" data-testid="progreso">
            Pregunta {idx + 1} de {total}
          </p>
          {bloque(preguntas[idx], idx + 1, true)}
          <div className="lienzo-nav">
            <button type="button" className="btn btn-sec" onClick={() => setPagina(idx - 1)} disabled={idx === 0}>
              Anterior
            </button>
            <button type="button" className="btn" onClick={() => setPagina(idx + 1)} disabled={idx >= total - 1}>
              Siguiente
            </button>
          </div>
        </>
      ) : (
        preguntas.map((p, i) => bloque(p, i + 1, false))
      )}
    </div>
  );
}
