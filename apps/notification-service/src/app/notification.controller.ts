import { Controller, Get, Param, HttpCode, HttpStatus } from '@nestjs/common';
import { NotificationService } from './notification.service.js';
import { pino } from 'pino';

const logger = pino({ name: 'NotificationController' });

@Controller('notifications')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Get('/health')
  @HttpCode(HttpStatus.OK)
  health() {
    return { status: 'ok', service: 'notification-service' };
  }

  @Get('/:notificationId/status')
  @HttpCode(HttpStatus.OK)
  getNotificationStatus(@Param('notificationId') notificationId: string) {
    const status = this.notificationService.getNotificationStatus(notificationId);
    if (!status) {
      return { error: 'Notification not found' };
    }
    return status;
  }

  @Get('/customer/:customerId')
  @HttpCode(HttpStatus.OK)
  getCustomerNotifications(@Param('customerId') customerId: string) {
    const notifications = this.notificationService.getCustomerNotifications(customerId);
    return {
      customerId,
      count: notifications.length,
      notifications,
    };
  }
}
