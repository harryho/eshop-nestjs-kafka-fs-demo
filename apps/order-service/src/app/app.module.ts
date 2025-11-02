import { Module } from '@nestjs/common';
import { OrderModule } from './order/order.module.js';

@Module({
  imports: [OrderModule],
  controllers: [],
  providers: [],
})
export class AppModule {}