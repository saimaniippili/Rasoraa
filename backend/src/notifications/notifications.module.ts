import { Global, Module } from '@nestjs/common';
import { EmailService } from './email.service.js';
import { OrderEventsService } from './order-events.service.js';

@Global()
@Module({
  providers: [EmailService, OrderEventsService],
  exports: [EmailService, OrderEventsService],
})
export class NotificationsModule {}
