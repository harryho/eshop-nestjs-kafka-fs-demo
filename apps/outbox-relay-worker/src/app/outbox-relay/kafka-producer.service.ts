import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { Kafka, Producer, ProducerRecord } from 'kafkajs';

@Injectable()
export class KafkaProducerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KafkaProducerService.name);
  private kafka: Kafka;
  private producer: Producer;

  constructor() {
    const brokers = (process.env.KAFKA_BROKERS || 'localhost:9092').split(',');
    
    this.kafka = new Kafka({
      clientId: process.env.KAFKA_CLIENT_ID || 'outbox-relay-worker',
      brokers,
    });

    this.producer = this.kafka.producer({
      idempotent: true,
      maxInFlightRequests: 5,
      transactionalId: process.env.KAFKA_TRANSACTIONAL_ID || 'outbox-relay-worker-tx',
    });
  }

  async onModuleInit() {
    await this.producer.connect();
    this.logger.log('Kafka producer connected');
  }

  async onModuleDestroy() {
    await this.producer.disconnect();
    this.logger.log('Kafka producer disconnected');
  }

  async send(record: ProducerRecord): Promise<void> {
    try {
      await this.producer.send(record);
    } catch (error) {
      this.logger.error(`Failed to send message to topic ${record.topic}:`, error);
      throw error;
    }
  }

  getTopicForEventType(eventType: string): string {
    // Map event types to topics
    const topicMap: Record<string, string> = {
      'OrderStatusChanged': 'OrderStatusChanged',
      'PaymentProcessed': 'PaymentProcessed',
      'InventoryAdjusted': 'InventoryAdjusted',
      'StockLevelChanged': 'StockLevelChanged',
      'NotificationDispatched': 'NotificationDispatched',
    };

    return topicMap[eventType] || eventType;
  }
}
