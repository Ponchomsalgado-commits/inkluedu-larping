import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { renderConApp } from '../../test/envoltorio';

const media = vi.hoisted(() => ({ listarMaterial: vi.fn(), borrarMaterial: vi.fn(), renombrarMaterial: vi.fn(), subirMaterial: vi.fn(), anadirEnlace: vi.fn() }));
vi.mock('../../services/mediaService', () => media);
import MiMaterial from './MiMaterial';

const archivos = [
  { key: 'k1', name: 'guia.pdf', contentType: 'application/pdf', sizeBytes: 2048, url: 'http://x/1' },
  { key: 'k2', name: 'foto.png', contentType: 'image/png', sizeBytes: 1024, url: 'http://x/2' },
];

beforeEach(() => {
  media.listarMaterial.mockResolvedValue(archivos);
  media.borrarMaterial.mockResolvedValue(undefined);
});
afterEach(() => vi.clearAllMocks());

describe('MiMaterial: eliminar', () => {
  it('pide confirmar y quita el archivo de la lista', async () => {
    const u = userEvent.setup();
    renderConApp(<MiMaterial />);
    await u.click(await screen.findByRole('button', { name: 'Eliminar guia.pdf' }));
    expect(screen.getByText(/Las actividades que ya lo usan lo conservan/)).toBeInTheDocument();
    media.listarMaterial.mockResolvedValue([archivos[1]]);
    await u.click(screen.getByRole('button', { name: 'Eliminar' }));
    await waitFor(() => expect(media.borrarMaterial).toHaveBeenCalledWith('k1'));
    expect(await screen.findByRole('status')).toHaveTextContent('Se eliminó «guia.pdf» de tu material.');
    await waitFor(() => expect(screen.queryByText('guia.pdf')).not.toBeInTheDocument());
    expect(screen.getByText('foto.png')).toBeInTheDocument();
  });

  it('cancelar no elimina nada', async () => {
    const u = userEvent.setup();
    renderConApp(<MiMaterial />);
    await u.click(await screen.findByRole('button', { name: 'Eliminar foto.png' }));
    await u.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(media.borrarMaterial).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Eliminar foto.png' })).toBeInTheDocument();
  });
});

describe('MiMaterial: renombrar', () => {
  it('propone el nombre sin extensión y guarda el nuevo', async () => {
    media.renombrarMaterial.mockImplementation(async (key, name) => ({ ...archivos[0], key, name: `${name}.pdf` }));
    const u = userEvent.setup();
    renderConApp(<MiMaterial />);
    await u.click(await screen.findByRole('button', { name: 'Renombrar guia.pdf' }));
    const campo = screen.getByLabelText('Nuevo nombre');
    expect(campo).toHaveValue('guia');
    await u.clear(campo);
    await u.type(campo, 'Guía del tema 2');
    media.listarMaterial.mockResolvedValue([{ ...archivos[0], name: 'Guía del tema 2.pdf' }, archivos[1]]);
    await u.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(media.renombrarMaterial).toHaveBeenCalledWith('k1', 'Guía del tema 2'));
    expect(await screen.findByRole('status')).toHaveTextContent('Ahora se llama «Guía del tema 2.pdf» en todas tus actividades.');
    expect(screen.getByText('Guía del tema 2.pdf')).toBeInTheDocument();
  });

  it('no deja guardar un nombre vacío', async () => {
    const u = userEvent.setup();
    renderConApp(<MiMaterial />);
    await u.click(await screen.findByRole('button', { name: 'Renombrar foto.png' }));
    await u.clear(screen.getByLabelText('Nuevo nombre'));
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
    expect(media.renombrarMaterial).not.toHaveBeenCalled();
  });
});
