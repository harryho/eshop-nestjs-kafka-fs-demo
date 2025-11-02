import { randomUUID } from 'crypto';
import { BaseEvent, RetryContext, ErrorInfo } from './events.js';

/**
 * Utility functions for creating and managing events
 */

export function createBaseEvent(
  eventType: string,
  source: string,
  correlationId?: string,
  causationId?: string
): Omit<BaseEvent, 'eventType'> {
  return {
    id: randomUUID(),
    timestamp: new Date().toISOString(),
    version: '1.0',
    source,
    correlationId: correlationId ?? randomUUID(),
    causationId,
  };
}

export function createRetryContext(
  maxAttempts = 3,
  backoffMultiplier = 2
): RetryContext {
  const now = new Date().toISOString();
  return {
    attemptNumber: 1,
    maxAttempts,
    firstAttemptTimestamp: now,
    lastAttemptTimestamp: now,
    backoffMultiplier,
    nextRetryDelay: 1000, // 1 second initial delay
    errorHistory: [],
  };
}

export function updateRetryContext(
  context: RetryContext,
  error: Error,
  attemptNumber: number
): RetryContext {
  const now = new Date().toISOString();
  const errorInfo: ErrorInfo = {
    timestamp: now,
    errorType: error.constructor.name,
    errorMessage: error.message,
    stackTrace: error.stack,
    attemptNumber,
  };

  const nextDelay = Math.min(
    context.nextRetryDelay * context.backoffMultiplier,
    30000 // Max 30 seconds
  );

  return {
    ...context,
    attemptNumber,
    lastAttemptTimestamp: now,
    nextRetryDelay: nextDelay,
    errorHistory: [...context.errorHistory, errorInfo],
  };
}

export function shouldRetry(context: RetryContext): boolean {
  return context.attemptNumber < context.maxAttempts;
}

export function isRetryableError(error: Error): boolean {
  // Define which errors are retryable
  const retryableErrors = [
    'TimeoutError',
    'ConnectionError',
    'NetworkError',
    'TemporaryFailure',
    'RateLimitError',
  ];

  return retryableErrors.some(errorType => 
    error.constructor.name.includes(errorType) || 
    error.message.includes(errorType)
  );
}

/**
 * Topic naming utilities
 */
export function getTopicName(eventType: string, environment = 'dev'): string {
  return `${environment}.${eventType.toLowerCase().replace(/([A-Z])/g, '-$1').substring(1)}`;
}

export function getDeadLetterTopicName(originalTopic: string): string {
  return `${originalTopic}.dlq`;
}

export function getRetryTopicName(originalTopic: string, attempt: number): string {
  return `${originalTopic}.retry.${attempt}`;
}

/**
 * Message key generation for partitioning
 */
export function generateMessageKey(entityId: string, entityType: string): string {
  return `${entityType}:${entityId}`;
}

/**
 * Correlation ID utilities
 */
export function extractCorrelationId(headers: Record<string, unknown>): string | null {
  const correlationId = headers['correlation-id'] || headers['correlationId'];
  return typeof correlationId === 'string' ? correlationId : null;
}

export function createCorrelationHeaders(correlationId: string): Record<string, string> {
  return {
    'correlation-id': correlationId,
    'x-correlation-id': correlationId,
  };
}

/**
 * Event validation utilities
 */
export function validateEvent(event: BaseEvent): string[] {
  const errors: string[] = [];

  if (!event.id) errors.push('Event ID is required');
  if (!event.timestamp) errors.push('Event timestamp is required');
  if (!event.version) errors.push('Event version is required');
  if (!event.source) errors.push('Event source is required');
  if (!event.correlationId) errors.push('Event correlationId is required');

  // Validate timestamp format
  if (event.timestamp && isNaN(Date.parse(event.timestamp))) {
    errors.push('Event timestamp must be a valid ISO string');
  }

  return errors;
}

/**
 * Serialization utilities
 */
export function serializeEvent(event: BaseEvent): string {
  return JSON.stringify(event, null, 0);
}

export function deserializeEvent<T extends BaseEvent>(data: string): T {
  try {
    return JSON.parse(data) as T;
  } catch (error) {
    throw new Error(`Failed to deserialize event: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Constants
 */
export const KAFKA_HEADERS = {
  CORRELATION_ID: 'correlation-id',
  CAUSATION_ID: 'causation-id',
  EVENT_TYPE: 'event-type',
  EVENT_VERSION: 'event-version',
  SOURCE: 'source',
  RETRY_ATTEMPT: 'retry-attempt',
  ORIGINAL_TOPIC: 'original-topic',
} as const;

export const DEFAULT_KAFKA_CONFIG = {
  CONSUMER_GROUP_ID_PREFIX: 'kafka-microservices',
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY_MS: 1000,
  BATCH_SIZE: 100,
  SESSION_TIMEOUT_MS: 30000,
  HEARTBEAT_INTERVAL_MS: 3000,
} as const;