import { Logger } from '@nestjs/common';
import { AppConfig } from '../config';
import { MailMessage, MailService, MailUnavailableError } from './mail.service';

/** Pruebas: guarda los correos en memoria (`outbox`); nunca envía nada real. */
export class InMemoryMailService implements MailService {
  readonly outbox: MailMessage[] = [];
  /** Para simular un proveedor caído en las pruebas. */
  failNext = false;

  async send(message: MailMessage) {
    if (this.failNext) {
      this.failNext = false;
      throw new MailUnavailableError('Proveedor simulado caído');
    }
    this.outbox.push(message);
  }

  /** Último código de 6 dígitos enviado a ese correo (para las pruebas). */
  lastCode(to: string): string | undefined {
    const last = [...this.outbox].reverse().find((m) => m.to === to);
    return last?.text.match(/\b(\d{6})\b/)?.[1];
  }
}

/** Desarrollo: imprime el correo (con el código) en la consola del backend. */
export class ConsoleMailService implements MailService {
  private readonly log = new Logger('Mail');
  async send(message: MailMessage) {
    this.log.log(`Correo (solo consola, no se envía) a ${message.to}\n${message.subject}\n${message.text}`);
  }
}

/** Producción sin MAIL_HOST: no envía y NO registra el contenido (puede traer un código). */
export class UnconfiguredMailService implements MailService {
  private readonly log = new Logger('Mail');
  async send(): Promise<void> {
    this.log.warn('MAIL_HOST no está configurado: no se envió el correo');
    throw new MailUnavailableError('Correo sin configurar');
  }
}

/** Mínimo de nodemailer que usamos (se carga bajo demanda para no exigirlo si no hay SMTP). */
interface Transport {
  sendMail(m: { from: string; to: string; subject: string; text: string }): Promise<unknown>;
}

/** SMTP real vía nodemailer (Resend, SendGrid, Gmail, etc.). Configurable por MAIL_*. */
export class SmtpMailService implements MailService {
  private readonly log = new Logger('Mail');
  private transport?: Transport;
  constructor(private readonly cfg: AppConfig['mail']) {}

  private getTransport(): Transport {
    if (!this.transport) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const nodemailer = require('nodemailer');
      this.transport = nodemailer.createTransport({
        host: this.cfg.host,
        port: this.cfg.port,
        secure: this.cfg.secure,
        auth: this.cfg.user ? { user: this.cfg.user, pass: this.cfg.pass } : undefined,
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 15_000,
      });
    }
    return this.transport!;
  }

  async send(message: MailMessage) {
    try {
      await this.getTransport().sendMail({ from: this.cfg.from, ...message });
    } catch (e: any) {
      // Sin el destinatario ni el cuerpo en el log: es un dato personal y puede llevar un código.
      this.log.error(`Fallo al enviar correo por SMTP: ${e?.code ?? e?.message ?? 'desconocido'}`);
      throw new MailUnavailableError();
    }
  }
}

/** Elige la implementación según el entorno. */
export function createMailService(cfg: AppConfig): MailService {
  if (cfg.mail.host) return new SmtpMailService(cfg.mail);
  if (cfg.nodeEnv === 'production') return new UnconfiguredMailService();
  if (cfg.nodeEnv === 'test') return new InMemoryMailService();
  return new ConsoleMailService();
}
