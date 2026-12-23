import { loadConfig } from '../config';
import { ConsoleMailService, createMailService, InMemoryMailService, SmtpMailService, UnconfiguredMailService } from './mail.providers';
import { MailUnavailableError } from './mail.service';
import { plantillaRestablecer, plantillaVerificacion } from './mail.templates';
import { maskEmail } from '../users/users.service';

describe('createMailService', () => {
  const base = { JWT_SECRET: 'a'.repeat(16), JWT_REFRESH_SECRET: 'b'.repeat(16) };
  it('con MAIL_HOST usa SMTP en cualquier entorno', () => {
    expect(createMailService(loadConfig({ ...base, NODE_ENV: 'production', MAIL_HOST: 'smtp.x.com' } as any))).toBeInstanceOf(SmtpMailService);
  });
  it('sin MAIL_HOST: consola en dev, memoria en test, y en producción NO envía ni registra', async () => {
    expect(createMailService(loadConfig({ ...base, NODE_ENV: 'development' } as any))).toBeInstanceOf(ConsoleMailService);
    expect(createMailService(loadConfig({ ...base, NODE_ENV: 'test' } as any))).toBeInstanceOf(InMemoryMailService);
    const prod = createMailService(loadConfig({ ...base, NODE_ENV: 'production' } as any));
    expect(prod).toBeInstanceOf(UnconfiguredMailService);
    await expect(prod.send({ to: 'a@b.mx', subject: 's', text: 'código 123456' })).rejects.toBeInstanceOf(MailUnavailableError);
  });
  it('lee MAIL_PORT/MAIL_FROM y deduce TLS por el puerto 465', () => {
    const c = loadConfig({ ...base, MAIL_HOST: 'h', MAIL_PORT: '465', MAIL_FROM: 'Yo <y@x.com>' } as any);
    expect(c.mail).toMatchObject({ host: 'h', port: 465, secure: true, from: 'Yo <y@x.com>' });
    expect(loadConfig(base as any).mail).toMatchObject({ port: 587, secure: false });
  });
});

describe('InMemoryMailService', () => {
  it('guarda el correo, extrae el código y puede simular un fallo del proveedor', async () => {
    const m = new InMemoryMailService();
    await m.send(plantillaRestablecer('t@x.mx', '042517', 15));
    expect(m.lastCode('t@x.mx')).toBe('042517');
    expect(m.lastCode('otro@x.mx')).toBeUndefined();
    m.failNext = true;
    await expect(m.send(plantillaVerificacion('t@x.mx', '111111', 15))).rejects.toBeInstanceOf(MailUnavailableError);
    await expect(m.send(plantillaVerificacion('t@x.mx', '222222', 15))).resolves.toBeUndefined();
    expect(m.lastCode('t@x.mx')).toBe('222222');
  });
});

describe('SmtpMailService', () => {
  it('un fallo del transporte se convierte en MailUnavailableError sin filtrar el contenido', async () => {
    const svc = new SmtpMailService({ host: 'x', port: 587, from: 'a@b.c', secure: false });
    (svc as any).transport = { sendMail: async () => { throw Object.assign(new Error('boom 123456'), { code: 'ETIMEDOUT' }); } };
    await expect(svc.send({ to: 'a@b.mx', subject: 's', text: 't' })).rejects.toThrow('No se pudo enviar el correo');
  });
});

describe('maskEmail', () => {
  it('oculta casi todo el usuario y conserva el dominio', () => {
    expect(maskEmail('maria.lopez@gmail.com')).toBe('ma***@gmail.com');
    expect(maskEmail('a@x.com')).toBe('a***@x.com');
    expect(maskEmail('raro')).toBe('***');
  });
});
