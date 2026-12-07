import { INestApplication, ValidationError, ValidationPipe } from '@nestjs/common';
import { badRequest, FieldError } from './common/app-exception';

function flatten(errors: ValidationError[], parent = ''): FieldError[] {
  return errors.flatMap((e) => {
    const path = `${parent}/${e.property}`;
    const own = Object.values(e.constraints ?? {}).map((message) => ({ field: path, message }));
    return [...own, ...flatten(e.children ?? [], path)];
  });
}

/** Configuración común a main.ts y a las pruebas e2e. */
export function configureApp(app: INestApplication) {
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      exceptionFactory: (errors) => {
        const list = flatten(errors);
        return badRequest(list.length ? `${list[0].field}: ${list[0].message}` : 'Datos inválidos', list);
      },
    }),
  );
  return app;
}
