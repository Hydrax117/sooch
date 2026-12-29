// Load .env before any module is imported — ensures process.env is populated
// before ConfigModule, ObserveModule and TypeOrmModule read from it.
import { config } from 'dotenv';
config();

import { NestFactory } from '@nestjs/core';
import { StandardSchemaValidationPipe } from '@nestjs/common';
import { NestNodeApplication, NodeAdapter } from '@nestjs/platform-node';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule, ObserveInstrument } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create<NestNodeApplication>(AppModule, new NodeAdapter(), {
    instrument: ObserveInstrument,
  });

  // Validate every @Body({ schema }) and @Param('x', { schema }) with Zod.
  app.useGlobalPipes(new StandardSchemaValidationPipe());

  // Global API prefix — all routes are under /api/v1
  app.setGlobalPrefix('api/v1');

  // CORS — tighten origins in production via env
  app.enableCors({
    origin: process.env.CORS_ORIGINS?.split(',') ?? true,
    credentials: true,
  });

  // OpenAPI / Swagger — disabled in production by default.
  // Set SWAGGER_ENABLED=true in the environment to enable it.
  if (process.env.NODE_ENV !== 'production' || process.env.SWAGGER_ENABLED === 'true') {
    const config = new DocumentBuilder()
      .setTitle('Sooch API')
      .setDescription(
        'Backend API for Sooch — short-form video, live streaming, and creator gifting.',
      )
      .setVersion('1.0')
      .addBearerAuth()
      .addTag('Auth', 'Sign-up, sign-in, token management')
      .build();

    // Zod 4.2+ exposes ~standard.jsonSchema natively, so no extra converter
    // is needed — SwaggerModule picks up @Body({ schema }) automatically.
    const documentFactory = () => SwaggerModule.createDocument(app, config);

    SwaggerModule.setup('docs', app, documentFactory, {
      useGlobalPrefix: false, // /docs, not /api/v1/docs
      jsonDocumentUrl: 'docs/json',
      yamlDocumentUrl: 'docs/yaml',
      swaggerOptions: {
        persistAuthorization: true,
        tagsSorter: 'alpha',
        operationsSorter: 'alpha',
      },
    });
  }

  await app.listen(process.env.PORT ?? 3000);
}

await bootstrap();
