import { validarEnlace } from './link';

describe('validarEnlace', () => {
  it('acepta http/https', () => {
    expect(validarEnlace('https://example.com/a?b=1')).toEqual({ url: 'https://example.com/a?b=1', host: 'example.com' });
    expect(validarEnlace(' http://x.org ')).toMatchObject({ host: 'x.org' });
  });
  it.each(['javascript:alert(1)', 'file:///etc/passwd', 'data:text/html,hola', 'ftp://x.com', 'no es url', '', 'https://', 'http:///'])(
    'rechaza %s',
    (u) => expect(validarEnlace(u)).toHaveProperty('error'),
  );
  it('rechaza más de 2000 caracteres', () => {
    expect(validarEnlace('https://a.com/' + 'x'.repeat(2000))).toHaveProperty('error');
  });
});
