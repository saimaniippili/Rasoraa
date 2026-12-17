import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { json, urlencoded, type NextFunction, type Request, type Response } from 'express';
import { AppModule } from './app.module.js';

const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const MAX_RATE_BUCKETS = 10_000;

setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of rateBuckets.entries()) {
    if (now > bucket.resetAt) {
      rateBuckets.delete(key);
    }
  }
}, 60_000).unref();

function apiSecurityAndRateLimit(req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  if (req.path === '/api/health' || req.path === '/api/staff/orders/stream') {
    return next();
  }

  const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip || 'unknown';
  const isAuthRoute = req.path.startsWith('/api/auth');
  const limit = isAuthRoute ? 30 : 240;
  const now = Date.now();
  const key = `${ip}:${isAuthRoute ? 'auth' : 'api'}`;
  const bucket = rateBuckets.get(key);

  if (!bucket || now > bucket.resetAt) {
    if (rateBuckets.size >= MAX_RATE_BUCKETS) {
      rateBuckets.clear();
    }
    rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
    return next();
  }
  bucket.count += 1;
  if (bucket.count > limit) {
    return res.status(429).json({ message: 'Too many requests. Please wait a moment and try again.' });
  }
  return next();
}

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  process.on('unhandledRejection', (reason) => {
    logger.error(`Unhandled promise rejection: ${reason instanceof Error ? reason.stack : String(reason)}`);
  });
  process.on('uncaughtException', (err) => {
    logger.error(`Uncaught exception: ${err.stack || err.message}`);
  });

  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  app.use(json({ limit: '6mb' }));
  app.use(urlencoded({ extended: true, limit: '6mb' }));
  app.use(apiSecurityAndRateLimit);
  app.setGlobalPrefix('api');
  const rawOrigins = process.env.WEB_ORIGIN ?? 'http://localhost:5173';
  const origins = rawOrigins === '*' ? true : rawOrigins.split(',').map((o) => o.trim()).filter(Boolean);
  app.enableCors({ origin: origins, credentials: true });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  await app.listen(Number(process.env.PORT ?? 3001));
}
await bootstrap();
