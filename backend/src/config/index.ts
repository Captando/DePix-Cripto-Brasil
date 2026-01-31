import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  // Database
  DATABASE_URL: z.string(),

  // Redis
  REDIS_URL: z.string().default('redis://localhost:6379'),

  // Server
  PORT: z.string().default('3000').transform(Number),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),

  // JWT
  JWT_SECRET: z.string(),
  JWT_EXPIRES_IN: z.string().default('7d'),

  // Asaas
  ASAAS_API_KEY: z.string(),
  ASAAS_API_URL: z.string().default('https://sandbox.asaas.com/api/v3'),
  ASAAS_WEBHOOK_SECRET: z.string().optional(),

  // OpenNode
  OPENNODE_API_KEY: z.string().optional(),
  OPENNODE_API_URL: z.string().default('https://api.opennode.com/v1'),

  // Binance
  BINANCE_API_KEY: z.string().optional(),
  BINANCE_API_SECRET: z.string().optional(),

  // Business
  SPREAD_PERCENT: z.string().default('2').transform(Number),
  QUOTE_TTL_SECONDS: z.string().default('300').transform(Number),
  PIX_EXPIRATION_MINUTES: z.string().default('30').transform(Number),

  // Limits
  DEFAULT_DAILY_LIMIT_BRL: z.string().default('1000').transform(Number),
  DEFAULT_MONTHLY_LIMIT_BRL: z.string().default('5000').transform(Number),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:');
  console.error(parsed.error.format());
  process.exit(1);
}

export const config = parsed.data;

export const isDev = config.NODE_ENV === 'development';
export const isProd = config.NODE_ENV === 'production';
