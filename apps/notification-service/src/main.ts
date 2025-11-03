import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { NotificationModule } from './app/notification.module.js';
import { pino } from 'pino';

const logger = pino({ name: 'notification-service' });

async function bootstrap() {
  try {
    const app = await NestFactory.create(NotificationModule);

    // Configure Kafka microservice
    app.connectMicroservice<MicroserviceOptions>({
      transport: Transport.KAFKA,
      options: {
        client: {
          brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
          clientId: 'notification-service',
        },
        consumer: {
          groupId: 'notification-service-group',
          allowAutoTopicCreation: true,
        },
      },
    });

    // Start microservice listeners
    await app.startAllMicroservices();

    const port = process.env.PORT || 3003;
    await app.listen(port);

    logger.info(`Notification Service listening on port ${port}`);
    logger.info('Kafka consumers initialized');
  } catch (error) {
    logger.error({ err: error }, 'Failed to start notification service');
    process.exit(1);
  }
}

bootstrap();
