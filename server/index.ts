import { createApp } from './app';
import { loadConfig, validateConfig } from './utils/env';
import { logger } from './utils/logger';

const config = loadConfig(process.env);

// Keep the standalone Bun server convenient for local development.
config.CORS_ORIGIN ||= 'http://localhost:5173';
config.OAUTH_REDIRECT_URI ||= `http://localhost:${config.PORT}/auth/callback`;

try {
  validateConfig(config);
  logger.info('Environment variables validated successfully');
} catch (error) {
  logger.error('Environment validation failed:', error instanceof Error ? error.message : error);
  process.exit(1);
}

const app = createApp(config);
const server = Bun.serve({
  port: config.PORT,
  fetch: (request) => app.fetch(request),
});

logger.info(`🚀 Server running at ${server.hostname}:${server.port}`);
logger.info(`📡 CORS enabled for: ${config.CORS_ORIGIN}`);
logger.info(`🔐 GitHub OAuth configured: ${config.OAUTH_CLIENT_ID ? '✓' : '✗'}`);
logger.info(`🤖 AI Service configured: ${config.AI_API_KEY ? '✓' : '✗ (using fallback)'}`);
logger.info(`🌍 Environment: ${config.NODE_ENV}`);
