import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { renderConApp } from '../test/envoltorio';

// Fechas relativas al mes actual para que la prueba no caduque.
const hoy = new Date();
const enMes = (desplazamiento, dia) => new Date(hoy.getFullYear(), hoy.getMonth() + desplazamiento, dia, 18, 0).toISOString();

vi.mock('../services/classroomService', () => ({
  obtenerMisSalones: async () => [{ id: 'c1', name: 'Grupo 3A', type: 'GRUPO' }],
  obtenerProgreso: async () => ({
    assignments: [
      { id: 'e1', title: 'Sumas', dueDate: enMes(0, 10) },
      { id: 'e2', title: 'Restas', dueDate: enMes(1, 5) },
    ],
  }),
}));
import Calendario from './Calendario';

const nombreMes = (d) => d.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });

describe('Calendario', () => {
  it('al tocar un día muestra sus fechas límite en el panel', async () => {
    const u = userEvent.setup();
    renderConApp(<Calendario />);
    await u.click(await screen.findByRole('button', { name: /, 1 fecha límite$/ }));
    const panel = screen.getByRole('complementary');
    expect(within(panel).getByText('Sumas')).toBeInTheDocument();
    expect(within(panel).getByRole('link', { name: 'Ver avance' })).toHaveAttribute('href', '/grupos/c1?tab=calificacion');
  });

  it('«Fecha siguiente» recorre las fechas y cambia de mes', async () => {
    const u = userEvent.setup();
    renderConApp(<Calendario />);
    await screen.findByRole('heading', { name: nombreMes(new Date(hoy.getFullYear(), hoy.getMonth(), 1)) });
    // Desde el día 1 del mes: la primera es «Sumas» (día 10), luego «Restas» en el mes siguiente.
    await u.click(screen.getByRole('button', { name: /, 1 de / }));
    await u.click(screen.getByRole('button', { name: 'Fecha siguiente ›' }));
    expect(within(screen.getByRole('complementary')).getByText('Sumas')).toBeInTheDocument();
    await u.click(screen.getByRole('button', { name: 'Fecha siguiente ›' }));
    expect(screen.getByRole('heading', { name: nombreMes(new Date(hoy.getFullYear(), hoy.getMonth() + 1, 1)) })).toBeInTheDocument();
    expect(within(screen.getByRole('complementary')).getByText('Restas')).toBeInTheDocument();
    await u.click(screen.getByRole('button', { name: '‹ Fecha anterior' }));
    expect(within(screen.getByRole('complementary')).getByText('Sumas')).toBeInTheDocument();
  });

  it('atajos de teclado: flechas cambian de mes y H vuelve a hoy', async () => {
    const u = userEvent.setup();
    renderConApp(<Calendario />);
    const actual = nombreMes(new Date(hoy.getFullYear(), hoy.getMonth(), 1));
    await screen.findByRole('heading', { name: actual });
    await u.keyboard('{ArrowRight}{ArrowRight}');
    expect(screen.getByRole('heading', { name: nombreMes(new Date(hoy.getFullYear(), hoy.getMonth() + 2, 1)) })).toBeInTheDocument();
    await u.keyboard('h');
    expect(screen.getByRole('heading', { name: actual })).toBeInTheDocument();
  });
});
