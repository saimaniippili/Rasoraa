import {
  BadRequestException,
  Injectable,
  Logger,
  HttpException,
  HttpStatus,
  UnauthorizedException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@prisma/client';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { AdminLoginDto, RequestOtpDto, VerifyOtpDto } from './auth.dto.js';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  normalizePhone(phone: string) {
    const digits = phone.replace(/\D/g, '');
    const international = digits.length === 10 ? '91' + digits : digits;
    if (!/^[1-9]\d{7,14}$/.test(international)) {
      throw new BadRequestException('Enter a valid phone number with country code.');
    }
    return '+' + international;
  }

  private otpHash(phone: string, code: string) {
    return createHmac('sha256', this.config.getOrThrow<string>('OTP_HASH_SECRET'))
      .update(phone + ':' + code)
      .digest('hex');
  }

  private async deliverOtp(phone: string, code: string) {
    const provider = this.config.get<string>('OTP_PROVIDER', 'console');
    if (provider === 'console' && this.config.get<string>('NODE_ENV') !== 'production') {
      this.logger.warn('Local development OTP for ' + phone.slice(-4).padStart(phone.length, '*') + ': ' + code);
      return;
    }
    throw new ServiceUnavailableException('SMS OTP delivery is not configured for this environment.');
  }

  async requestOtp(dto: RequestOtpDto) {
    const phone = this.normalizePhone(dto.phone);
    const now = new Date();
    const existing = await this.prisma.otpChallenge.findUnique({ where: { phone } });
    const inWindow = existing && now.getTime() - existing.windowStartedAt.getTime() < 60 * 60 * 1000;
    if (existing && now.getTime() - existing.lastSentAt.getTime() < 30 * 1000) {
      throw new HttpException('Wait 30 seconds before requesting another code.', HttpStatus.TOO_MANY_REQUESTS);
    }
    if (inWindow && existing.sentCount >= 5) {
      throw new HttpException('Too many codes requested. Try again in an hour.', HttpStatus.TOO_MANY_REQUESTS);
    }

    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const codeHash = this.otpHash(phone, code);
    await this.prisma.otpChallenge.upsert({
      where: { phone },
      create: {
        phone,
        codeHash,
        expiresAt: new Date(now.getTime() + 5 * 60 * 1000),
        attemptCount: 0,
        sentCount: 1,
        windowStartedAt: now,
        lastSentAt: now,
      },
      update: {
        codeHash,
        expiresAt: new Date(now.getTime() + 5 * 60 * 1000),
        attemptCount: 0,
        sentCount: inWindow ? { increment: 1 } : 1,
        windowStartedAt: inWindow ? undefined : now,
        lastSentAt: now,
        consumedAt: null,
      },
    });
    await this.deliverOtp(phone, code);
    const isLocalConsole =
      this.config.get<string>('OTP_PROVIDER', 'console') === 'console' &&
      this.config.get<string>('NODE_ENV') !== 'production';
    return {
      message: 'If this number can receive a code, an OTP has been sent.',
      ...(isLocalConsole ? { devOtp: code } : {}),
    };
  }

  async verifyOtp(dto: VerifyOtpDto) {
    const phone = this.normalizePhone(dto.phone);
    const challenge = await this.prisma.otpChallenge.findUnique({ where: { phone } });
    const now = new Date();
    if (!challenge || challenge.consumedAt || challenge.expiresAt <= now) {
      throw new UnauthorizedException('The code is invalid or expired. Request a new code.');
    }
    if (challenge.attemptCount >= 5) {
      throw new HttpException('Too many attempts. Request a new code.', HttpStatus.TOO_MANY_REQUESTS);
    }

    const expected = Buffer.from(challenge.codeHash, 'hex');
    const provided = Buffer.from(this.otpHash(phone, dto.code), 'hex');
    if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) {
      await this.prisma.otpChallenge.update({
        where: { phone },
        data: { attemptCount: { increment: 1 } },
      });
      throw new UnauthorizedException('The code is invalid or expired.');
    }

    const consumed = await this.prisma.otpChallenge.updateMany({
      where: { phone, codeHash: challenge.codeHash, consumedAt: null, expiresAt: { gt: now } },
      data: { consumedAt: now },
    });
    if (consumed.count !== 1) throw new UnauthorizedException('The code was already used. Request a new code.');

    const role = this.roleFor(phone);
    const trimmedName = dto.name?.trim();
    const user = await this.prisma.user.upsert({
      where: { phone },
      create: { phone, role, ...(trimmedName ? { name: trimmedName } : {}) },
      update: { role, ...(trimmedName ? { name: trimmedName } : {}) },
      select: { id: true, name: true, phone: true, email: true, role: true },
    });
    const token = await this.jwt.signAsync({ sub: user.id, phone: user.phone, role: user.role });
    return { user, token };
  }

  private roleFor(phone: string): UserRole {
    const configured = (key: string) =>
      (this.config.get<string>(key, '') ?? '')
        .split(',')
        .map((value) => {
          try {
            return this.normalizePhone(value.trim());
          } catch {
            return '';
          }
        });
    if (configured('ADMIN_PHONES').includes(phone)) return UserRole.ADMIN;
    if (configured('STAFF_PHONES').includes(phone)) return UserRole.STAFF;
    return UserRole.CUSTOMER;
  }

  async adminLogin(dto: AdminLoginDto) {
    const expectedUser = this.config.get<string>('ADMIN_USERNAME', 'admin');
    const expectedPass = this.config.get<string>('ADMIN_PASSWORD', '');
    if (!expectedPass) {
      throw new ServiceUnavailableException('Owner password login is not configured on the server.');
    }

    const userMatch =
      dto.username.trim().length === expectedUser.length &&
      timingSafeEqual(Buffer.from(dto.username.trim()), Buffer.from(expectedUser));
    const passMatch =
      dto.password.length === expectedPass.length &&
      timingSafeEqual(Buffer.from(dto.password), Buffer.from(expectedPass));

    if (!userMatch || !passMatch) {
      throw new UnauthorizedException('Invalid owner username or password.');
    }

    const adminPhones = this.config.get<string>('ADMIN_PHONES', '+919484594845').split(',');
    let ownerPhone = '+919484594845';
    try {
      ownerPhone = this.normalizePhone(adminPhones[0]?.trim() || '+919484594845');
    } catch {}

    const user = await this.prisma.user.upsert({
      where: { phone: ownerPhone },
      create: { phone: ownerPhone, name: 'Rasoraa Owner', role: UserRole.ADMIN },
      update: { role: UserRole.ADMIN },
      select: { id: true, name: true, phone: true, email: true, role: true },
    });
    const token = await this.jwt.signAsync({ sub: user.id, phone: user.phone, role: user.role });
    return { user, token };
  }

  async getUser(userId: string) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { id: true, name: true, phone: true, email: true, role: true },
    });
  }
}
