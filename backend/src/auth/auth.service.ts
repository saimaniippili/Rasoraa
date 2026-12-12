import {
  BadRequestException,
  ConflictException,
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
import { EmailService } from '../notifications/email.service.js';
import { AdminLoginDto, RequestOtpDto, UpdateProfileDto, VerifyOtpDto } from './auth.dto.js';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly emailService: EmailService,
  ) {}

  normalizePhone(phone: string) {
    const digits = phone.replace(/\D/g, '');
    const international = digits.length === 10 ? '91' + digits : digits;
    if (!/^[1-9]\d{7,14}$/.test(international)) {
      throw new BadRequestException('Enter a valid phone number with country code.');
    }
    return '+' + international;
  }

  normalizeEmail(email: string) {
    const clean = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      throw new BadRequestException('Enter a valid email address.');
    }
    return clean;
  }

  private resolveTarget(dto: RequestOtpDto): { channel: 'email' | 'phone'; key: string; display: string } {
    if (dto.email?.trim()) {
      const email = this.normalizeEmail(dto.email);
      return { channel: 'email', key: `email:${email}`, display: email };
    }
    if (dto.phone?.trim()) {
      const phone = this.normalizePhone(dto.phone);
      return { channel: 'phone', key: phone, display: phone };
    }
    throw new BadRequestException('Enter either an email address or a mobile number.');
  }

  private otpHash(identifier: string, code: string) {
    return createHmac('sha256', this.config.getOrThrow<string>('OTP_HASH_SECRET'))
      .update(identifier + ':' + code)
      .digest('hex');
  }

  private async deliverSmsOtp(phone: string, code: string): Promise<boolean> {
    const provider = this.config.get<string>('OTP_PROVIDER', 'console').toLowerCase();
    if (provider === 'fast2sms') {
      const apiKey = this.config.get<string>('FAST2SMS_API_KEY', '').trim();
      if (!apiKey) throw new ServiceUnavailableException('FAST2SMS_API_KEY is missing.');
      const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: { authorization: apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          route: 'otp',
          variables_values: code,
          numbers: phone.replace(/\D/g, '').slice(-10),
        }),
      });
      if (!res.ok) throw new ServiceUnavailableException('Could not send SMS OTP via Fast2SMS.');
      return true;
    }

    if (provider === 'twilio') {
      const sid = this.config.get<string>('TWILIO_ACCOUNT_SID', '').trim();
      const token = this.config.get<string>('TWILIO_AUTH_TOKEN', '').trim();
      const from = this.config.get<string>('TWILIO_FROM', '').trim();
      if (!sid || !token || !from) throw new ServiceUnavailableException('Twilio SMS credentials are missing.');
      const body = new URLSearchParams({
        To: phone,
        From: from,
        Body: `${code} is your RASORAA verification code. Valid for 5 minutes.`,
      });
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: 'POST',
        headers: {
          Authorization: 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64'),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      });
      if (!res.ok) throw new ServiceUnavailableException('Could not send SMS OTP via Twilio.');
      return true;
    }

    const allowDemo =
      this.config.get<string>('NODE_ENV') !== 'production' ||
      this.config.get<string>('OTP_DEMO_MODE', 'false').toLowerCase() === 'true';
    if (allowDemo) {
      this.logger.warn('OTP for ' + phone.slice(-4).padStart(phone.length, '*') + ': ' + code);
      return false;
    }
    throw new ServiceUnavailableException(
      'SMS OTP gateway is not configured yet. Please sign in with Email OTP or configure FAST2SMS_API_KEY / Twilio.',
    );
  }

  async requestOtp(dto: RequestOtpDto) {
    const target = this.resolveTarget(dto);
    const now = new Date();
    const existing = await this.prisma.otpChallenge.findUnique({ where: { phone: target.key } });
    const inWindow = existing && now.getTime() - existing.windowStartedAt.getTime() < 60 * 60 * 1000;
    if (existing && now.getTime() - existing.lastSentAt.getTime() < 30 * 1000) {
      throw new HttpException('Wait 30 seconds before requesting another code.', HttpStatus.TOO_MANY_REQUESTS);
    }
    if (inWindow && existing.sentCount >= 5) {
      throw new HttpException('Too many codes requested. Try again in an hour.', HttpStatus.TOO_MANY_REQUESTS);
    }

    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const codeHash = this.otpHash(target.key, code);
    await this.prisma.otpChallenge.upsert({
      where: { phone: target.key },
      create: {
        phone: target.key,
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

    let deliveredExternally = false;
    if (target.channel === 'email') {
      deliveredExternally = await this.emailService.sendOtpEmail(target.display, code);
      if (!deliveredExternally && this.config.get<string>('NODE_ENV') === 'production' && this.config.get<string>('OTP_DEMO_MODE', 'false').toLowerCase() !== 'true') {
        throw new ServiceUnavailableException('Email OTP provider is not configured yet. Set EMAIL_PROVIDER=brevo or resend.');
      }
    } else {
      deliveredExternally = await this.deliverSmsOtp(target.display, code);
    }

    const showDevOtp =
      !deliveredExternally &&
      (this.config.get<string>('NODE_ENV') !== 'production' ||
        this.config.get<string>('OTP_DEMO_MODE', 'false').toLowerCase() === 'true');

    return {
      channel: target.channel,
      message:
        target.channel === 'email'
          ? 'A 6-digit verification code has been sent to your email.'
          : 'A 6-digit verification code has been sent via SMS.',
      ...(showDevOtp ? { devOtp: code } : {}),
    };
  }

  async verifyOtp(dto: VerifyOtpDto) {
    const target = this.resolveTarget(dto);
    const challenge = await this.prisma.otpChallenge.findUnique({ where: { phone: target.key } });
    const now = new Date();
    if (!challenge || challenge.consumedAt || challenge.expiresAt <= now) {
      throw new UnauthorizedException('The code is invalid or expired. Request a new code.');
    }
    if (challenge.attemptCount >= 5) {
      throw new HttpException('Too many attempts. Request a new code.', HttpStatus.TOO_MANY_REQUESTS);
    }

    const expected = Buffer.from(challenge.codeHash, 'hex');
    const provided = Buffer.from(this.otpHash(target.key, dto.code), 'hex');
    if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) {
      await this.prisma.otpChallenge.update({
        where: { phone: target.key },
        data: { attemptCount: { increment: 1 } },
      });
      throw new UnauthorizedException('The code is invalid or expired.');
    }

    const consumed = await this.prisma.otpChallenge.updateMany({
      where: { phone: target.key, codeHash: challenge.codeHash, consumedAt: null, expiresAt: { gt: now } },
      data: { consumedAt: now },
    });
    if (consumed.count !== 1) throw new UnauthorizedException('The code was already used. Request a new code.');

    const trimmedName = dto.name?.trim();
    const user =
      target.channel === 'email'
        ? await this.prisma.user.upsert({
            where: { email: target.display },
            create: { email: target.display, role: UserRole.CUSTOMER, ...(trimmedName ? { name: trimmedName } : {}) },
            update: { ...(trimmedName ? { name: trimmedName } : {}) },
            select: { id: true, name: true, phone: true, email: true, role: true },
          })
        : await this.prisma.user.upsert({
            where: { phone: target.display },
            create: { phone: target.display, role: this.roleFor(target.display), ...(trimmedName ? { name: trimmedName } : {}) },
            update: { role: this.roleFor(target.display), ...(trimmedName ? { name: trimmedName } : {}) },
            select: { id: true, name: true, phone: true, email: true, role: true },
          });
    const token = await this.jwt.signAsync({ sub: user.id, phone: user.phone, email: user.email, role: user.role });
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

  async updateUser(userId: string, dto: UpdateProfileDto) {
    const data: { name?: string | null; email?: string | null; phone?: string | null } = {};
    if (dto.name !== undefined) {
      data.name = dto.name.trim() || null;
    }
    if (dto.email !== undefined) {
      const normalizedEmail = dto.email.trim().toLowerCase();
      data.email = normalizedEmail || null;
    }
    if (dto.phone !== undefined) {
      const trimmedPhone = dto.phone.trim();
      data.phone = trimmedPhone ? this.normalizePhone(trimmedPhone) : null;
    }

    try {
      return await this.prisma.user.update({
        where: { id: userId },
        data,
        select: { id: true, name: true, phone: true, email: true, role: true },
      });
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code;
      if (code === 'P2002') {
        throw new ConflictException('That email or phone number is already linked to another account.');
      }
      throw error;
    }
  }
}
