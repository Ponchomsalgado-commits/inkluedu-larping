import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';

const miembros = [
  { studentId: 's2', name: 'Luis', lastName: 'Pérez', avatarId: null, joinedAt: '2030-01-01T00:00:00Z' },
  { studentId: 's1', name: 'Ana', lastName: 'Ávila', email: 'ana@correo.mx', avatarId: null, joinedAt: '2030-01-01T00:00:00Z' },
  { studentId: 's3', name: 'Zoe', lastName: null, avatarId: null, joinedAt: '2030-01-01T00:00:00Z' },
];
const actualizarMiembro = vi.fn();
vi.mock('../services/classroomService', () => ({
  obtenerMiembros: async () => miembros,
  quitarMiembro: vi.fn(),
  actualizarMiembro: (...a) => actualizarMiembro(...a),
}));
import ListaAlumnos from './ListaAlumnos';

describe('ListaAlumnos', () => {
  beforeEach(() => actualizarMiembro.mockReset());

  it('muestra «Apellidos, Nombre» ordenado por apellido y la pista «Falta apellido»', async () => {
    render(<ListaAlumnos salonId="c1" />);
    const items = await screen.findAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Ávila, Ana');
    expect(items[1]).toHaveTextContent('Pérez, Luis');
    expect(items[2]).toHaveTextContent('Zoe');
    expect(within(items[2]).getByText(/Falta apellido/)).toBeInTheDocument();
    expect(within(items[2]).getByRole('button', { name: /Completar nombre de Zoe/ })).toBeInTheDocument();
  });

  it('muestra el correo del alumno con mailto y botón de copiar', async () => {
    render(<ListaAlumnos salonId="c1" />);
    const link = await screen.findByRole('link', { name: 'ana@correo.mx' });
    expect(link).toHaveAttribute('href', 'mailto:ana@correo.mx');
    expect(screen.getByRole('button', { name: /Copiar correo de Ana/ })).toBeInTheDocument();
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('corrige nombre y apellidos con PATCH y recarga', async () => {
    const user = userEvent.setup();
    actualizarMiembro.mockResolvedValue({});
    render(<ListaAlumnos salonId="c1" />);
    await user.click(await screen.findByRole('button', { name: /Completar nombre de Zoe/ }));
    const ape = screen.getByLabelText('Apellidos');
    await user.type(ape, ' Ruiz ');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(actualizarMiembro).toHaveBeenCalledWith('c1', 's3', { name: 'Zoe', lastName: 'Ruiz' });
  });

  it('no guarda si falta un dato y avisa en lenguaje simple', async () => {
    const user = userEvent.setup();
    render(<ListaAlumnos salonId="c1" />);
    await user.click(await screen.findByRole('button', { name: /Completar nombre de Zoe/ }));
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(screen.getByText('Escribe los apellidos.')).toBeInTheDocument();
    expect(actualizarMiembro).not.toHaveBeenCalled();
  });
});
