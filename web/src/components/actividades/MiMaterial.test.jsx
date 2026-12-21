import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { renderConApp } from '../../test/envoltorio';

const media = vi.hoisted(() => ({ listarMaterial: vi.fn(), borrarMaterial: vi.fn(), subirMaterial: vi.fn() }));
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
