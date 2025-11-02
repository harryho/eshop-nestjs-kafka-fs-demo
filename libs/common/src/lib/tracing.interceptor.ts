/**
 * Tracing Interceptor
 * 
 * NestJS interceptor that automatically creates spans for HTTP requests
 * and integrates with OpenTelemetry for distributed tracing.
 */

import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { trace, context, SpanStatusCode, Span } from '@opentelemetry/api';
import { v4 as uuidv4 } from 'uuid';
import { setLogContext, clearLogContext } from './logger.js';

@Injectable()
export class TracingInterceptor implements NestInterceptor {
  private readonly tracer = trace.getTracer('http-tracer');

  intercept(executionContext: ExecutionContext, next: CallHandler): Observable<unknown> {
    const ctx = executionContext.switchToHttp();
    const request = ctx.getRequest();
    const response = ctx.getResponse();
    
    // Extract or generate correlation ID
    const correlationId = request.headers['x-correlation-id'] || uuidv4();
    const traceId = request.headers['x-trace-id'];
    const requestId = uuidv4();

    // Set correlation ID in response headers
    response.setHeader('x-correlation-id', correlationId);
    response.setHeader('x-request-id', requestId);

    // Create span for this request
    const span = this.tracer.startSpan(`${request.method} ${request.route?.path || request.url}`, {
      attributes: {
        'http.method': request.method,
        'http.url': request.url,
        'http.target': request.route?.path || request.url,
        'http.host': request.headers.host,
        'http.user_agent': request.headers['user-agent'],
        'correlation.id': correlationId,
        'request.id': requestId,
        ...(traceId && { 'trace.id': traceId }),
      },
    });

    // Set log context for this request
    setLogContext({
      correlationId,
      requestId,
      traceId,
      spanId: span.spanContext().spanId,
    });

    const startTime = Date.now();

    return context.with(trace.setSpan(context.active(), span), () =>
      next.handle().pipe(
        tap(() => {
          const duration = Date.now() - startTime;
          
          // Set span attributes
          span.setAttributes({
            'http.status_code': response.statusCode,
            'http.duration_ms': duration,
          });

          // Mark span as successful
          span.setStatus({ code: SpanStatusCode.OK });
        }),
        catchError((error) => {
          const duration = Date.now() - startTime;
          
          // Set error attributes
          span.setAttributes({
            'http.status_code': response.statusCode || 500,
            'http.duration_ms': duration,
            'error': true,
            'error.type': error.constructor.name,
            'error.message': error.message,
          });

          // Mark span as error
          span.setStatus({
            code: SpanStatusCode.ERROR,
            message: error.message,
          });
          span.recordException(error);

          throw error;
        }),
        tap({
          finalize: () => {
            span.end();
            clearLogContext();
          },
        })
      )
    );
  }
}

/**
 * Kafka Message Tracing Helper
 * 
 * Helper functions for tracing Kafka message production and consumption.
 */

export interface KafkaMessageContext {
  topic: string;
  partition?: number;
  offset?: string;
  key?: string;
  correlationId: string;
  eventType?: string;
}

/**
 * Create a span for Kafka message production
 */
export function createKafkaProducerSpan(
  tracer: ReturnType<typeof trace.getTracer>,
  ctx: KafkaMessageContext
): Span {
  const span = tracer.startSpan(`kafka.produce ${ctx.topic}`, {
    attributes: {
      'messaging.system': 'kafka',
      'messaging.destination': ctx.topic,
      'messaging.destination_kind': 'topic',
      'messaging.operation': 'publish',
      'correlation.id': ctx.correlationId,
      ...(ctx.partition !== undefined && { 'messaging.kafka.partition': ctx.partition }),
      ...(ctx.key && { 'messaging.kafka.message_key': ctx.key }),
      ...(ctx.eventType && { 'messaging.kafka.event_type': ctx.eventType }),
    },
  });

  return span;
}

/**
 * Create a span for Kafka message consumption
 */
export function createKafkaConsumerSpan(
  tracer: ReturnType<typeof trace.getTracer>,
  ctx: KafkaMessageContext
): Span {
  const span = tracer.startSpan(`kafka.consume ${ctx.topic}`, {
    attributes: {
      'messaging.system': 'kafka',
      'messaging.destination': ctx.topic,
      'messaging.destination_kind': 'topic',
      'messaging.operation': 'receive',
      'correlation.id': ctx.correlationId,
      ...(ctx.partition !== undefined && { 'messaging.kafka.partition': ctx.partition }),
      ...(ctx.offset && { 'messaging.kafka.offset': ctx.offset }),
      ...(ctx.key && { 'messaging.kafka.message_key': ctx.key }),
      ...(ctx.eventType && { 'messaging.kafka.event_type': ctx.eventType }),
    },
  });

  return span;
}

/**
 * Execute Kafka operation with tracing
 */
export async function withKafkaSpan<T>(
  span: Span,
  operation: () => Promise<T>
): Promise<T> {
  try {
    const result = await context.with(trace.setSpan(context.active(), span), operation);
    span.setStatus({ code: SpanStatusCode.OK });
    return result;
  } catch (error) {
    span.setStatus({
      code: SpanStatusCode.ERROR,
      message: error instanceof Error ? error.message : 'Unknown error',
    });
    span.recordException(error as Error);
    throw error;
  } finally {
    span.end();
  }
}
