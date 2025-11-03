import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { pino } from 'pino';

const logger = pino({ name: 'RedisService' });

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private client: Redis;
  private readonly DEFAULT_TTL = 300; // 5 minutes for lists
  private readonly PRODUCT_TTL = 3600; // 1 hour for individual products

  async onModuleInit() {
    try {
      this.client = new Redis({
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379'),
        password: process.env.REDIS_PASSWORD,
        retryStrategy: (times) => {
          const delay = Math.min(times * 50, 2000);
          return delay;
        },
      });

      this.client.on('connect', () => {
        logger.info('Connected to Redis');
      });

      this.client.on('error', (err) => {
        logger.error({ err }, 'Redis error');
      });
    } catch (error) {
      logger.error({ err: error }, 'Failed to initialize Redis client');
      throw error;
    }
  }

  async onModuleDestroy() {
    if (this.client) {
      await this.client.quit();
      logger.info('Disconnected from Redis');
    }
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const value = await this.client.get(key);
      if (!value) return null;
      return JSON.parse(value) as T;
    } catch (error) {
      logger.error({ err: error, key }, 'Failed to get from cache');
      return null;
    }
  }

  async set(key: string, value: any, ttl?: number): Promise<void> {
    try {
      const serialized = JSON.stringify(value);
      if (ttl) {
        await this.client.setex(key, ttl, serialized);
      } else {
        await this.client.set(key, serialized);
      }
    } catch (error) {
      logger.error({ err: error, key }, 'Failed to set cache');
    }
  }

  async del(key: string): Promise<void> {
    try {
      await this.client.del(key);
    } catch (error) {
      logger.error({ err: error, key }, 'Failed to delete from cache');
    }
  }

  async delPattern(pattern: string): Promise<void> {
    try {
      const keys = await this.client.keys(pattern);
      if (keys.length > 0) {
        await this.client.del(...keys);
        logger.info(`Deleted ${keys.length} keys matching pattern: ${pattern}`);
      }
    } catch (error) {
      logger.error({ err: error, pattern }, 'Failed to delete pattern from cache');
    }
  }

  getDefaultTTL(): number {
    return this.DEFAULT_TTL;
  }

  getProductTTL(): number {
    return this.PRODUCT_TTL;
  }
}
