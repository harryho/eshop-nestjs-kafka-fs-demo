import { Module } from '@nestjs/common';
import { AnalyticsController } from './analytics.controller.js';
import { AnalyticsService } from './analytics.service.js';
import { EventIngestService } from './event-ingest.service.js';
import { PrismaService } from './prisma.service.js';

@Module({
  controllers: [AnalyticsController],
  providers: [
    AnalyticsService,
    EventIngestService,
    PrismaService,
  ],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
