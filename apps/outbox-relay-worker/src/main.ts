import { NestFactory } from '@nestjs/core';
import { AppModule } from './app/app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const port = process.env.PORT || 3003;
  await app.listen(port);
  
  console.log(`Outbox Relay Worker is running on: http://localhost:${port}`);
  console.log(`Polling interval: ${process.env.OUTBOX_POLL_INTERVAL_MS || 100}ms`);
  console.log(`Batch size: ${process.env.OUTBOX_BATCH_SIZE || 100}`);
}

bootstrap();
