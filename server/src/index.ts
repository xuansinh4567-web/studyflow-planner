import { createApp } from './app.js';
import { createDatabase } from './config/db.js';
import { env } from './config/env.js';

const db = createDatabase(env.DATABASE_URL || ':memory:');
const app = createApp(db, {
  jwtSecret: env.JWT_SECRET,
  geminiApiKey: env.GEMINI_API_KEY,
  geminiModel: env.GEMINI_MODEL,
  openaiApiKey: env.OPENAI_API_KEY,
  openaiModel: env.OPENAI_MODEL,
  googleClientId: env.GOOGLE_CLIENT_ID,
});

if (!process.env.VERCEL) {
  app.listen(env.PORT, () => {
    console.log(`[StudyPlanner API] listening on http://localhost:${env.PORT}`);
  });
}

export default app;
