import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ValidationPipe } from '@nestjs/common';
import { CatalogModule } from './app/catalog.module.js';
import { pino } from 'pino';

const logger = pino({ name: 'catalog-service' });

async function bootstrap() {
  try {
    const app = await NestFactory.create(CatalogModule);

    // Enable validation
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      })
    );

    // Enable CORS
    app.enableCors();

    // Swagger API documentation
    const config = new DocumentBuilder()
      .setTitle('Catalog Service API')
      .setDescription('Product catalog and metadata management')
      .setVersion('1.0')
      .addTag('products')
      .addTag('categories')
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api', app, document);

    const port = process.env.PORT || 3004;
    await app.listen(port);

    logger.info(`Catalog Service listening on port ${port}`);
    logger.info(`Swagger documentation available at http://localhost:${port}/api`);
  } catch (error) {
    logger.error({ err: error }, 'Failed to start catalog service');
    process.exit(1);
  }
}

bootstrap();
