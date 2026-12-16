import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import Register from './Register';

const registrarse = vi.fn();
vi.mock('../auth/useAuth', () => ({ useAuth: () => ({ registrarse }) }));

function llenar(user, { nombre, apellidos }) {
  return (async () => {
    await user.type(screen.getByLabelText(/^Nombre\(s\)/), nombre);
    if (apellidos) await user.type(screen.getByLabelText(/^Apellidos/), apellidos);
    await user.type(screen.getByLabelText(/^Correo/), 'profe@demo.test');
    await user.type(screen.getByLabelText(/^Contraseña/), 'Demo12345');
  })();
}

describe('Register', () => {
  beforeEach(() => registrarse.mockReset());

  it('no deja registrar nombre o apellidos con números o caracteres especiales', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><Register /></MemoryRouter>);
    await llenar(user, { nombre: '123', apellidos: '456#' });

    expect(screen.getByLabelText(/^Nombre\(s\)/)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/^Apellidos/)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getAllByText(/Usa solo letras/)).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Crear cuenta' })).toBeDisabled();
    expect(registrarse).not.toHaveBeenCalled();
  });

  it('registra con nombre y apellidos válidos (acentos y ñ)', async () => {
    registrarse.mockResolvedValue();
    const user = userEvent.setup();
    render(<MemoryRouter><Register /></MemoryRouter>);
    await llenar(user, { nombre: 'María José', apellidos: 'Peña Núñez' });

    expect(screen.queryByText(/Usa solo letras/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect(registrarse).toHaveBeenCalledWith(expect.objectContaining({ name: 'María José', lastName: 'Peña Núñez' }));
  });
});
