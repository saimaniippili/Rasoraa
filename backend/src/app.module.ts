import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module.js';
import { DeliveryModule } from './delivery/delivery.module.js';
import { MeModule } from './me/me.module.js';
import { HealthController } from './health.controller.js';
import { MenuModule } from './menu/menu.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ReservationsModule } from './reservations/reservations.module.js';
import { RiderModule } from './rider/rider.module.js';
import { StaffModule } from './staff/staff.module.js';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), PrismaModule, NotificationsModule, AuthModule, DeliveryModule, MeModule, MenuModule, OrdersModule, ReservationsModule, RiderModule, StaffModule],
  controllers: [HealthController],
})
export class AppModule {}
