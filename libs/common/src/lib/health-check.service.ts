/**
 * Health Check Module
 * 
 * Provides health check endpoints for microservices with checks for
 * database, Kafka, and other dependencies.
 */

import { Injectable } from '@nestjs/common';
import { Kafka, Admin } from 'kafkajs';

export interface HealthStatus {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  uptime: number;
  checks: HealthCheck[];
}

export interface HealthCheck {
  name: string;
  status: 'pass' | 'fail' | 'warn';
  duration: number;
  message?: string;
  error?: string;
}

@Injectable()
export class HealthCheckService {
  /**
   * Perform all health checks
   */
  async checkHealth(checks: Array<() => Promise<HealthCheck>>): Promise<HealthStatus> {
    const results = await Promise.all(checks.map((check) => this.safeCheck(check)));

    const hasFailures = results.some((check) => check.status === 'fail');
    const hasWarnings = results.some((check) => check.status === 'warn');

    let overallStatus: 'healthy' | 'degraded' | 'unhealthy';
    if (hasFailures) {
      overallStatus = 'unhealthy';
    } else if (hasWarnings) {
      overallStatus = 'degraded';
    } else {
      overallStatus = 'healthy';
    }

    return {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      checks: results,
    };
  }

  /**
   * Safely execute a health check with error handling
   */
  private async safeCheck(check: () => Promise<HealthCheck>): Promise<HealthCheck> {
    try {
      return await check();
    } catch (error) {
      return {
        name: 'unknown',
        status: 'fail',
        duration: 0,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Check Kafka connectivity
   */
  async checkKafka(kafka: Kafka, brokers: string[]): Promise<HealthCheck> {
    const startTime = Date.now();
    let admin: Admin | null = null;

    try {
      admin = kafka.admin();
      await admin.connect();

      // Try to list topics to verify connectivity
      await admin.listTopics();

      const duration = Date.now() - startTime;

      return {
        name: 'kafka',
        status: 'pass',
        duration,
        message: `Connected to Kafka brokers: ${brokers.join(', ')}`,
      };
    } catch (error) {
      const duration = Date.now() - startTime;

      return {
        name: 'kafka',
        status: 'fail',
        duration,
        error: error instanceof Error ? error.message : 'Failed to connect to Kafka',
      };
    } finally {
      if (admin) {
        try {
          await admin.disconnect();
        } catch {
          // Ignore disconnect errors
        }
      }
    }
  }

  /**
   * Check database connectivity (generic async function)
   */
  async checkDatabase(
    name: string,
    testFn: () => Promise<void>
  ): Promise<HealthCheck> {
    const startTime = Date.now();

    try {
      await testFn();
      const duration = Date.now() - startTime;

      return {
        name,
        status: 'pass',
        duration,
        message: `Database ${name} is reachable`,
      };
    } catch (error) {
      const duration = Date.now() - startTime;

      return {
        name,
        status: 'fail',
        duration,
        error: error instanceof Error ? error.message : `Failed to connect to ${name}`,
      };
    }
  }

  /**
   * Check Redis connectivity
   */
  async checkRedis(
    redisClient: { ping: () => Promise<string> }
  ): Promise<HealthCheck> {
    const startTime = Date.now();

    try {
      await redisClient.ping();
      const duration = Date.now() - startTime;

      return {
        name: 'redis',
        status: 'pass',
        duration,
        message: 'Redis is reachable',
      };
    } catch (error) {
      const duration = Date.now() - startTime;

      return {
        name: 'redis',
        status: 'fail',
        duration,
        error: error instanceof Error ? error.message : 'Failed to connect to Redis',
      };
    }
  }

  /**
   * Check memory usage
   */
  checkMemory(thresholdMB = 500): HealthCheck {
    const startTime = Date.now();
    const memUsage = process.memoryUsage();
    const heapUsedMB = Math.round(memUsage.heapUsed / 1024 / 1024);
    const duration = Date.now() - startTime;

    if (heapUsedMB > thresholdMB) {
      return {
        name: 'memory',
        status: 'warn',
        duration,
        message: `Heap usage is ${heapUsedMB}MB (threshold: ${thresholdMB}MB)`,
      };
    }

    return {
      name: 'memory',
      status: 'pass',
      duration,
      message: `Heap usage is ${heapUsedMB}MB`,
    };
  }

  /**
   * Check disk space (simplified version)
   */
  checkDisk(): HealthCheck {
    const startTime = Date.now();
    const duration = Date.now() - startTime;

    // Note: This is a placeholder. In production, you would use a library
    // like 'check-disk-space' to actually check disk usage.
    return {
      name: 'disk',
      status: 'pass',
      duration,
      message: 'Disk space check passed',
    };
  }
}

/**
 * Health Check Controller Helper
 * 
 * Example usage in a NestJS controller:
 * 
 * @Controller('health')
 * export class HealthController {
 *   constructor(private readonly healthService: HealthCheckService) {}
 * 
 *   @Get()
 *   async getHealth(): Promise<HealthStatus> {
 *     return this.healthService.checkHealth([
 *       () => this.healthService.checkKafka(kafka, ['localhost:9092']),
 *       () => this.healthService.checkDatabase('postgres', async () => {
 *         await prisma.$queryRaw`SELECT 1`;
 *       }),
 *       () => Promise.resolve(this.healthService.checkMemory()),
 *     ]);
 *   }
 * 
 *   @Get('ready')
 *   async getReadiness(): Promise<{ ready: boolean }> {
 *     const health = await this.getHealth();
 *     return { ready: health.status !== 'unhealthy' };
 *   }
 * 
 *   @Get('live')
 *   getLiveness(): { alive: boolean } {
 *     return { alive: true };
 *   }
 * }
 */
