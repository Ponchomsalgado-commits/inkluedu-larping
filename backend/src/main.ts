import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { loadConfig } from './config';
import { buildOpenApi } from './openapi';
import { configureApp } from './setup';
import { SwaggerModule } from '@nestjs/swagger';

async function bootstrap() {
  const cfg = loadConfig();
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.useBodyParser('json', { limit: '256kb' });
  app.enableCors();
  app.disable('x-powered-by');
  configureApp(app);
  SwaggerModule.setup('api/docs', app, buildOpenApi(app));
  app.enableShutdownHooks();
  await app.listen(cfg.port, '0.0.0.0');
}
bootstrap();
