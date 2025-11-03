import { Module } from '@nestjs/common';
import { CatalogController } from './catalog.controller.js';
import { CatalogService } from './catalog.service.js';
import { PrismaService } from './prisma.service.js';
import { RedisService } from './redis.service.js';
import { InventoryClientService } from './inventory-client.service.js';

@Module({
  controllers: [CatalogController],
  providers: [
    CatalogService,
    PrismaService,
    RedisService,
    InventoryClientService,
  ],
  exports: [CatalogService],
})
export class CatalogModule {}
