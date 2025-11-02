import { BaseEvent } from './events.js';

export interface OutboxEvent {
  id: string;
  aggregateId: string;
  aggregateType: string;
  eventType: string;
  eventData: string;
  eventVersion: string;
  correlationId: string;
  causationId?: string;
  createdAt: Date;
  processedAt?: Date;
  attempts: number;
  lastAttemptAt?: Date;
  errorMessage?: string;
}

export interface OutboxRepository {
  save(event: OutboxEvent): Promise<void>;
  saveBatch(events: OutboxEvent[]): Promise<void>;
  findUnprocessed(limit?: number): Promise<OutboxEvent[]>;
  markAsProcessed(eventId: string): Promise<void>;
  markAsProcessedBatch(eventIds: string[]): Promise<void>;
  markAsFailed(eventId: string, error: string): Promise<void>;
  incrementAttempts(eventId: string): Promise<void>;
  deleteOld(olderThan: Date): Promise<number>;
}

export abstract class OutboxService {
  constructor(protected readonly repository: OutboxRepository) {}

  async saveEvent<T extends BaseEvent>(
    aggregateId: string,
    aggregateType: string,
    event: T
  ): Promise<void> {
    const outboxEvent: OutboxEvent = {
      id: event.id,
      aggregateId,
      aggregateType,
      eventType: event.eventType,
      eventData: JSON.stringify(event),
      eventVersion: event.version,
      correlationId: event.correlationId,
      causationId: event.causationId,
      createdAt: new Date(),
      attempts: 0,
    };

    await this.repository.save(outboxEvent);
  }

  async saveEvents<T extends BaseEvent>(
    aggregateId: string,
    aggregateType: string,
    events: T[]
  ): Promise<void> {
    const outboxEvents: OutboxEvent[] = events.map(event => ({
      id: event.id,
      aggregateId,
      aggregateType,
      eventType: event.eventType,
      eventData: JSON.stringify(event),
      eventVersion: event.version,
      correlationId: event.correlationId,
      causationId: event.causationId,
      createdAt: new Date(),
      attempts: 0,
    }));

    await this.repository.saveBatch(outboxEvents);
  }

  async getUnprocessedEvents(limit = 100): Promise<OutboxEvent[]> {
    return this.repository.findUnprocessed(limit);
  }

  async markAsProcessed(eventId: string): Promise<void> {
    await this.repository.markAsProcessed(eventId);
  }

  async markAsProcessedBatch(eventIds: string[]): Promise<void> {
    await this.repository.markAsProcessedBatch(eventIds);
  }

  async markAsFailed(eventId: string, error: string): Promise<void> {
    await this.repository.markAsFailed(eventId, error);
  }

  async incrementAttempts(eventId: string): Promise<void> {
    await this.repository.incrementAttempts(eventId);
  }

  async cleanupOldEvents(daysOld = 7): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);
    return this.repository.deleteOld(cutoffDate);
  }
}