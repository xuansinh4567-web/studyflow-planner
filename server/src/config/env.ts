import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: '../.env' });
dotenv.config();

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3001),
  JWT_SECRET: z
    .string()
    .optional()
    .transform((v) => (v && v.trim().length >= 12 ? v.trim() : 'dev-study-planner-secret-key-2026')),
  DB_PATH: z.string().min(1).default('./data/study.db'),
  TURSO_DATABASE_URL: z.string().optional().default(''),
  TURSO_AUTH_TOKEN: z.string().optional().default(''),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().min(1).default('gemini-3.5-flash-lite'),
  OPENAI_API_KEY: z.string().optional().default(''),
  OPENAI_MODEL: z.string().min(1).default('gpt-4o-mini'),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
});

export const env = EnvSchema.parse(process.env);
