export interface AppConfig {
  PORT: number;
  CORS_ORIGIN: string;

  OAUTH_CLIENT_ID: string;
  OAUTH_CLIENT_SECRET: string;
  OAUTH_REDIRECT_URI: string;
  OAUTH_API_URL: string;
  OAUTH_TOKEN_URL: string;

  AI_API_KEY: string;
  AI_API_URL: string;
  AI_MODEL: string;

  NODE_ENV: string;
}

function readString(source: Record<string, unknown>, key: string, fallback = ''): string {
  const value = source[key];
  return typeof value === 'string' && value.length > 0 ? value : fallback;
}

/**
 * Reads configuration from either Node's process.env or the Cloudflare
 * Worker bindings object. Redirect/CORS values are optional so the Worker
 * can derive them from the incoming request when deployed.
 */
export function loadConfig(source: Record<string, unknown>): AppConfig {
  return {
    PORT: Number(readString(source, 'PORT', '3000')) || 3000,
    CORS_ORIGIN: readString(source, 'CORS_ORIGIN'),

    OAUTH_CLIENT_ID: readString(source, 'OAUTH_CLIENT_ID'),
    OAUTH_CLIENT_SECRET: readString(source, 'OAUTH_CLIENT_SECRET'),
    OAUTH_REDIRECT_URI: readString(source, 'OAUTH_REDIRECT_URI'),
    OAUTH_API_URL: readString(source, 'OAUTH_API_URL', 'https://api.github.com/graphql'),
    OAUTH_TOKEN_URL: readString(source, 'OAUTH_TOKEN_URL', 'https://github.com/login/oauth/access_token'),

    AI_API_KEY: readString(source, 'AI_API_KEY'),
    AI_API_URL: readString(source, 'AI_API_URL', 'https://api.openai.com/v1'),
    AI_MODEL: readString(source, 'AI_MODEL', 'gpt-4o-mini'),

    NODE_ENV: readString(source, 'NODE_ENV', 'development'),
  };
}

export function validateConfig(config: AppConfig): void {
  const required: Array<keyof AppConfig> = [
    'OAUTH_CLIENT_ID',
    'OAUTH_CLIENT_SECRET',
  ];
  const missing = required.filter((key) => !config[key]);

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}\n` +
      'Please check your .env file or environment configuration.'
    );
  }
}
