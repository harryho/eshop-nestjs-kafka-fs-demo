import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { pino } from 'pino';

const logger = pino({ name: 'PrismaService' });

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    try {
      await this.$connect();
      logger.info('Connected to Analytics database');
    } catch (error) {
      logger.error({ err: error }, 'Failed to connect to database');
      throw error;
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
    logger.info('Disconnected from Analytics database');
  }
}
