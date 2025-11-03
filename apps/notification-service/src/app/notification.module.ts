import { Module } from '@nestjs/common';
import { NotificationService } from './notification.service.js';
import { SendGridService } from './sendgrid.service.js';
import { NotificationController } from './notification.controller.js';

@Module({
  controllers: [NotificationController],
  providers: [NotificationService, SendGridService],
  exports: [NotificationService],
})
export class NotificationModule {}
