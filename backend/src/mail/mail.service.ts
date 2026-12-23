/** Un correo de texto plano. */
export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

/** Error controlado cuando no se pudo entregar el correo (proveedor caído, sin configurar, timeout…). */
export class MailUnavailableError extends Error {
  constructor(message = 'No se pudo enviar el correo') {
    super(message);
    this.name = 'MailUnavailableError';
  }
}

/** Contrato del envío de correo. Las implementaciones deben lanzar MailUnavailableError al fallar. */
export interface MailService {
  send(message: MailMessage): Promise<void>;
}

/** Token de inyección de MailService. */
export const MAIL_SERVICE = 'MAIL_SERVICE';
