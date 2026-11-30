import dotenv from 'dotenv';
dotenv.config();

import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  VALKEY_URL: z.string().default('redis://localhost:6379'),
  KAFKA_BROKERS: z.string().default('localhost:9092'),
  KAFKA_USERNAME: z.string().optional().default(''),
  KAFKA_PASSWORD: z.string().optional().default(''),
  KAFKA_CLIENT_ID: z.string().default('schedula'),
  KAFKA_SSL: z.enum(['true', 'false']).default('false'),
  KAFKA_CA_CERT: z.string().optional().default(''),
  KAFKA_CA_CERT_PATH: z.string().optional().default(''),
  SESSION_SECRET: z.string().default('schedula_production_super_secret_jwt_key_at_least_32_chars_long_2026'),
  NEXT_PUBLIC_APP_URL: z.string().default('http://localhost:3000'),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.string().default('587'),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASSWORD: z.string().optional().default(''),
  SMTP_FROM: z.string().default('Schedula Notifications <notifications@schedula.app>'),
});

export const env = envSchema.parse({
  DATABASE_URL: process.env.DATABASE_URL,
  VALKEY_URL: process.env.VALKEY_URL || 'redis://localhost:6379',
  KAFKA_BROKERS: process.env.KAFKA_BROKERS || 'localhost:9092',
  KAFKA_USERNAME: process.env.KAFKA_USERNAME || '',
  KAFKA_PASSWORD: process.env.KAFKA_PASSWORD || '',
  KAFKA_CLIENT_ID: process.env.KAFKA_CLIENT_ID || 'schedula',
  KAFKA_SSL: (process.env.KAFKA_SSL || 'false') as 'true' | 'false',
  KAFKA_CA_CERT: process.env.KAFKA_CA_CERT || '',
  KAFKA_CA_CERT_PATH: process.env.KAFKA_CA_CERT_PATH || '',
  SESSION_SECRET: process.env.SESSION_SECRET || 'schedula_production_super_secret_jwt_key_at_least_32_chars_long_2026',
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: process.env.SMTP_PORT || '587',
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASSWORD: process.env.SMTP_PASSWORD || '',
  SMTP_FROM: process.env.SMTP_FROM || 'Schedula Notifications <notifications@schedula.app>',
});
