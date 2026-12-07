import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TemplateEditor from './TemplateEditor';
import { contenidoVacio } from './shared/preguntaVacia';
import { validarPreguntas, limitesDeSchema } from './shared/validarPreguntas';
import { schema35 } from '../test/fixtures';

let ultimo;
function Host({ inicial }) {
  const [v, setV] = useState(inicial);
  ultimo = v;
  return <TemplateEditor schema={schema35} value={v} onChange={setV} />;
}
const montar = (n = 3) => render(<Host inicial={contenidoVacio(n, 2)} />);

describe('TemplateEditor', () => {
  it('lee los límites del schema', () => {
    expect(limitesDeSchema(schema35)).toMatchObject({ minPreguntas: 3, maxPreguntas: 10, minOpciones: 2, maxOpciones: 4 });
  });

  it('no permite pasar del máximo de preguntas ni bajar del mínimo', async () => {
    const u = userEvent.setup();
    montar(3);
    expect(screen.getByRole('button', { name: 'Quitar la pregunta 1' })).toBeDisabled();
    for (let i = 0; i < 7; i++) await u.click(screen.getByRole('button', { name: 'Agregar pregunta' }));
    expect(ultimo.preguntas).toHaveLength(10);
    expect(screen.getByRole('button', { name: 'Agregar pregunta' })).toBeDisabled();
    await u.click(screen.getByRole('button', { name: 'Quitar la pregunta 10' }));
    expect(ultimo.preguntas).toHaveLength(9);
  });

  it('limita las opciones entre 2 y 4', async () => {
    const u = userEvent.setup();
    montar();
    const q = within(screen.getByTestId('pregunta-q1'));
    expect(q.getByRole('button', { name: 'Quitar la opción 1 de la pregunta 1' })).toBeDisabled();
    await u.click(q.getByRole('button', { name: 'Agregar opción' }));
    await u.click(q.getByRole('button', { name: 'Agregar opción' }));
    expect(ultimo.preguntas[0].opciones).toHaveLength(4);
    expect(q.getByRole('button', { name: 'Agregar opción' })).toBeDisabled();
  });

  it('siempre hay exactamente UNA correcta (radio)', async () => {
    const u = userEvent.setup();
    montar();
    const q = within(screen.getByTestId('pregunta-q1'));
    await u.click(q.getByRole('button', { name: 'Agregar opción' }));
    await u.click(q.getByRole('radio', { name: /opción 3 de la pregunta 1 como correcta/ }));
    let correctas = ultimo.preguntas[0].opciones.filter((o) => o.correcta);
    expect(correctas).toHaveLength(1);
    expect(correctas[0].id).toBe(2);
    // Quitar la correcta deja otra marcada
    await u.click(q.getByRole('button', { name: 'Quitar la opción 3 de la pregunta 1' }));
    correctas = ultimo.preguntas[0].opciones.filter((o) => o.correcta);
    expect(correctas).toHaveLength(1);
  });

  it('ids estables: no reutiliza ids de pregunta ni de opción al borrar', async () => {
    const u = userEvent.setup();
    montar();
    await u.click(screen.getByRole('button', { name: 'Agregar pregunta' })); // q4
    await u.click(screen.getByRole('button', { name: 'Quitar la pregunta 4' }));
    await u.click(screen.getByRole('button', { name: 'Agregar pregunta' }));
    expect(ultimo.preguntas.map((p) => p.id)).toEqual(['q1', 'q2', 'q3', 'q5']);

    const q = within(screen.getByTestId('pregunta-q1'));
    await u.click(q.getByRole('button', { name: 'Agregar opción' })); // id 2
    await u.click(q.getByRole('button', { name: 'Quitar la opción 3 de la pregunta 1' }));
    await u.click(q.getByRole('button', { name: 'Agregar opción' }));
    expect(ultimo.preguntas[0].opciones.map((o) => o.id)).toEqual([0, 1, 3]);
  });

  it('escribir texto conserva los ids', async () => {
    const u = userEvent.setup();
    montar();
    await u.type(screen.getByLabelText('Enunciado de la pregunta 2'), 'Hola');
    expect(ultimo.preguntas[1]).toMatchObject({ id: 'q2', pregunta: 'Hola' });
    expect(ultimo.preguntas[1].opciones.map((o) => o.id)).toEqual([0, 1]);
  });
});

describe('contenido generado por el editor', () => {
  it('con textos pasa validarPreguntas', () => {
    const c = contenidoVacio(3, 2);
    c.preguntas.forEach((p) => { p.pregunta = 'x'; p.opciones.forEach((o) => { o.texto = 'y'; }); });
    expect(validarPreguntas(c, limitesDeSchema(schema35))).toEqual([]);
  });
});
