import { useRef } from 'react';
import { limitesDeSchema } from './shared/validarPreguntas';
import { crearPreguntaVacia, maxIdOpcion, maxIdPregunta } from './shared/preguntaVacia';

/**
 * Editor guiado por `schemaJson` de la plantilla.
 * - Límites (preguntas/opciones/longitudes) leídos del schema.
 * - Exactamente UNA opción correcta por pregunta (radio).
 * - Ids estables: `qN` de pregunta nunca se reutiliza al borrar; el `id` entero de
 *   cada opción tampoco se reutiliza dentro de su pregunta.
 */
export default function TemplateEditor({ schema, value, onChange, errores = [] }) {
  const limites = limitesDeSchema(schema);
  const preguntas = value?.preguntas || [];
  const ultimaPregunta = useRef(0);
  const ultimaOpcion = useRef(new Map());

  const emitir = (nuevas) => onChange({ ...(value || {}), preguntas: nuevas });
  const cambiarPregunta = (i, parche) => emitir(preguntas.map((p, k) => (k === i ? { ...p, ...parche } : p)));

  const agregarPregunta = () => {
    if (preguntas.length >= limites.maxPreguntas) return;
    const n = Math.max(ultimaPregunta.current, maxIdPregunta(preguntas)) + 1;
    ultimaPregunta.current = n;
    const nueva = crearPreguntaVacia(n, limites.minOpciones);
    ultimaOpcion.current.set(nueva.id, limites.minOpciones - 1);
    emitir([...preguntas, nueva]);
  };

  const quitarPregunta = (i) => {
    if (preguntas.length <= limites.minPreguntas) return;
    ultimaPregunta.current = Math.max(ultimaPregunta.current, maxIdPregunta(preguntas));
    emitir(preguntas.filter((_, k) => k !== i));
  };

  const agregarOpcion = (i) => {
    const p = preguntas[i];
    if (p.opciones.length >= limites.maxOpciones) return;
    const id = Math.max(ultimaOpcion.current.get(p.id) ?? -1, maxIdOpcion(p.opciones)) + 1;
    ultimaOpcion.current.set(p.id, id);
    cambiarPregunta(i, { opciones: [...p.opciones, { id, texto: '', correcta: false }] });
  };

  const quitarOpcion = (i, j) => {
    const p = preguntas[i];
    if (p.opciones.length <= limites.minOpciones) return;
    ultimaOpcion.current.set(p.id, Math.max(ultimaOpcion.current.get(p.id) ?? -1, maxIdOpcion(p.opciones)));
    let ops = p.opciones.filter((_, k) => k !== j);
    // Si se quitó la correcta, la primera pasa a serlo: siempre hay exactamente una.
    if (!ops.some((o) => o.correcta)) ops = ops.map((o, k) => ({ ...o, correcta: k === 0 }));
    cambiarPregunta(i, { opciones: ops });
  };

  const marcarCorrecta = (i, j) =>
    cambiarPregunta(i, { opciones: preguntas[i].opciones.map((o, k) => ({ ...o, correcta: k === j })) });

  const cambiarOpcion = (i, j, texto) =>
    cambiarPregunta(i, { opciones: preguntas[i].opciones.map((o, k) => (k === j ? { ...o, texto } : o)) });

  const errorDe = (campo) => errores.find((e) => e.field === campo)?.message;

  return (
    <div className="template-editor">
      <p className="ayuda" id="te-ayuda">
        {preguntas.length} de {limites.maxPreguntas} preguntas (mínimo {limites.minPreguntas}). Cada pregunta
        necesita de {limites.minOpciones} a {limites.maxOpciones} opciones y una sola respuesta correcta.
      </p>
      {preguntas.map((p, i) => (
        <fieldset key={p.id} className="te-pregunta" data-testid={`pregunta-${p.id}`}>
          <legend>Pregunta {i + 1}</legend>
          <label className="campo">
            <span>Enunciado</span>
            <input
              type="text"
              value={p.pregunta}
              maxLength={limites.maxPregunta}
              aria-label={`Enunciado de la pregunta ${i + 1}`}
              aria-invalid={Boolean(errorDe(`/preguntas/${i}/pregunta`))}
              onChange={(e) => cambiarPregunta(i, { pregunta: e.target.value })}
            />
          </label>
          <div role="radiogroup" aria-label={`Opciones de la pregunta ${i + 1}`} className="te-opciones">
            {p.opciones.map((o, j) => (
              <div className="te-opcion" key={o.id}>
                <input
                  type="radio"
                  name={`correcta-${p.id}`}
                  checked={o.correcta === true}
                  onChange={() => marcarCorrecta(i, j)}
                  aria-label={`Marcar la opción ${j + 1} de la pregunta ${i + 1} como correcta`}
                />
                <input
                  type="text"
                  value={o.texto}
                  maxLength={limites.maxTexto}
                  placeholder={`Opción ${j + 1}`}
                  aria-label={`Texto de la opción ${j + 1} de la pregunta ${i + 1}`}
                  aria-invalid={Boolean(errorDe(`/preguntas/${i}/opciones/${j}/texto`))}
                  onChange={(e) => cambiarOpcion(i, j, e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-sec"
                  onClick={() => quitarOpcion(i, j)}
                  disabled={p.opciones.length <= limites.minOpciones}
                  aria-label={`Quitar la opción ${j + 1} de la pregunta ${i + 1}`}
                >
                  Quitar
                </button>
              </div>
            ))}
          </div>
          <div className="te-acciones">
            <button
              type="button"
              className="btn btn-sec"
              onClick={() => agregarOpcion(i)}
              disabled={p.opciones.length >= limites.maxOpciones}
            >
              Agregar opción
            </button>
            <button
              type="button"
              className="btn btn-peligro"
              onClick={() => quitarPregunta(i)}
              disabled={preguntas.length <= limites.minPreguntas}
              aria-label={`Quitar la pregunta ${i + 1}`}
            >
              Quitar pregunta
            </button>
          </div>
        </fieldset>
      ))}
      <button type="button" className="btn" onClick={agregarPregunta} disabled={preguntas.length >= limites.maxPreguntas}>
        Agregar pregunta
      </button>
    </div>
  );
}
