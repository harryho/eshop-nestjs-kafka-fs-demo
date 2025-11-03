import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from './prisma.service.js';
import { KafkaProducerService } from './kafka-producer.service.js';

interface OutboxMetrics {
  totalProcessed: number;
  successCount: number;
  failureCount: number;
  lastProcessedAt: Date | null;
  currentLag: number;
}

@Injectable()
export class OutboxRelayService implements OnModuleInit {
  private readonly logger = new Logger(OutboxRelayService.name);
  private isProcessing = false;
  private readonly pollIntervalMs: number;
  private readonly batchSize: number;
  private readonly maxRetryAttempts: number;
  private metrics: OutboxMetrics = {
    totalProcessed: 0,
    successCount: 0,
    failureCount: 0,
    lastProcessedAt: null,
    currentLag: 0,
  };

  constructor(
    private readonly prisma: PrismaService,
    private readonly kafkaProducer: KafkaProducerService,
  ) {
    this.pollIntervalMs = parseInt(process.env.OUTBOX_POLL_INTERVAL_MS || '100', 10);
    this.batchSize = parseInt(process.env.OUTBOX_BATCH_SIZE || '100', 10);
    this.maxRetryAttempts = parseInt(process.env.OUTBOX_MAX_RETRY_ATTEMPTS || '5', 10);
  }

  async onModuleInit() {
    this.logger.log('Outbox Relay Worker initialized');
    this.logger.log(`Poll interval: ${this.pollIntervalMs}ms`);
    this.logger.log(`Batch size: ${this.batchSize}`);
    this.logger.log(`Max retry attempts: ${this.maxRetryAttempts}`);
    
    // Start polling immediately
    this.startPolling();
  }

  private startPolling() {
    setInterval(() => {
      if (!this.isProcessing) {
        this.pollAndRelay().catch((error) => {
          this.logger.error('Polling error:', error);
        });
      }
    }, this.pollIntervalMs);
  }

  /**
   * Poll outbox table and relay unpublished events to Kafka
   */
  async pollAndRelay(): Promise<void> {
    if (this.isProcessing) {
      this.logger.debug('Already processing, skipping this poll');
      return;
    }

    this.isProcessing = true;

    try {
      // Fetch unpublished events ordered by timestamp (FIFO)
      const events = await this.prisma.outboxEvent.findMany({
        where: {
          processed: false,
          retryCount: {
            lt: this.maxRetryAttempts,
          },
        },
        take: this.batchSize,
        orderBy: {
          timestamp: 'asc',
        },
      });

      if (events.length === 0) {
        return;
      }

      this.logger.log(`Processing ${events.length} outbox events`);
      this.metrics.currentLag = events.length;

      // Process events sequentially to maintain order within batch
      for (const event of events) {
        try {
          await this.relayEvent(event);
          this.metrics.successCount++;
        } catch (error) {
          this.logger.error(`Failed to relay event ${event.id}:`, error);
          await this.handleRelayFailure(event, error);
          this.metrics.failureCount++;
        }
        
        this.metrics.totalProcessed++;
      }

      this.metrics.lastProcessedAt = new Date();
      this.logger.log(`Batch complete. Total: ${this.metrics.totalProcessed}, Success: ${this.metrics.successCount}, Failed: ${this.metrics.failureCount}`);

    } catch (error) {
      this.logger.error('Error during polling:', error);
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Relay a single event to Kafka
   */
  private async relayEvent(event: any): Promise<void> {
    const topic = this.kafkaProducer.getTopicForEventType(event.eventType);
    
    this.logger.debug(`Relaying event ${event.id} to topic ${topic}`);

    // Send to Kafka with idempotency headers
    await this.kafkaProducer.send({
      topic,
      messages: [
        {
          key: event.aggregateId,
          value: JSON.stringify(event.eventData),
          headers: {
            eventId: event.id,
            eventType: event.eventType,
            aggregateId: event.aggregateId,
            aggregateType: event.aggregateType,
            correlationId: event.correlationId || '',
            causationId: event.causationId || '',
            timestamp: event.timestamp.toISOString(),
          },
        },
      ],
    });

    // Mark as processed
    await this.prisma.outboxEvent.update({
      where: { id: event.id },
      data: {
        processed: true,
        processedAt: new Date(),
      },
    });

    this.logger.debug(`Event ${event.id} successfully relayed and marked as processed`);
  }

  /**
   * Handle relay failure with exponential backoff
   */
  private async handleRelayFailure(event: any, error: any): Promise<void> {
    const newRetryCount = event.retryCount + 1;
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    this.logger.warn(
      `Event ${event.id} failed (attempt ${newRetryCount}/${this.maxRetryAttempts}): ${errorMessage}`
    );

    if (newRetryCount >= this.maxRetryAttempts) {
      this.logger.error(`Event ${event.id} exceeded max retry attempts, marking as failed`);
      
      // Mark as processed (failed) to prevent infinite retries
      await this.prisma.outboxEvent.update({
        where: { id: event.id },
        data: {
          processed: true,
          processedAt: new Date(),
          retryCount: newRetryCount,
          lastError: errorMessage,
        },
      });
    } else {
      // Increment retry count
      await this.prisma.outboxEvent.update({
        where: { id: event.id },
        data: {
          retryCount: newRetryCount,
          lastError: errorMessage,
        },
      });
    }
  }

  /**
   * Get current metrics
   */
  getMetrics(): OutboxMetrics {
    return { ...this.metrics };
  }

  /**
   * Health check - reports metrics every minute
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async reportMetrics() {
    const unprocessedCount = await this.prisma.outboxEvent.count({
      where: { processed: false },
    });

    this.logger.log(
      `Metrics - Total: ${this.metrics.totalProcessed}, ` +
      `Success: ${this.metrics.successCount}, ` +
      `Failed: ${this.metrics.failureCount}, ` +
      `Unprocessed: ${unprocessedCount}, ` +
      `Lag: ${this.metrics.currentLag}`
    );
  }
}
