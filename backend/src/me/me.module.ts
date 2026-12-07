import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { MeController } from './me.controller.js';

@Module({ imports: [AuthModule], controllers: [MeController], providers: [JwtAuthGuard] })
export class MeModule {}
