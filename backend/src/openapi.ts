import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';

export function buildOpenApi(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('InkluEdu API')
    .setDescription('API REST de InkluEdu v3. Errores en application/problem+json (RFC 9457).')
    .setVersion('1.0.0')
    .addServer('/api/v1')
    .addBearerAuth()
    .build();
  return SwaggerModule.createDocument(app, config, {
    ignoreGlobalPrefix: true,
    // operationId estable y legible para los generadores de clientes (Orval, swagger_parser).
    operationIdFactory: (controllerKey: string, methodKey: string) => {
      const c = controllerKey.replace(/Controller$/, '');
      return c.charAt(0).toLowerCase() + c.slice(1) + methodKey.charAt(0).toUpperCase() + methodKey.slice(1);
    },
  });
}
