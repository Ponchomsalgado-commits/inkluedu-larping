import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import Dialogo from './Dialogo';

const caja = { left: 100, top: 100, right: 400, bottom: 300, width: 300, height: 200, x: 100, y: 100 };

function montar() {
  const onCerrar = vi.fn();
  render(<Dialogo abierto titulo="Mi material" onCerrar={onCerrar}><button type="button">Dentro</button></Dialogo>);
  const d = document.querySelector('dialog');
  d.getBoundingClientRect = () => caja;
  return { d, onCerrar };
}

describe('Dialogo', () => {
  it('se cierra al hacer clic en el fondo, fuera del cuadro', () => {
    const { d, onCerrar } = montar();
    fireEvent.pointerDown(d, { clientX: 20, clientY: 20 });
    fireEvent.click(d, { clientX: 20, clientY: 20 });
    expect(onCerrar).toHaveBeenCalledTimes(1);
  });

  it('no se cierra al hacer clic dentro del cuadro', () => {
    const { d, onCerrar } = montar();
    const boton = screen.getByRole('button', { name: 'Dentro' });
    fireEvent.pointerDown(boton, { clientX: 150, clientY: 150 });
    fireEvent.click(boton, { clientX: 150, clientY: 150 });
    // Clic en el relleno del propio <dialog>, dentro de su rectángulo.
    fireEvent.pointerDown(d, { clientX: 110, clientY: 110 });
    fireEvent.click(d, { clientX: 110, clientY: 110 });
    expect(onCerrar).not.toHaveBeenCalled();
  });

  it('no se cierra si el clic empezó dentro y se soltó fuera (seleccionar texto)', () => {
    const { d, onCerrar } = montar();
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Dentro' }), { clientX: 150, clientY: 150 });
    fireEvent.click(d, { clientX: 20, clientY: 20 });
    expect(onCerrar).not.toHaveBeenCalled();
  });
});
