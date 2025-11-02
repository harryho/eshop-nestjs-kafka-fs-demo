import { Kafka, Producer, ProducerConfig, ProducerRecord, RecordMetadata } from 'kafkajs';
import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { 
  BaseEvent, 
  KAFKA_HEADERS, 
  generateMessageKey, 
  serializeEvent, 
  validateEvent 
} from '@app/common';

export interface KafkaProducerConfig extends ProducerConfig {
  clientId: string;
  brokers: string[];
  retries?: number;
  idempotent?: boolean;
}

@Injectable()
export class KafkaProducerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KafkaProducerService.name);
  private kafka: Kafka;
  private producer: Producer;
  private isConnected = false;

  constructor(private readonly config: KafkaProducerConfig) {
    this.kafka = new Kafka({
      clientId: this.config.clientId,
      brokers: this.config.brokers,
      retry: {
        retries: this.config.retries ?? 3,
      },
    });

    this.producer = this.kafka.producer({
      ...this.config,
      idempotent: this.config.idempotent ?? true,
      maxInFlightRequests: 1, // Ensure ordering with idempotent producer
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.producer.connect();
      this.isConnected = true;
      this.logger.log('Kafka producer connected successfully');
    } catch (error) {
      this.logger.error('Failed to connect Kafka producer', error);
      throw error;
    }
  }

  async onModuleDestroy(): Promise<void> {
    try {
      if (this.isConnected) {
        await this.producer.disconnect();
        this.isConnected = false;
        this.logger.log('Kafka producer disconnected successfully');
      }
    } catch (error) {
      this.logger.error('Failed to disconnect Kafka producer', error);
    }
  }

  async publishEvent<T extends BaseEvent>(
    topic: string,
    event: T,
    entityType?: string
  ): Promise<RecordMetadata[]> {
    if (!this.isConnected) {
      throw new Error('Kafka producer is not connected');
    }

    // Validate event before publishing
    const validationErrors = validateEvent(event);
    if (validationErrors.length > 0) {
      throw new Error(`Event validation failed: ${validationErrors.join(', ')}`);
    }

    try {
      const key = entityType ? 
        generateMessageKey(event.id, entityType) : 
        event.correlationId;

      const headers: Record<string, string> = {
        [KAFKA_HEADERS.CORRELATION_ID]: event.correlationId,
        [KAFKA_HEADERS.EVENT_TYPE]: event.eventType,
        [KAFKA_HEADERS.EVENT_VERSION]: event.version,
        [KAFKA_HEADERS.SOURCE]: event.source,
      };

      if (event.causationId) {
        headers[KAFKA_HEADERS.CAUSATION_ID] = event.causationId;
      }

      if (event.retryContext) {
        headers[KAFKA_HEADERS.RETRY_ATTEMPT] = event.retryContext.attemptNumber.toString();
      }

      const record: ProducerRecord = {
        topic,
        messages: [{
          key,
          value: serializeEvent(event),
          headers,
          timestamp: new Date(event.timestamp).getTime().toString(),
        }],
      };

      const metadata = await this.producer.send(record);
      
      this.logger.debug(
        `Published event ${event.eventType} to topic ${topic}`,
        {
          eventId: event.id,
          correlationId: event.correlationId,
          partition: metadata[0]?.partition,
          offset: metadata[0]?.offset,
        }
      );

      return metadata;
    } catch (error) {
      this.logger.error(
        `Failed to publish event ${event.eventType} to topic ${topic}`,
        {
          eventId: event.id,
          correlationId: event.correlationId,
          error: error instanceof Error ? error.message : 'Unknown error',
        }
      );
      throw error;
    }
  }

  async publishEventBatch<T extends BaseEvent>(
    topic: string,
    events: T[],
    entityType?: string
  ): Promise<RecordMetadata[]> {
    if (!this.isConnected) {
      throw new Error('Kafka producer is not connected');
    }

    if (events.length === 0) {
      return [];
    }

    try {
      const messages = events.map(event => {
        const validationErrors = validateEvent(event);
        if (validationErrors.length > 0) {
          throw new Error(`Event validation failed for event ${event.id}: ${validationErrors.join(', ')}`);
        }

        const key = entityType ? 
          generateMessageKey(event.id, entityType) : 
          event.correlationId;

        const headers: Record<string, string> = {
          [KAFKA_HEADERS.CORRELATION_ID]: event.correlationId,
          [KAFKA_HEADERS.EVENT_TYPE]: event.eventType,
          [KAFKA_HEADERS.EVENT_VERSION]: event.version,
          [KAFKA_HEADERS.SOURCE]: event.source,
        };

        if (event.causationId) {
          headers[KAFKA_HEADERS.CAUSATION_ID] = event.causationId;
        }

        if (event.retryContext) {
          headers[KAFKA_HEADERS.RETRY_ATTEMPT] = event.retryContext.attemptNumber.toString();
        }

        return {
          key,
          value: serializeEvent(event),
          headers,
          timestamp: new Date(event.timestamp).getTime().toString(),
        };
      });

      const record: ProducerRecord = {
        topic,
        messages,
      };

      const metadata = await this.producer.send(record);
      
      this.logger.debug(
        `Published ${events.length} events to topic ${topic}`,
        {
          eventTypes: [...new Set(events.map(e => e.eventType))],
          firstEventId: events[0]?.id,
          lastEventId: events[events.length - 1]?.id,
        }
      );

      return metadata;
    } catch (error) {
      this.logger.error(
        `Failed to publish batch of ${events.length} events to topic ${topic}`,
        {
          firstEventId: events[0]?.id,
          error: error instanceof Error ? error.message : 'Unknown error',
        }
      );
      throw error;
    }
  }

  async flush(): Promise<void> {
    if (this.isConnected) {
      // KafkaJS doesn't have a direct flush method, but we can send an empty batch
      // to ensure all pending messages are sent
      return;
    }
  }

  isReady(): boolean {
    return this.isConnected;
  }
}