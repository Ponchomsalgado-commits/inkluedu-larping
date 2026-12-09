import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

const sesion = { haySesion: true, usuario: { name: 'Profe', lastName: 'López' }, cerrarSesion: vi.fn() };
vi.mock('../auth/useAuth', () => ({ useAuth: () => sesion }));
import Layout from './Layout';

const abrir = async (user, ruta = '/') => {
  render(<MemoryRouter initialEntries={[ruta]}><Layout /></MemoryRouter>);
  await user.click(screen.getByLabelText(/Cuenta de Profe López/));
};
const reset = () => {
  localStorage.clear();
  ['data-contraste', 'data-tema', 'data-acento'].forEach((a) => document.documentElement.removeAttribute(a));
  document.documentElement.style.fontSize = '';
  sesion.haySesion = true;
};

describe('Barra lateral', () => {
  beforeEach(reset);

  it('muestra los 4 destinos con texto, marca la página actual y el botón Crear actividad', () => {
    render(<MemoryRouter initialEntries={['/grupos/c1']}><Layout /></MemoryRouter>);
    const nav = screen.getByRole('navigation', { name: 'Principal' });
    const enlaces = within(nav).getAllByRole('link').map((a) => a.textContent);
    expect(enlaces).toEqual(['Inicio', 'Actividades', 'Grupos', 'Calendario']);
    expect(within(nav).getByRole('link', { name: 'Grupos' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: 'Inicio' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Crear actividad' })).toHaveAttribute('href', '/actividades/nueva');
    expect(screen.getByRole('link', { name: 'Saltar al contenido' })).toBeInTheDocument();
  });

  it('Tutorías individuales mantiene marcado Grupos', () => {
    render(<MemoryRouter initialEntries={['/individual']}><Layout /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Grupos' })).toHaveAttribute('aria-current', 'page');
  });

  it('ya no hay botón «Menú»; la flechita oculta y muestra la barra lateral y lo recuerda', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><Layout /></MemoryRouter>);
    expect(screen.queryByRole('button', { name: /^(Cerrar )?menú$/i })).toBeNull();
    const b = screen.getByRole('button', { name: 'Ocultar menú lateral' });
    expect(b).toHaveAttribute('aria-expanded', 'true');
    await user.click(b);
    expect(screen.getByRole('button', { name: 'Mostrar menú lateral' })).toHaveAttribute('aria-expanded', 'false');
    expect(document.querySelector('.barra-lateral')).toHaveAttribute('data-oculta', 'true');
    expect(localStorage.getItem('inkluedu.barra')).toBe('oculta');
    await user.click(screen.getByRole('button', { name: 'Mostrar menú lateral' }));
    expect(document.querySelector('.barra-lateral')).toHaveAttribute('data-oculta', 'false');
  });

  it('sin sesión muestra la cabecera pública sin barra lateral', () => {
    sesion.haySesion = false;
    render(<MemoryRouter><Layout /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Iniciar sesión' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Crear actividad' })).toBeNull();
  });
});

describe('Menú de cuenta y preferencias', () => {
  beforeEach(reset);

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

  it('modo oscuro y color de acento se aplican en data-tema / data-acento y persisten', async () => {
    const user = userEvent.setup();
    await abrir(user);
    await user.click(screen.getByRole('button', { name: 'Modo oscuro' }));
    await user.click(screen.getByRole('button', { name: 'Morado' }));
    expect(document.documentElement).toHaveAttribute('data-tema', 'oscuro');
    expect(document.documentElement).toHaveAttribute('data-acento', 'morado');
    expect(JSON.parse(localStorage.getItem('inkluedu.ui'))).toMatchObject({ tema: 'oscuro', acento: 'morado' });
    expect(screen.getByRole('button', { name: 'Morado' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Modo oscuro' }));
    expect(document.documentElement).toHaveAttribute('data-tema', 'claro');
  });

  it('lo guardado antes de la ronda 3 (solo tamaño y contraste) sigue siendo válido', async () => {
    localStorage.setItem('inkluedu.ui', JSON.stringify({ tamano: 115, contraste: true }));
    const { leerPreferencias } = await import('./preferenciasUI');
    expect(leerPreferencias()).toEqual({ tamano: 115, contraste: true, tema: 'claro', acento: 'azul' });
  });

  it('cierra sesión desde el menú', async () => {
    const user = userEvent.setup();
    await abrir(user);
    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(sesion.cerrarSesion).toHaveBeenCalled();
  });

  it('se cierra con Escape y al hacer clic fuera', async () => {
    const user = userEvent.setup();
    await abrir(user);
    const det = document.querySelector('details.menu-usuario');
    expect(det.open).toBe(true);
    await user.keyboard('{Escape}');
    expect(det.open).toBe(false);
    await user.click(screen.getByLabelText(/Cuenta de Profe López/));
    expect(det.open).toBe(true);
    await user.click(document.body);
    expect(det.open).toBe(false);
  });
});
