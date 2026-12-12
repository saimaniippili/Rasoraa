import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { RiderController } from './rider.controller.js';
import { RiderService } from './rider.service.js';

@Module({
  imports: [AuthModule],
  controllers: [RiderController],
  providers: [RiderService],
})
export class RiderModule {}
