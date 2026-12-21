import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { renderConApp } from '../../test/envoltorio';

const svc = vi.hoisted(() => ({ obtenerMisActividades: vi.fn(), obtenerPlantillas: vi.fn(), obtenerActividad: vi.fn(), publicarActividad: vi.fn() }));
const bulk = vi.hoisted(() => vi.fn());
vi.mock('../../services/activityService', () => svc);
vi.mock('../../services/assignmentService', () => ({ publicarEnVarios: bulk }));
vi.mock('../../services/classroomService', () => ({
  obtenerMisSalones: async () => [
    { id: 'c1', name: 'Grupo 3A', type: 'GRUPO', memberCount: 2 },
    { id: 'c2', name: 'Grupo 3B', type: 'GRUPO', memberCount: 1 },
    { id: 'c3', name: 'Tutoría Ana', type: 'INDIVIDUAL', memberCount: 1 },
  ],
}));
import AsignarActividad from './AsignarActividad';
import PublicarEnSalon from '../PublicarEnSalon';

const lista = [
  { id: 'a1', title: 'Sumas', template: null, questionCount: 0 },
  { id: 'a2', title: 'Restas', template: null, questionCount: 0 },
];
const manana = () => { const d = new Date(Date.now() + 864e5); d.setHours(18, 0, 0, 0); return d; };

beforeEach(() => {
  svc.obtenerMisActividades.mockResolvedValue(lista);
  bulk.mockImplementation(async ({ classroomIds }) => classroomIds.map((classroomId) => ({ id: `n-${classroomId}`, classroomId })));
});
afterEach(() => vi.clearAllMocks());

describe('AsignarActividad', () => {
  it('valida actividad, salón y fecha antes de enviar', async () => {
    const u = userEvent.setup();
    renderConApp(<AsignarActividad />);
    await screen.findByRole('button', { name: /^Sumas/ });
    await u.click(screen.getByRole('button', { name: 'Publicar' }));
    const aviso = screen.getByRole('alert');
    expect(aviso).toHaveTextContent('Elige al menos una actividad.');
    expect(aviso).toHaveTextContent('Elige al menos un salón.');
    expect(aviso).toHaveTextContent('Elige la fecha límite.');
    expect(bulk).not.toHaveBeenCalled();
  });

  it('rechaza una fecha pasada', async () => {
    const u = userEvent.setup();
    renderConApp(<AsignarActividad actividadesIniciales={['a1']} />);
    await u.click(await screen.findByRole('checkbox', { name: /Grupo 3A/ }));
    await u.type(screen.getByLabelText('Entrega hasta'), '2020-01-01T10:00');
    await u.click(screen.getByRole('button', { name: 'Publicar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('La fecha límite ya pasó');
    expect(bulk).not.toHaveBeenCalled();
  });

  it('ofrece atajos de fecha de mañana a 3 semanas', async () => {
    const u = userEvent.setup();
    renderConApp(<AsignarActividad actividadesIniciales={['a1']} />);
    const grupo = await screen.findByRole('group', { name: 'Atajos de fecha' });
    const textos = [...grupo.querySelectorAll('button')].map((b) => b.textContent);
    expect(textos).toEqual(['Mañana', 'Pasado mañana', 'En 3 días', 'En 1 semana', 'En 2 semanas', 'En 3 semanas']);
    await u.click(screen.getByRole('button', { name: 'En 2 semanas' }));
    const esperado = manana();
    esperado.setDate(esperado.getDate() + 13);
    expect(new Date(screen.getByLabelText('Entrega hasta').value).getTime()).toBe(esperado.getTime());
    expect(screen.getByRole('button', { name: 'En 2 semanas' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('sin fecha de entrega obligatoria publica con dueDate null', async () => {
    const u = userEvent.setup();
    renderConApp(<AsignarActividad actividadesIniciales={['a1']} />);
    await u.click(await screen.findByRole('checkbox', { name: /Grupo 3A/ }));
    const interruptor = screen.getByRole('switch', { name: 'Fecha de entrega obligatoria' });
    expect(interruptor).toBeChecked();
    await u.click(interruptor);
    expect(screen.queryByLabelText('Entrega hasta')).not.toBeInTheDocument();
    await u.click(screen.getByRole('button', { name: 'Publicar' }));
    await waitFor(() => expect(bulk).toHaveBeenCalledTimes(1));
    expect(bulk.mock.calls[0][0]).toMatchObject({ activityId: 'a1', classroomIds: ['c1'], dueDate: null });
  });

  it('publica una actividad preseleccionada en los salones elegidos con POST bulk', async () => {
    const u = userEvent.setup();
    const onTerminado = vi.fn();
    renderConApp(<AsignarActividad actividadesIniciales={['a1']} onTerminado={onTerminado} />);
    await u.click(await screen.findByRole('checkbox', { name: /Grupo 3A/ }));
    await u.click(screen.getByRole('checkbox', { name: /Tutoría Ana/ }));
    await u.click(screen.getByRole('button', { name: 'Mañana' }));
    await u.click(screen.getByRole('checkbox', { name: /Permitir entregas tardías/ }));
    await u.click(screen.getByRole('button', { name: 'Publicar' }));
    await waitFor(() => expect(bulk).toHaveBeenCalledTimes(1));
    const args = bulk.mock.calls[0][0];
    expect(args).toMatchObject({ activityId: 'a1', classroomIds: ['c1', 'c3'], allowLate: false });
    expect(new Date(args.dueDate).getTime()).toBe(manana().getTime());
    expect(await screen.findByRole('status')).toHaveTextContent('Publicada en 2 salones.');
    await u.click(screen.getByRole('button', { name: 'Listo' }));
    expect(onTerminado).toHaveBeenCalled();
  });

  it('con varias actividades hace una petición por actividad y avisa los fallos', async () => {
    bulk.mockImplementation(async ({ activityId, classroomIds }) => {
      if (activityId === 'a2') throw { response: { status: 404, data: { title: 'x' } } };
      return classroomIds.map((classroomId) => ({ id: 'n', classroomId }));
    });
    const u = userEvent.setup();
    renderConApp(<AsignarActividad />);
    await u.click(await screen.findByRole('button', { name: /^Sumas/ }));
    await u.click(screen.getByRole('button', { name: /^Restas/ }));
    await u.click(screen.getByRole('checkbox', { name: 'Todos mis salones' }));
    await u.click(screen.getByRole('button', { name: 'Mañana' }));
    await u.click(screen.getByRole('button', { name: 'Publicar 2 actividades' }));
    await waitFor(() => expect(bulk).toHaveBeenCalledTimes(2));
    expect(bulk.mock.calls[0][0].classroomIds).toEqual(['c1', 'c2', 'c3']);
    expect(await screen.findByRole('status')).toHaveTextContent('Publicada en 3 salones.');
    expect(screen.getByRole('alert')).toHaveTextContent('Una actividad no se pudo publicar');
    expect(screen.getByRole('button', { name: 'Reintentar las que fallaron' })).toBeInTheDocument();
  });

  it('PublicarEnSalon bloquea el salón recibido en la prop id', async () => {
    const u = userEvent.setup();
    renderConApp(<PublicarEnSalon id="c2" />);
    const salon = await screen.findByRole('checkbox', { name: /Grupo 3B/ });
    expect(salon).toBeChecked();
    expect(salon).toBeDisabled();
    expect(screen.queryByRole('checkbox', { name: /Grupo 3A/ })).not.toBeInTheDocument();
    await u.click(screen.getByRole('button', { name: /^Sumas/ }));
    await u.click(screen.getByRole('button', { name: 'En 1 semana' }));
    await u.click(screen.getByRole('button', { name: 'Publicar' }));
    await waitFor(() => expect(bulk).toHaveBeenCalledWith(expect.objectContaining({ activityId: 'a1', classroomIds: ['c2'] })));
  });
});
