import { 
  Kafka, 
  Consumer, 
  ConsumerConfig, 
  ConsumerSubscribeTopics, 
  EachMessagePayload,
  KafkaMessage
} from 'kafkajs';
import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { 
  BaseEvent, 
  KAFKA_HEADERS, 
  deserializeEvent, 
  extractCorrelationId,
  isRetryableError,
  updateRetryContext
} from '@app/common';

export interface KafkaConsumerConfig extends ConsumerConfig {
  clientId: string;
  brokers: string[];
  topics: ConsumerSubscribeTopics;
  retries?: number;
}

export interface MessageHandler<T extends BaseEvent = BaseEvent> {
  handle(event: T, context: MessageContext): Promise<void>;
}

export interface MessageContext {
  topic: string;
  partition: number;
  offset: string;
  headers: Record<string, string>;
  correlationId: string;
  retryAttempt: number;
}

@Injectable()
export class KafkaConsumerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KafkaConsumerService.name);
  private kafka: Kafka;
  private consumer: Consumer;
  private isConnected = false;
  private handlers = new Map<string, MessageHandler>();

  constructor(private readonly config: KafkaConsumerConfig) {
    this.kafka = new Kafka({
      clientId: this.config.clientId,
      brokers: this.config.brokers,
      retry: {
        retries: this.config.retries ?? 3,
      },
    });

    this.consumer = this.kafka.consumer({
      ...this.config,
      heartbeatInterval: 3000,
      sessionTimeout: 30000,
      maxWaitTimeInMs: 5000,
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.consumer.connect();
      await this.consumer.subscribe(this.config.topics);
      
      await this.consumer.run({
        eachMessage: this.processMessage.bind(this),
      });

      this.isConnected = true;
      this.logger.log('Kafka consumer connected and subscribed successfully');
    } catch (error) {
      this.logger.error('Failed to connect Kafka consumer', error);
      throw error;
    }
  }

  async onModuleDestroy(): Promise<void> {
    try {
      if (this.isConnected) {
        await this.consumer.disconnect();
        this.isConnected = false;
        this.logger.log('Kafka consumer disconnected successfully');
      }
    } catch (error) {
      this.logger.error('Failed to disconnect Kafka consumer', error);
    }
  }

  registerHandler<T extends BaseEvent>(eventType: string, handler: MessageHandler<T>): void {
    this.handlers.set(eventType, handler as MessageHandler);
    this.logger.debug(`Registered handler for event type: ${eventType}`);
  }

  private async processMessage(payload: EachMessagePayload): Promise<void> {
    const { topic, partition, message } = payload;
    
    try {
      const context = this.createMessageContext(topic, partition, message);
      const event = this.deserializeMessage(message);
      
      this.logger.debug(
        `Processing message for event ${event.eventType}`,
        {
          topic,
          partition,
          offset: message.offset,
          correlationId: context.correlationId,
        }
      );

      const handler = this.handlers.get(event.eventType);
      if (!handler) {
        this.logger.warn(
          `No handler registered for event type: ${event.eventType}`,
          { correlationId: context.correlationId }
        );
        return;
      }

      await this.executeWithRetry(handler, event, context);

    } catch (error) {
      this.logger.error(
        `Failed to process message from topic ${topic}`,
        {
          partition,
          offset: message.offset,
          error: error instanceof Error ? error.message : 'Unknown error',
        }
      );
      
      // For unretryable errors or exhausted retries, send to DLQ
      await this.handleFailedMessage(payload, error);
    }
  }

  private async executeWithRetry(
    handler: MessageHandler,
    event: BaseEvent,
    context: MessageContext
  ): Promise<void> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await handler.handle(event, { ...context, retryAttempt: attempt });
        return; // Success
      } catch (error) {
        lastError = error as Error;
        
        if (!isRetryableError(lastError) || attempt === 3) {
          throw lastError;
        }

        // Update retry context if present
        if (event.retryContext) {
          event.retryContext = updateRetryContext(event.retryContext, lastError, attempt);
        }

        const delay = Math.min(1000 * Math.pow(2, attempt - 1), 30000);
        this.logger.warn(
          `Handler failed, retrying in ${delay}ms (attempt ${attempt}/3)`,
          {
            eventType: event.eventType,
            correlationId: event.correlationId,
            error: lastError.message,
          }
        );

        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    throw lastError;
  }

  private createMessageContext(
    topic: string,
    partition: number,
    message: KafkaMessage
  ): MessageContext {
    const headers = this.parseHeaders(message.headers || {});
    const correlationId = extractCorrelationId(headers) || 'unknown';
    const retryAttempt = parseInt(headers[KAFKA_HEADERS.RETRY_ATTEMPT] || '0', 10);

    return {
      topic,
      partition,
      offset: message.offset,
      headers,
      correlationId,
      retryAttempt,
    };
  }

  private parseHeaders(headers: unknown): Record<string, string> {
    const parsed: Record<string, string> = {};
    
    if (headers && typeof headers === 'object') {
      for (const [key, value] of Object.entries(headers)) {
        if (value !== undefined) {
          if (Buffer.isBuffer(value)) {
            parsed[key] = value.toString();
          } else if (typeof value === 'string') {
            parsed[key] = value;
          } else if (Array.isArray(value)) {
            // Take the first value if it's an array
            const firstValue = value[0];
            if (Buffer.isBuffer(firstValue)) {
              parsed[key] = firstValue.toString();
            } else if (typeof firstValue === 'string') {
              parsed[key] = firstValue;
            }
          }
        }
      }
    }
    
    return parsed;
  }

  private deserializeMessage(message: KafkaMessage): BaseEvent {
    if (!message.value) {
      throw new Error('Message value is null or undefined');
    }

    const valueString = Buffer.isBuffer(message.value) 
      ? message.value.toString() 
      : message.value;

    return deserializeEvent(valueString);
  }

  private async handleFailedMessage(
    payload: EachMessagePayload,
    error: unknown
  ): Promise<void> {
    // This would typically send the message to a Dead Letter Queue
    // For now, we'll just log the failure
    this.logger.error(
      'Message processing failed after retries - would send to DLQ',
      {
        topic: payload.topic,
        partition: payload.partition,
        offset: payload.message.offset,
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    );
  }

  isReady(): boolean {
    return this.isConnected;
  }

  getRegisteredHandlers(): string[] {
    return Array.from(this.handlers.keys());
  }
}