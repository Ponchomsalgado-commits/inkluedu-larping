import { fireEvent, render, screen } from '@testing-library/react';
import Avatar from './Avatar';
import { API_URL } from '../services/apiClient';

describe('Avatar', () => {
  it('muestra la foto del catálogo con la URL de la API', () => {
    const { container } = render(<Avatar id="avatar-01" nombre="Ana" />);
    const img = container.querySelector('img');
    expect(img).toHaveAttribute('src', `${API_URL}/profile/assets/avatar-01`);
    expect(img).toHaveAttribute('alt', '');
  });

  it('si la imagen falla, muestra la inicial del nombre', () => {
    const { container } = render(<Avatar id="avatar-01" nombre="beto" />);
    fireEvent.error(container.querySelector('img'));
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('B')).toBeInTheDocument();
  });

  it('sin id muestra la inicial, o ? si no hay nombre', () => {
    const { container, rerender } = render(<Avatar id={null} nombre="Carla" />);
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('C')).toBeInTheDocument();
    rerender(<Avatar id={null} />);
    expect(screen.getByText('?')).toBeInTheDocument();
  });
});
