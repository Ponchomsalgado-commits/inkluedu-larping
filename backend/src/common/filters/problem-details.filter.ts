import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';

const SLUGS: Record<number, [string, string, string]> = {
  400: ['validacion', 'Datos inválidos', 'VALIDATION_ERROR'],
  401: ['no-autenticado', 'No autenticado', 'UNAUTHORIZED'],
  403: ['prohibido', 'Prohibido', 'FORBIDDEN'],
  404: ['no-encontrado', 'No encontrado', 'NOT_FOUND'],
  409: ['conflicto', 'Conflicto', 'CONFLICT'],
  413: ['archivo-grande', 'Archivo demasiado grande', 'PAYLOAD_TOO_LARGE'],
  415: ['tipo-no-soportado', 'Tipo no soportado', 'UNSUPPORTED_MEDIA_TYPE'],
  429: ['demasiadas-peticiones', 'Demasiadas peticiones', 'TOO_MANY_REQUESTS'],
  500: ['interno', 'Error interno', 'INTERNAL_ERROR'],
  503: ['no-disponible', 'Servicio no disponible', 'SERVICE_UNAVAILABLE'],
};

/** Filtro global: todo error sale como application/problem+json (RFC 9457). */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errors');

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    let status = 500;
    let title: string | undefined;
    let detail: string | undefined;
    let code: string | undefined;
    let errors: { field: string; message: string }[] = [];

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        detail = body;
      } else if (body && typeof body === 'object') {
        const b = body as Record<string, any>;
        title = b.title;
        code = b.code;
        errors = Array.isArray(b.errors) ? b.errors : [];
        if (typeof b.detail === 'string') detail = b.detail;
        else if (typeof b.message === 'string') detail = b.message;
        else if (Array.isArray(b.message)) detail = b.message.join('; ');
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        status = 409;
        detail = 'Ya existe un registro con esos datos';
      } else if (exception.code === 'P2025') {
        status = 404;
        detail = 'Recurso no encontrado';
      } else if (exception.code === 'P2003' || exception.code === 'P2004') {
        status = 409;
        detail = 'Operación no permitida por restricciones de datos';
      } else {
        this.logger.error(`Prisma ${exception.code}: ${exception.message}`);
      }
    } else {
      this.logger.error(exception instanceof Error ? (exception.stack ?? exception.message) : String(exception));
    }

    const [slug, defTitle, defCode] = SLUGS[status] ?? SLUGS[status >= 500 ? 500 : 400];
    const body = {
      type: `https://inkluedu.mx/errores/${slug}`,
      title: title ?? defTitle,
      status,
      // En 500 nunca se filtran detalles internos.
      detail: status >= 500 ? 'Ocurrió un error inesperado.' : (detail ?? defTitle),
      code: code ?? defCode,
      errors,
    };
    res.status(status).type('application/problem+json').send(JSON.stringify(body));
  }
}
