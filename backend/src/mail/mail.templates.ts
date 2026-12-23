import { MailMessage } from './mail.service';

/** Minutos que dura un código (se muestra en el correo). */
export function plantillaVerificacion(to: string, code: string, minutos: number): MailMessage {
  return {
    to,
    subject: 'Tu código de Inkluedu para confirmar tu correo',
    text:
      `¡Hola!\n\n` +
      `Tu código para confirmar este correo de recuperación es: ${code}\n\n` +
      `Escríbelo en la app de Inkluedu. Vale ${minutos} minutos.\n\n` +
      `Si tú no lo pediste, puedes ignorar este mensaje; no pasará nada.\n\n` +
      `Equipo Inkluedu`,
  };
}

export function plantillaRestablecer(to: string, code: string, minutos: number): MailMessage {
  return {
    to,
    subject: 'Tu código de Inkluedu para crear una contraseña nueva',
    text:
      `¡Hola!\n\n` +
      `Tu código para crear una contraseña nueva es: ${code}\n\n` +
      `Escríbelo en la app de Inkluedu. Vale ${minutos} minutos.\n\n` +
      `Si tú no lo pediste, ignora este mensaje: tu contraseña sigue igual.\n` +
      `Nunca compartas este código con nadie.\n\n` +
      `Equipo Inkluedu`,
  };
}
