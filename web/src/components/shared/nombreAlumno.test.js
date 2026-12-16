import { faltaApellido, nombreLista, nombreNatural, ordenarAlumnos, soloLetras, validarNombreAlumno } from './nombreAlumno';

describe('nombreAlumno', () => {
  it('soloLetras acepta letras con acentos, ñ y espacios, y rechaza números y caracteres especiales', () => {
    for (const ok of ['Ana', 'María José', 'Peña Núñez', 'Güereca', '  Luis  ', '']) expect(soloLetras(ok)).toBe(true);
    for (const mal of ['123', 'Ana2', 'Ana!', 'José_Luis', 'O@Connor', 'Ana.', '😀', 'Ana-María']) expect(soloLetras(mal)).toBe(false);
  });

  it('muestra «Apellidos, Nombre» y solo el nombre si falta el apellido', () => {
    expect(nombreLista({ name: 'Ana María', lastName: 'García López' })).toBe('García López, Ana María');
    expect(nombreLista({ name: 'Beto', lastName: null })).toBe('Beto');
    expect(faltaApellido({ name: 'Beto', lastName: '  ' })).toBe(true);
    expect(nombreNatural({ name: 'Ana', lastName: 'Díaz' })).toBe('Ana Díaz');
  });

  it('ordena por apellido y luego nombre, con los sin apellido al final y sin mutar', () => {
    const lista = [
      { name: 'Zoe', lastName: null },
      { name: 'Luis', lastName: 'Pérez' },
      { name: 'Ana', lastName: 'Ávila' },
      { name: 'Carla', lastName: 'Pérez' },
    ];
    const r = ordenarAlumnos(lista);
    expect(r.map(nombreLista)).toEqual(['Ávila, Ana', 'Pérez, Carla', 'Pérez, Luis', 'Zoe']);
    expect(lista[0].name).toBe('Zoe');
  });

  it('valida nombre y apellidos obligatorios y recorta espacios', () => {
    expect(validarNombreAlumno({ name: ' ', lastName: '' }).errores).toEqual({ name: 'Escribe el nombre.', lastName: 'Escribe los apellidos.' });
    const v = validarNombreAlumno({ name: ' Ana ', lastName: ' Díaz ' });
    expect(v.ok).toBe(true);
    expect(v.valores).toEqual({ name: 'Ana', lastName: 'Díaz' });
    expect(validarNombreAlumno({ name: 'x'.repeat(121), lastName: 'a' }).ok).toBe(false);
  });
});
