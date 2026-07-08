import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app/app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Enable validation globally
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    })
  );

  // Enable CORS
  app.enableCors();

  // Connect Kafka microservice
  const kafkaBrokers = (process.env.KAFKA_BROKERS || 'localhost:9092').split(',');
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.KAFKA,
    options: {
      client: {
        clientId: process.env.KAFKA_CLIENT_ID || 'payment-service',
        brokers: kafkaBrokers,
      },
      consumer: {
        groupId: process.env.KAFKA_GROUP_ID || 'payment-service-group',
      },
    },
  });

  // Swagger API documentation
  const config = new DocumentBuilder()
    .setTitle('Payment Service API')
    .setDescription('Payment Service for Eshop Kafka NestJS React Demo')
    .setVersion('1.0')
    .addTag('payments')
    .build();
  
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document);

  await app.startAllMicroservices();

  const port = process.env.PORT || 3002;
  await app.listen(port);
  
  console.log(`Payment Service is running on: http://localhost:${port}`);
  console.log(`API Documentation: http://localhost:${port}/api`);
  console.log(`Kafka Consumer Group: ${process.env.KAFKA_GROUP_ID || 'payment-service-group'}`);
}

bootstrap();
