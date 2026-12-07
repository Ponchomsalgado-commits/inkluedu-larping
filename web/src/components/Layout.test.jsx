import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

vi.mock('../auth/useAuth', () => ({
  useAuth: () => ({ haySesion: true, usuario: { name: 'Profe' }, cerrarSesion: vi.fn() }),
}));
import Layout from './Layout';

const abrir = async (user) => {
  render(<MemoryRouter><Layout /></MemoryRouter>);
  await user.click(screen.getByText('Lectura', { selector: 'summary' }));
};

describe('Menú de lectura', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-contraste');
    document.documentElement.style.fontSize = '';
  });

  it('cambia el tamaño de letra y lo guarda', async () => {
    const user = userEvent.setup();
    await abrir(user);
    await user.click(screen.getByRole('button', { name: '130%' }));
    expect(document.documentElement.style.fontSize).toBe('130%');
    expect(screen.getByRole('button', { name: '130%' })).toHaveAttribute('aria-pressed', 'true');
    expect(JSON.parse(localStorage.getItem('inkluedu.ui')).tamano).toBe(130);
  });

  it('activa el alto contraste y lo guarda', async () => {
    const user = userEvent.setup();
    await abrir(user);
    await user.click(screen.getByRole('button', { name: 'Alto contraste' }));
    expect(document.documentElement).toHaveAttribute('data-contraste', 'alto');
    expect(JSON.parse(localStorage.getItem('inkluedu.ui')).contraste).toBe(true);
  });

  it('se cierra con Escape y al hacer clic fuera', async () => {
    const user = userEvent.setup();
    await abrir(user);
    const det = document.querySelector('details.menu-lectura');
    expect(det.open).toBe(true);
    await user.keyboard('{Escape}');
    expect(det.open).toBe(false);
    await user.click(screen.getByText('Lectura', { selector: 'summary' }));
    expect(det.open).toBe(true);
    await user.click(document.body);
    expect(det.open).toBe(false);
  });
});
