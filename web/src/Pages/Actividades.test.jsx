import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { renderConApp } from '../test/envoltorio';

const plantilla = { id: 't1', type: 'seleccionar_objetivo', skin: 'rana_nenufar', displayName: 'Rana y nenúfar', schemaJson: {} };
let activas;
let archivadas;
const svc = vi.hoisted(() => ({
  obtenerMisActividades: vi.fn(),
  archivarActividad: vi.fn(),
  restaurarActividad: vi.fn(),
  duplicarActividad: vi.fn(),
  obtenerPlantillas: vi.fn(),
  obtenerActividad: vi.fn(),
  publicarActividad: vi.fn(),
}));
vi.mock('../services/activityService', () => svc);
vi.mock('../services/classroomService', () => ({ obtenerMisSalones: async () => [], obtenerProgreso: vi.fn() }));
vi.mock('../services/mediaService', () => ({ listarMaterial: async () => [], subirMaterial: vi.fn() }));
import Actividades from './Actividades';

const act = (id, title, extra = {}) => ({ id, title, template: plantilla, mediaCount: 0, updatedAt: '2030-01-01T00:00:00Z', questionCount: 3, assignedCount: 0, thumbnailUrl: null, archivedAt: null, ...extra });

beforeEach(() => {
  activas = [act('a1', 'Sumas con la rana', { assignedCount: 2 }), act('a2', 'Lectura: la tortuga', { template: null, questionCount: 0 })];
  archivadas = [];
  svc.obtenerMisActividades.mockImplementation(async ({ archivadas: ar } = {}) => (ar ? archivadas : activas));
  svc.archivarActividad.mockImplementation(async (id) => {
    const a = activas.find((x) => x.id === id);
    activas = activas.filter((x) => x.id !== id);
    archivadas = [...archivadas, { ...a, archivedAt: '2030-02-01T00:00:00Z' }];
  });
  svc.restaurarActividad.mockImplementation(async (id) => {
    const a = archivadas.find((x) => x.id === id);
    archivadas = archivadas.filter((x) => x.id !== id);
    activas = [...activas, { ...a, archivedAt: null }];
  });
  svc.duplicarActividad.mockImplementation(async (id) => {
    const a = activas.find((x) => x.id === id);
    const copia = { ...a, id: 'a9', title: `Copia de ${a.title}` };
    activas = [...activas, copia];
    return copia;
  });
  svc.obtenerPlantillas.mockResolvedValue([plantilla]);
});
afterEach(() => vi.clearAllMocks());

const abrir = () => renderConApp(<Actividades />, { ruta: '/actividades', path: '/actividades' });

describe('Biblioteca de actividades', () => {
  it('muestra tarjetas con plantilla, preguntas y salones asignados', async () => {
    abrir();
    const tarjetas = await screen.findAllByTestId('tarjeta-actividad');
    expect(tarjetas).toHaveLength(2);
    expect(within(tarjetas[0]).getByRole('heading', { name: 'Sumas con la rana' })).toBeInTheDocument();
    expect(within(tarjetas[0]).getByText(/Rana y nenúfar · 3 preguntas/)).toBeInTheDocument();
    expect(within(tarjetas[0]).getByText(/Asignada en 2 salones/)).toBeInTheDocument();
    expect(within(tarjetas[1]).getByText(/Solo material · Solo material/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Crear actividad' })).toHaveAttribute('href', '/actividades/nueva');
  });

  it('busca sin distinguir acentos y filtra por tipo', async () => {
    const u = userEvent.setup();
    abrir();
    await screen.findAllByTestId('tarjeta-actividad');
    await u.type(screen.getByRole('searchbox', { name: 'Buscar actividades' }), 'TORTUGA');
    expect(screen.getAllByTestId('tarjeta-actividad')).toHaveLength(1);
    await u.clear(screen.getByRole('searchbox'));
    await u.click(screen.getByRole('button', { name: 'Con minijuego' }));
    expect(screen.getAllByTestId('tarjeta-actividad')).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Sumas con la rana' })).toBeInTheDocument();
    await u.type(screen.getByRole('searchbox'), 'zzz');
    expect(screen.getByText('Nada coincide con tu búsqueda')).toBeInTheDocument();
  });

  it('borrar pide confirmación, archiva y permite Deshacer', async () => {
    const u = userEvent.setup();
    abrir();
    const t = (await screen.findAllByTestId('tarjeta-actividad'))[0];
    await u.click(within(t).getByRole('button', { name: 'Más acciones de Sumas con la rana' }));
    await u.click(screen.getByRole('menuitem', { name: 'Borrar' }));
    expect(screen.getByRole('heading', { name: '¿Borrar esta actividad?' })).toBeInTheDocument();
    expect(svc.archivarActividad).not.toHaveBeenCalled();
    await u.click(screen.getByRole('button', { name: 'Borrar' }));
    await waitFor(() => expect(svc.archivarActividad).toHaveBeenCalledWith('a1'));
    await waitFor(() => expect(screen.getAllByTestId('tarjeta-actividad')).toHaveLength(1));
    const deshacer = await screen.findByRole('button', { name: 'Deshacer' });
    await u.click(deshacer);
    await waitFor(() => expect(svc.restaurarActividad).toHaveBeenCalledWith('a1'));
    await waitFor(() => expect(screen.getAllByTestId('tarjeta-actividad')).toHaveLength(2));
  });

  it('en Archivadas permite Restaurar', async () => {
    archivadas = [act('a3', 'Vieja', { archivedAt: '2030-02-01T00:00:00Z' })];
    const u = userEvent.setup();
    abrir();
    await screen.findAllByTestId('tarjeta-actividad');
    await u.click(screen.getByRole('button', { name: 'Archivadas' }));
    const t = await screen.findByText('Vieja');
    expect(t).toBeInTheDocument();
    await u.click(screen.getByRole('button', { name: 'Restaurar' }));
    await waitFor(() => expect(svc.restaurarActividad).toHaveBeenCalledWith('a3'));
  });

  it('duplicar crea la copia y la muestra', async () => {
    const u = userEvent.setup();
    abrir();
    const t = (await screen.findAllByTestId('tarjeta-actividad'))[0];
    await u.click(within(t).getByRole('button', { name: /Más acciones de Sumas/ }));
    await u.click(screen.getByRole('menuitem', { name: 'Duplicar' }));
    await waitFor(() => expect(svc.duplicarActividad).toHaveBeenCalledWith('a1'));
    expect(await screen.findByText('Copia de Sumas con la rana', { selector: 'h3' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Se creó «Copia de Sumas con la rana»');
  });

  it('el menú ⋯ se cierra con Escape y devuelve el foco', async () => {
    const u = userEvent.setup();
    abrir();
    const t = (await screen.findAllByTestId('tarjeta-actividad'))[0];
    const boton = within(t).getByRole('button', { name: /Más acciones/ });
    await u.click(boton);
    expect(screen.getByRole('menu')).toBeInTheDocument();
    await u.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(boton).toHaveFocus();
  });

  it('vista previa abre un diálogo con la actividad sin guardar nada', async () => {
    svc.obtenerActividad.mockResolvedValue({ id: 'a1', title: 'Sumas con la rana', templateId: 't1', contentJson: { preguntas: [{ id: 'q1', pregunta: '¿2+2?', opciones: [{ id: 0, texto: '4', correcta: true }, { id: 1, texto: '5', correcta: false }] }] }, settings: {}, media: [] });
    const u = userEvent.setup();
    abrir();
    const t = (await screen.findAllByTestId('tarjeta-actividad'))[0];
    await u.click(within(t).getByRole('button', { name: 'Vista previa de Sumas con la rana' }));
    expect(await screen.findByText(/¿2\+2\?/)).toBeInTheDocument();
    expect(svc.archivarActividad).not.toHaveBeenCalled();
  });

  it('muestra un error con Reintentar si falla la carga', async () => {
    svc.obtenerMisActividades.mockRejectedValueOnce({ response: { status: 500, data: {} } });
    const u = userEvent.setup();
    abrir();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    await u.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findAllByTestId('tarjeta-actividad')).toHaveLength(2);
  });
});
