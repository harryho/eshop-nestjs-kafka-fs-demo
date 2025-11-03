import { Module } from '@nestjs/common';
import { OutboxRelayService } from './outbox-relay.service.js';
import { PrismaService } from './prisma.service.js';
import { KafkaProducerService } from './kafka-producer.service.js';

@Module({
  providers: [OutboxRelayService, PrismaService, KafkaProducerService],
  exports: [OutboxRelayService],
})
export class OutboxRelayModule {}
