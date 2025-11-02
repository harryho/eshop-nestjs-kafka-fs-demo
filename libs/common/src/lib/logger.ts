/**
 * Pino Logger Configuration
 * 
 * Provides structured logging with correlation IDs, context tracking,
 * and OpenTelemetry integration for all microservices.
 */

import pino, { Logger, LoggerOptions } from 'pino';
import { AsyncLocalStorage } from 'async_hooks';

// Context storage for correlation IDs
const contextStorage = new AsyncLocalStorage<Map<string, string>>();

export interface LogContext {
  correlationId?: string;
  userId?: string;
  requestId?: string;
  traceId?: string;
  spanId?: string;
  [key: string]: string | undefined;
}

/**
 * Create a Pino logger instance for a service
 */
export function createLogger(serviceName: string, options?: LoggerOptions): Logger {
  const isDevelopment = process.env.NODE_ENV !== 'production';

  const loggerOptions: LoggerOptions = {
    name: serviceName,
    level: process.env.LOG_LEVEL || (isDevelopment ? 'debug' : 'info'),
    
    // Base configuration
    base: {
      service: serviceName,
      environment: process.env.NODE_ENV || 'development',
    },

    // Format timestamps
    timestamp: pino.stdTimeFunctions.isoTime,

    // Mixin to add correlation context to every log
    mixin: () => {
      const store = contextStorage.getStore();
      if (store && store.size > 0) {
        return Object.fromEntries(store);
      }
      return {};
    },

    // Pretty print in development
    ...(isDevelopment && {
      transport: {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
          singleLine: false,
        },
      },
    }),

    // Custom serializers
    serializers: {
      err: pino.stdSerializers.err,
      error: pino.stdSerializers.err,
      req: pino.stdSerializers.req,
      res: pino.stdSerializers.res,
    },

    // Merge with custom options
    ...options,
  };

  return pino(loggerOptions);
}

/**
 * Set correlation context for the current async context
 */
export function setLogContext(context: LogContext): void {
  const store = contextStorage.getStore() || new Map();
  
  Object.entries(context).forEach(([key, value]) => {
    if (value !== undefined) {
      store.set(key, value);
    }
  });
}

/**
 * Get the current log context
 */
export function getLogContext(): LogContext {
  const store = contextStorage.getStore();
  if (!store) return {};
  
  return Object.fromEntries(store);
}

/**
 * Clear the log context
 */
export function clearLogContext(): void {
  const store = contextStorage.getStore();
  if (store) {
    store.clear();
  }
}

/**
 * Run a function with a specific log context
 */
export function withLogContext<T>(context: LogContext, fn: () => T): T {
  const store = new Map(
    Object.entries(context)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, v as string])
  );
  return contextStorage.run(store, fn);
}

/**
 * Run an async function with a specific log context
 */
export async function withLogContextAsync<T>(
  context: LogContext,
  fn: () => Promise<T>
): Promise<T> {
  const store = new Map(
    Object.entries(context)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, v as string])
  );
  return contextStorage.run(store, fn);
}

/**
 * Create a child logger with additional context
 */
export function createChildLogger(logger: Logger, context: Record<string, unknown>): Logger {
  return logger.child(context);
}

/**
 * Log Kafka message with structured format
 */
export function logKafkaMessage(
  logger: Logger,
  level: 'info' | 'error' | 'warn' | 'debug',
  direction: 'produce' | 'consume',
  topic: string,
  data: {
    key?: string;
    partition?: number;
    offset?: string;
    timestamp?: string;
    eventType?: string;
    error?: Error;
  }
): void {
  const logData = {
    kafka: {
      direction,
      topic,
      ...data,
    },
  };

  if (data.error) {
    logger[level](logData, `Kafka ${direction} error on topic ${topic}`);
  } else {
    logger[level](logData, `Kafka ${direction} on topic ${topic}`);
  }
}

/**
 * Log HTTP request with structured format
 */
export function logHttpRequest(
  logger: Logger,
  method: string,
  path: string,
  statusCode: number,
  duration: number,
  data?: Record<string, unknown>
): void {
  const level = statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info';
  
  logger[level](
    {
      http: {
        method,
        path,
        statusCode,
        duration,
      },
      ...data,
    },
    `${method} ${path} ${statusCode} ${duration}ms`
  );
}

/**
 * Log database operation with structured format
 */
export function logDatabaseOperation(
  logger: Logger,
  operation: string,
  table: string,
  duration: number,
  data?: Record<string, unknown>
): void {
  logger.debug(
    {
      database: {
        operation,
        table,
        duration,
      },
      ...data,
    },
    `DB ${operation} on ${table} (${duration}ms)`
  );
}

/**
 * Log external API call with structured format
 */
export function logExternalApiCall(
  logger: Logger,
  service: string,
  endpoint: string,
  method: string,
  statusCode: number,
  duration: number,
  error?: Error
): void {
  const level = error || statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info';
  
  logger[level](
    {
      externalApi: {
        service,
        endpoint,
        method,
        statusCode,
        duration,
      },
      ...(error && { error }),
    },
    `External API ${method} ${service}${endpoint} ${statusCode} (${duration}ms)`
  );
}

// Export the context storage for advanced use cases
export { contextStorage };
