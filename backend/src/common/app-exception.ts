import { HttpException } from '@nestjs/common';

export interface FieldError {
  field: string;
  message: string;
}

/** Excepción de negocio con código estable y errores por campo (RFC 9457). */
export class AppException extends HttpException {
  constructor(
    status: number,
    public readonly code: string,
    public readonly title: string,
    public readonly detail?: string,
    public readonly errors: FieldError[] = [],
  ) {
    super({ title, detail, code, errors }, status);
  }
}

export const badRequest = (detail: string, errors: FieldError[] = [], code = 'VALIDATION_ERROR') =>
  new AppException(400, code, 'Datos inválidos', detail, errors);
export const notFound = (detail = 'Recurso no encontrado') =>
  new AppException(404, 'NOT_FOUND', 'No encontrado', detail);
export const conflict = (detail: string, code = 'CONFLICT') =>
  new AppException(409, code, 'Conflicto', detail);
export const forbidden = (detail = 'No tienes permiso para esta acción', code = 'FORBIDDEN') =>
  new AppException(403, code, 'Prohibido', detail);
export const unauthorized = (detail = 'No autenticado', code = 'UNAUTHORIZED') =>
  new AppException(401, code, 'No autenticado', detail);
