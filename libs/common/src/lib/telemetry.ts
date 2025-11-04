/**
 * OpenTelemetry Configuration
 * 
 * Provides centralized tracing setup for all microservices.
 * Exports traces to Jaeger for distributed tracing visualization.
 */

import { NodeSDK } from '@opentelemetry/sdk-node';
// Telemetry temporarily disabled due to ESM/CommonJS compatibility
// @ts-expect-error - Package exists but may have type resolution issues
// import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
// @ts-expect-error - Package exists but may have type resolution issues
// import { Resource } from '@opentelemetry/resources';
// @ts-expect-error - Package exists but may have type resolution issues
// import { SemanticResourceAttributes } from '@opentelemetry/semantic-conventions';
// @ts-expect-error - Package exists but may have type resolution issues
// import { JaegerExporter } from '@opentelemetry/exporter-jaeger';
import { BatchSpanProcessor } from '@opentelemetry/sdk-trace-base';
import { trace, context, SpanStatusCode, Span } from '@opentelemetry/api';

export interface TelemetryConfig {
  serviceName: string;
  serviceVersion?: string;
  jaegerEndpoint?: string;
  enabled?: boolean;
}

let sdk: NodeSDK | null = null;

/**
 * Initialize OpenTelemetry SDK for a service
 */
export function initTelemetry(config: TelemetryConfig): NodeSDK | null {
  if (!config.enabled && process.env.NODE_ENV !== 'production') {
    console.log(`[Telemetry] Skipping initialization for ${config.serviceName} (disabled)`);
    return null;
  }

  try {
    // Temporarily disable telemetry due to ESM/CommonJS compatibility issues
    console.warn(`[Telemetry] Telemetry disabled for ${config.serviceName} due to module compatibility`);
    return null;
    
    // Configure Jaeger exporter
    const jaegerExporter = new JaegerExporter({
      endpoint: config.jaegerEndpoint || process.env.JAEGER_ENDPOINT || 'http://localhost:14268/api/traces',
    });

    // Create resource with service information
    const resource = Resource.default().merge(
      new Resource({
        [SemanticResourceAttributes.SERVICE_NAME]: config.serviceName,
        [SemanticResourceAttributes.SERVICE_VERSION]: config.serviceVersion || '1.0.0',
        [SemanticResourceAttributes.DEPLOYMENT_ENVIRONMENT]: process.env.NODE_ENV || 'development',
      })
    );

    // Initialize SDK
    sdk = new NodeSDK({
      resource,
      spanProcessor: new BatchSpanProcessor(jaegerExporter),
      instrumentations: [
        getNodeAutoInstrumentations({
          '@opentelemetry/instrumentation-fs': {
            enabled: false, // Disable file system instrumentation to reduce noise
          },
        }),
      ],
    });

    sdk.start();
    console.log(`[Telemetry] Initialized for ${config.serviceName}`);

    // Graceful shutdown
    process.on('SIGTERM', async () => {
      try {
        await sdk?.shutdown();
        console.log('[Telemetry] Shutdown completed');
      } catch (error) {
        console.error('[Telemetry] Error during shutdown:', error);
      }
    });

    return sdk;
  } catch (error) {
    console.error('[Telemetry] Failed to initialize:', error);
    return null;
  }
}

/**
 * Get the active tracer for the service
 */
export function getTracer(serviceName: string) {
  return trace.getTracer(serviceName);
}

/**
 * Create a new span with common attributes
 */
export function createSpan(
  tracer: ReturnType<typeof getTracer>,
  spanName: string,
  attributes?: Record<string, string | number | boolean>
): Span {
  const span = tracer.startSpan(spanName);
  
  if (attributes) {
    span.setAttributes(attributes);
  }
  
  return span;
}

/**
 * Execute a function within a span context
 */
export async function withSpan<T>(
  tracer: ReturnType<typeof getTracer>,
  spanName: string,
  fn: (span: Span) => Promise<T>,
  attributes?: Record<string, string | number | boolean>
): Promise<T> {
  const span = createSpan(tracer, spanName, attributes);
  
  try {
    const result = await context.with(trace.setSpan(context.active(), span), () => fn(span));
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

/**
 * Add correlation ID to active span
 */
export function addCorrelationIdToSpan(correlationId: string): void {
  const activeSpan = trace.getActiveSpan();
  if (activeSpan) {
    activeSpan.setAttribute('correlation.id', correlationId);
  }
}

/**
 * Add Kafka message attributes to span
 */
export function addKafkaAttributesToSpan(
  span: Span,
  topic: string,
  partition?: number,
  offset?: string,
  key?: string
): void {
  span.setAttributes({
    'messaging.system': 'kafka',
    'messaging.destination': topic,
    'messaging.destination_kind': 'topic',
    ...(partition !== undefined && { 'messaging.kafka.partition': partition }),
    ...(offset && { 'messaging.kafka.offset': offset }),
    ...(key && { 'messaging.kafka.message_key': key }),
  });
}

/**
 * Shutdown telemetry (for testing or graceful shutdown)
 */
export async function shutdownTelemetry(): Promise<void> {
  if (sdk) {
    await sdk.shutdown();
    sdk = null;
  }
}
