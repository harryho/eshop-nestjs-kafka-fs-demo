import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AnalyticsModule } from './app/analytics.module.js';
import { pino } from 'pino';

const logger = pino({ name: 'analytics-service' });

async function bootstrap() {
  try {
    const app = await NestFactory.create(AnalyticsModule);

    // Configure Kafka microservice for consuming events
    app.connectMicroservice<MicroserviceOptions>({
      transport: Transport.KAFKA,
      options: {
        client: {
          brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
          clientId: 'analytics-service',
        },
        consumer: {
          groupId: 'analytics-service-group',
          allowAutoTopicCreation: true,
        },
      },
    });

    // Enable CORS
    app.enableCors();

    // Swagger API documentation
    const config = new DocumentBuilder()
      .setTitle('Analytics Service API')
      .setDescription('Event analytics and reporting dashboard')
      .setVersion('1.0')
      .addTag('analytics')
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api', app, document);

    // Start microservice listeners
    await app.startAllMicroservices();

    const port = process.env.PORT || 3005;
    await app.listen(port);

    logger.info(`Analytics Service listening on port ${port}`);
    logger.info(`Swagger documentation available at http://localhost:${port}/api`);
    logger.info('Kafka consumers initialized');
  } catch (error) {
    logger.error({ err: error }, 'Failed to start analytics service');
    process.exit(1);
  }
}

bootstrap();
