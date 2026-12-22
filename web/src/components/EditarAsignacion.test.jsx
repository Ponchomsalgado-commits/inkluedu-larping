import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { renderConApp } from '../test/envoltorio';

const asg = vi.hoisted(() => ({ obtenerAsignacion: vi.fn(), editarAsignacion: vi.fn() }));
const media = vi.hoisted(() => ({ listarMaterial: vi.fn() }));
vi.mock('../services/assignmentService', () => asg);
vi.mock('../services/mediaService', () => media);
import EditarAsignacion from './EditarAsignacion';

const detalle = {
  id: 'as1', title: 'Sumas', classroomId: 'c1', classroomName: 'Grupo 3A', templateType: 'seleccionar_objetivo',
  dueDate: '2030-01-15T18:00:00.000Z', allowLate: true, instructions: 'Lee antes',
  mediaKeys: ['k1'], media: [{ key: 'k1', name: 'guia.pdf', contentType: 'application/pdf', url: 'u' }], editedAt: null,
};

beforeEach(() => {
  asg.obtenerAsignacion.mockResolvedValue(detalle);
  asg.editarAsignacion.mockImplementation(async (_id, c) => ({ ...detalle, ...c, editedAt: '2026-12-20T10:00:00Z' }));
  media.listarMaterial.mockResolvedValue([
    { key: 'k1', name: 'guia.pdf', contentType: 'application/pdf', sizeBytes: 10 },
    { key: 'k2', name: 'foto.png', contentType: 'image/png', sizeBytes: 20 },
  ]);
});
afterEach(() => vi.clearAllMocks());

describe('EditarAsignacion', () => {
  it('carga lo publicado y guarda nueva fecha, material e instrucciones', async () => {
    const u = userEvent.setup();
    const onGuardado = vi.fn();
    renderConApp(<EditarAsignacion id="as1" onGuardado={onGuardado} onCancelar={vi.fn()} />);
    const fecha = await screen.findByLabelText('Entrega hasta');
    expect(fecha.value).toMatch(/^2030-01-1[45]T/);
    expect(screen.getByLabelText('Instrucciones para tus alumnos')).toHaveValue('Lee antes');

    await u.click(screen.getByRole('button', { name: 'En 1 semana' }));
    await u.click(screen.getByRole('button', { name: 'Quitar guia.pdf' }));
    await u.click(screen.getByRole('button', { name: '+ Agregar de mi material' }));
    await u.click(await screen.findByRole('button', { name: 'Agregar foto.png' }));
    expect(screen.queryByRole('button', { name: 'Agregar guia.pdf' })).toBeInTheDocument(); // se puede volver a agregar
    await u.clear(screen.getByLabelText('Instrucciones para tus alumnos'));
    await u.type(screen.getByLabelText('Instrucciones para tus alumnos'), 'Mira la foto');
    await u.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(asg.editarAsignacion).toHaveBeenCalledTimes(1));
    const [id, cambios] = asg.editarAsignacion.mock.calls[0];
    expect(id).toBe('as1');
    expect(cambios).toMatchObject({ allowLate: true, mediaKeys: ['k2'], instructions: 'Mira la foto' });
    const semana = new Date(); semana.setDate(semana.getDate() + 7); semana.setHours(18, 0, 0, 0);
    expect(new Date(cambios.dueDate).getTime()).toBe(semana.getTime());
    await waitFor(() => expect(onGuardado).toHaveBeenCalled());
  });

  it('puede quitar la fecha de entrega (dueDate null)', async () => {
    const u = userEvent.setup();
    renderConApp(<EditarAsignacion id="as1" onGuardado={vi.fn()} onCancelar={vi.fn()} />);
    await u.click(await screen.findByRole('switch', { name: 'Fecha de entrega obligatoria' }));
    await u.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(asg.editarAsignacion).toHaveBeenCalled());
    expect(asg.editarAsignacion.mock.calls[0][1]).toMatchObject({ dueDate: null, mediaKeys: ['k1'] });
  });

  it('rechaza cambiar a una fecha pasada', async () => {
    const u = userEvent.setup();
    renderConApp(<EditarAsignacion id="as1" onGuardado={vi.fn()} onCancelar={vi.fn()} />);
    const fecha = await screen.findByLabelText('Entrega hasta');
    await u.clear(fecha);
    await u.type(fecha, '2020-01-01T10:00');
    await u.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(screen.getByRole('alert')).toHaveTextContent('La fecha límite ya pasó');
    expect(asg.editarAsignacion).not.toHaveBeenCalled();
  });

  it('una actividad de solo material no muestra fecha y al guardar limpia la que tuviera', async () => {
    asg.obtenerAsignacion.mockResolvedValue({ ...detalle, templateType: null });
    const u = userEvent.setup();
    renderConApp(<EditarAsignacion id="as1" onGuardado={vi.fn()} onCancelar={vi.fn()} />);
    await screen.findByLabelText('Instrucciones para tus alumnos');
    expect(screen.queryByLabelText('Entrega hasta')).not.toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: 'Fecha de entrega obligatoria' })).not.toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent('solo material didáctico');
    await u.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(asg.editarAsignacion).toHaveBeenCalled());
    expect(asg.editarAsignacion.mock.calls[0][1].dueDate).toBeNull();
  });
});
