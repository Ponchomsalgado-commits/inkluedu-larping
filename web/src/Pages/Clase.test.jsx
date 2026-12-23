import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';

const actualizarSalon = vi.fn();

vi.mock('../components/EditarAsignacion', () => ({
  default: ({ id, onGuardado }) => <button type="button" onClick={() => onGuardado({ id })}>Formulario de {id}</button>,
}));

vi.mock('../services/classroomService', () => ({
  obtenerMisSalones: async () => [{ id: 'c1', name: 'Grupo 3A', type: 'GRUPO', joinCode: 'ABC234', memberCount: 1 }],
  obtenerMiembros: async () => [],
  obtenerResumenBadges: async () => [],
  regenerarCodigo: vi.fn(),
  actualizarSalon: (...a) => actualizarSalon(...a),
  actualizarMiembro: vi.fn(),
  quitarMiembro: vi.fn(),
  obtenerProgreso: async () => ({
    assignments: [
      { id: 'a1', title: 'Sumas', dueDate: '2030-01-15T10:00:00Z' },
      { id: 'a2', title: 'Restas', dueDate: '2030-01-20T10:00:00Z' },
    ],
    students: [
      { studentId: 's1', name: 'Ana', lastName: 'Ávila', avatarId: null },
      { studentId: 's2', name: 'Beto', lastName: 'Bravo', avatarId: null },
      { studentId: 's3', name: 'Carla', lastName: 'Cruz', avatarId: null },
    ],
    cells: [
      { studentId: 's1', assignmentId: 'a1', estado: 'completado', score: 3, total: 4, late: false },
      { studentId: 's2', assignmentId: 'a1', estado: 'atrasado' },
      { studentId: 's3', assignmentId: 'a1', estado: 'pendiente' },
    ],
  }),
}));
vi.mock('../services/activityService', () => ({ obtenerMisActividades: async () => [], publicarActividad: vi.fn() }));
import Clase from './Clase';

describe('Tablero de avance', () => {
  it('cada actividad tiene «Editar», que abre el formulario y avisa al guardar', async () => {
    const user = userEvent.setup();
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/grupos/c1']}>
          <Routes><Route path="/grupos/:id" element={<Clase />} /></Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await user.click(await screen.findByRole('tab', { name: 'Calificación' }));
    await user.click(await screen.findByRole('button', { name: 'Editar Restas' }));
    await user.click(screen.getByRole('button', { name: 'Formulario de a2' }));
    expect(await screen.findByText('Se guardaron los cambios de «Restas». Tus alumnos verán un aviso.')).toHaveAttribute('role', 'status');
  });

  it('muestra chips con icono y texto, no solo color', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/grupos/c1']}>
          <Routes><Route path="/grupos/:id" element={<Clase />} /></Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await (await screen.findByRole('tab', { name: 'Calificación' })).click();
    const tabla = await screen.findByRole('table');
    const fila = (n) => within(tabla).getByRole('row', { name: new RegExp(n) });
    expect(within(tabla).getByRole('rowheader', { name: /Ávila, Ana/ })).toBeInTheDocument();
    expect(fila('Ana').querySelector('.chip-ok')).toHaveTextContent('Completado');
    expect(fila('Beto').querySelector('.chip-aviso')).toHaveTextContent('Atrasado');
    expect(fila('Carla').querySelector('.chip-neutro')).toHaveTextContent('Pendiente');
  });

  it('filtra actividades con Filtrar y muestra solo las marcadas', async () => {
    const user = userEvent.setup();
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/grupos/c1']}>
          <Routes><Route path="/grupos/:id" element={<Clase />} /></Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await user.click(await screen.findByRole('tab', { name: 'Calificación' }));
    const tabla = await screen.findByRole('table');
    expect(within(tabla).getAllByRole('columnheader')).toHaveLength(3);

    await user.click(screen.getByRole('button', { name: 'Filtrar' }));
    await user.click(screen.getByRole('checkbox', { name: 'Restas' }));
    expect(within(tabla).getAllByRole('columnheader')).toHaveLength(2);
    expect(within(tabla).queryByRole('columnheader', { name: /Restas/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Filtrar (1/2)' })).toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: 'Sumas' }));
    expect(screen.getByText('Ninguna actividad seleccionada')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mostrar todas' }));
    expect(within(await screen.findByRole('table')).getAllByRole('columnheader')).toHaveLength(3);
  });
});

describe('Ajustes del salón', () => {
  const montar = () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/grupos/c1?tab=ajustes']}>
          <Routes><Route path="/grupos/:id" element={<Clase />} /></Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  };
  beforeEach(() => actualizarSalon.mockReset());

  it('el switch del correo del profesor guarda al instante con PATCH', async () => {
    actualizarSalon.mockResolvedValue({});
    montar();
    const sw = await screen.findByRole('switch', { name: /Mostrar mi correo a los alumnos/ });
    expect(sw).not.toBeChecked();
    await userEvent.setup().click(sw);
    expect(actualizarSalon).toHaveBeenCalledWith('c1', { showTeacherEmail: true });
  });

  it('si falla el guardado, el switch se revierte y se avisa', async () => {
    actualizarSalon.mockRejectedValueOnce({ response: { status: 500, data: {} } });
    montar();
    const sw = await screen.findByRole('switch', { name: /Mostrar mi correo a los alumnos/ });
    await userEvent.setup().click(sw);
    expect(await screen.findByText(/No se pudo guardar el cambio/)).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: /Mostrar mi correo/ })).not.toBeChecked();
  });
});
