import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fireEvent } from '@testing-library/react';
import SubirMaterial from './SubirMaterial';
import { MAX_BYTES, EXTENSIONES, tipoDeMaterial, urlSegura, validarArchivo } from './shared/materialUtils';

const archivo = (nombre, tam = 10, tipo = 'application/pdf') => {
  const f = new File(['x'], nombre, { type: tipo });
  Object.defineProperty(f, 'size', { value: tam });
  return f;
};

describe('SubirMaterial', () => {
  it('sube un archivo válido, muestra progreso y avisa onSubido', async () => {
    const subir = vi.fn(async (_f, { onProgress }) => { onProgress(50); return { key: 'k1', name: 'a.pdf' }; });
    const onSubido = vi.fn();
    render(<SubirMaterial subir={subir} onSubido={onSubido} />);
    await userEvent.setup().upload(screen.getByTestId('input-archivo'), archivo('a.pdf'));
    await waitFor(() => expect(onSubido).toHaveBeenCalledWith({ key: 'k1', name: 'a.pdf' }));
    expect(screen.getByText('Listo')).toBeInTheDocument();
  });

  it('rechaza más de 50 MB y formatos no permitidos sin llamar al servidor', async () => {
    const subir = vi.fn();
    render(<SubirMaterial subir={subir} />);
    const input = screen.getByTestId('input-archivo');
    fireEvent.change(input, { target: { files: [archivo('grande.mp4', MAX_BYTES + 1, 'video/mp4')] } });
    expect(screen.getByText(/el máximo es 50\.0 MB/)).toBeInTheDocument();
    fireEvent.change(input, { target: { files: [archivo('virus.exe', 10, 'application/x-msdownload')] } });
    expect(screen.getByText(/formato no permitido/)).toBeInTheDocument();
    expect(subir).not.toHaveBeenCalled();
  });

  it('acepta justo 50 MB', () => {
    expect(validarArchivo(archivo('v.mp4', MAX_BYTES))).toBeNull();
  });

  it('permite reintentar tras un error y quitar', async () => {
    const u = userEvent.setup();
    const subir = vi.fn()
      .mockRejectedValueOnce({ response: { status: 500, data: { title: 'x' } } })
      .mockResolvedValueOnce({ key: 'k2' });
    const onSubido = vi.fn();
    render(<SubirMaterial subir={subir} onSubido={onSubido} />);
    await u.upload(screen.getByTestId('input-archivo'), archivo('b.png', 10, 'image/png'));
    await u.click(await screen.findByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(onSubido).toHaveBeenCalledWith({ key: 'k2' }));
    expect(subir).toHaveBeenCalledTimes(2);
    await u.click(screen.getByRole('button', { name: /Quitar b\.png/ }));
    expect(screen.queryByText('b.png')).not.toBeInTheDocument();
  });

  it('soltar archivos (drag & drop) los sube', async () => {
    const subir = vi.fn(async () => ({ key: 'k3' }));
    const { container } = render(<SubirMaterial subir={subir} />);
    fireEvent.drop(container.querySelector('.zona-soltar'), { dataTransfer: { files: [archivo('c.mp3', 10, 'audio/mpeg')] } });
    await waitFor(() => expect(subir).toHaveBeenCalledTimes(1));
  });

  it('el botón de elegir es accesible por teclado', () => {
    render(<SubirMaterial subir={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Elegir archivos' })).toBeEnabled();
  });

  it('el accept solo incluye los formatos del contrato', () => {
    render(<SubirMaterial subir={vi.fn()} />);
    const acc = screen.getByTestId('input-archivo').getAttribute('accept');
    expect(acc).toContain('.docx');
    expect(acc).not.toMatch(/webm|ogg|pptx|xlsx/);
    expect(EXTENSIONES).toHaveLength(11);
    expect(screen.getByText(/para PowerPoint o Excel sube un PDF/)).toBeInTheDocument();
  });

  it('clasifica docx y enlaces y valida solo http/https', () => {
    expect(tipoDeMaterial({ contentType: 'text/html', name: 'Guia.docx' })).toBe('word');
    expect(tipoDeMaterial({ contentType: 'text/uri-list', name: 'x' })).toBe('enlace');
    expect(urlSegura('javascript:alert(1)')).toBeNull();
    expect(urlSegura('https://a.com')).toBe('https://a.com/');
  });

  it('añade un enlace válido y rechaza uno inválido', async () => {
    const u = userEvent.setup();
    const anadirEnlace = vi.fn(async () => ({ key: 'l1' }));
    const onSubido = vi.fn();
    render(<SubirMaterial subir={vi.fn()} anadirEnlace={anadirEnlace} onSubido={onSubido} />);
    await u.click(screen.getByRole('button', { name: 'Añadir enlace' }));
    await u.type(screen.getByLabelText(/Dirección/), 'ftp://x.com');
    await u.click(screen.getByRole('button', { name: 'Guardar enlace' }));
    expect(anadirEnlace).not.toHaveBeenCalled();
    await u.clear(screen.getByLabelText(/Dirección/));
    await u.type(screen.getByLabelText(/Dirección/), 'https://ejemplo.com');
    await u.type(screen.getByLabelText(/Nombre/), 'Ej');
    await u.click(screen.getByRole('button', { name: 'Guardar enlace' }));
    await waitFor(() => expect(onSubido).toHaveBeenCalledWith({ key: 'l1' }));
    expect(anadirEnlace).toHaveBeenCalledWith('https://ejemplo.com/', 'Ej');
  });
});
