import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

vi.mock('../auth/useAuth', () => ({ useAuth: () => ({ haySesion: true, usuario: { name: 'Rosa' } }) }));
vi.mock('../services/activityService', () => ({
  obtenerMisActividades: async () => [
    { id: 'a1', title: 'Sumas', updatedAt: '2030-01-01T00:00:00Z' },
    { id: 'a2', title: 'Restas', updatedAt: '2030-02-01T00:00:00Z' },
  ],
}));
vi.mock('../services/classroomService', () => ({
  obtenerAsignacionesProfesor: async () => [{ id: 'x1', title: 'Sumas', classroomId: 'c1', classroomName: 'Grupo 3A', submittedCount: 2, memberCount: 5 }],
  obtenerMisSalones: async () => [],
}));
import Inicio from './Inicio';

describe('Inicio del profesor', () => {
  it('saluda, ofrece crear actividad y muestra lo reciente y por calificar', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={qc}><MemoryRouter><Inicio /></MemoryRouter></QueryClientProvider>);
    expect(screen.getByRole('heading', { name: 'Hola, Rosa' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Crear actividad' })).toHaveAttribute('href', '/actividades/nueva');
    const restas = await screen.findByRole('link', { name: /Restas/ });
    expect(restas).toHaveAttribute('href', '/actividades/editar?actividad=a2');
    expect(await screen.findByText('2 de 5 entregaron')).toBeInTheDocument();
    expect(await screen.findByText('Aún no tienes grupos')).toBeInTheDocument();
  });
});
