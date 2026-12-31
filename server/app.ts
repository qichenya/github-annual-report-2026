import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { AIService } from './services/ai';
import { GitHubApiError, GitHubService } from './services/github';
import type { AICommentRequest, AICommentResponse, ErrorResponse, GitHubGraphQLRequest } from './types';
import type { AppConfig } from './utils/env';
import { logger } from './utils/logger';
import { ensureHttps } from './utils/url';

function getOAuthRedirectUri(requestUrl: string, config: AppConfig): string {
  if (config.OAUTH_REDIRECT_URI) {
    return ensureHttps(new URL(config.OAUTH_REDIRECT_URI)).toString();
  }
  return `${getPublicOrigin(requestUrl, config)}/auth/callback`;
}

function getPublicOrigin(requestUrl: string, config: AppConfig): string {
  const configuredOrigin = config.CORS_ORIGIN || new URL(requestUrl).origin;
  return ensureHttps(new URL(configuredOrigin)).origin;
}

function sseResponse(stream: AsyncIterable<string>): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const chunk of stream) {
          controller.enqueue(encoder.encode(chunk));
        }
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
  });

  return new Response(body, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
    },
  });
}

/**
 * Platform-neutral HTTP application shared by the Bun server and the
 * Cloudflare Worker entry point.
 */
export function createApp(config: AppConfig): Hono {
  const app = new Hono();

  if (config.CORS_ORIGIN) {
    app.use('*', cors({
      origin: config.CORS_ORIGIN,
      credentials: true,
      allowMethods: ['GET', 'POST', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization'],
    }));
  }

  app.get('/api/health', (c) => c.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'github-annual-report-api',
  }));

  app.get('/auth/github', (c) => {
    if (!config.OAUTH_CLIENT_ID) {
      logger.error('OAUTH_CLIENT_ID is not configured');
      return c.json<ErrorResponse>({ error: 'GitHub OAuth is not configured properly' }, 500);
    }

    const redirectUri = getOAuthRedirectUri(c.req.url, config);
    const params = new URLSearchParams({
      client_id: config.OAUTH_CLIENT_ID,
      redirect_uri: redirectUri,
      scope: 'read:user user:email',
    });
    const authUrl = `https://github.com/login/oauth/authorize?${params.toString()}`;

    logger.info(`Redirecting to GitHub OAuth: ${authUrl.replace(config.OAUTH_CLIENT_ID, 'CLIENT_ID_HIDDEN')}`);
    return c.redirect(authUrl, 302);
  });

  app.get('/auth/callback', async (c) => {
    const code = c.req.query('code');

    if (!code) {
      logger.warn('OAuth callback received without code');
      return c.json<ErrorResponse>({ error: 'No authorization code provided' }, 400);
    }

    try {
      logger.info('Exchanging OAuth code for token');
      const accessToken = await GitHubService.exchangeCodeForToken(
        code,
        config,
        getOAuthRedirectUri(c.req.url, config)
      );

      const appOrigin = getPublicOrigin(c.req.url, config);
      const redirectUrl = new URL('/', appOrigin);
      redirectUrl.searchParams.set('token', accessToken);

      logger.info('OAuth successful, redirecting to frontend');
      return c.redirect(redirectUrl.toString(), 302);
    } catch (error) {
      logger.error('OAuth callback failed:', error);
      const message = error instanceof Error ? error.message : 'Failed to authenticate with GitHub';
      return c.json<ErrorResponse>({ error: message }, 500);
    }
  });

  app.post('/api/graphql', async (c) => {
    const { query, variables, token } = await c.req.json<GitHubGraphQLRequest>();

    if (!token) {
      logger.warn('GraphQL request without token');
      return c.json<ErrorResponse>({ error: 'Authentication token required' }, 401);
    }
    if (!query) {
      logger.warn('GraphQL request without query');
      return c.json<ErrorResponse>({ error: 'GraphQL query required' }, 400);
    }

    try {
      logger.debug('Executing GitHub GraphQL query');
      const data = await GitHubService.queryGraphQL(query, variables, token, config);
      return c.json(data);
    } catch (error) {
      logger.error('GraphQL query failed:', error);
      const status = error instanceof GitHubApiError ? error.status : 500;
      const message = error instanceof Error ? error.message : 'Failed to query GitHub API';
      return new Response(JSON.stringify({ error: message } satisfies ErrorResponse), {
        status,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  });

  app.post('/api/ai-comment', async (c) => {
    const request = await c.req.json<AICommentRequest>();

    if (!request.persona) {
      logger.warn('AI comment request without persona');
      return c.json<ErrorResponse>({ error: 'Persona required' }, 400);
    }

    try {
      logger.debug(`Generating AI comment for persona: ${request.persona}`);
      const comment = await AIService.generateComment(request, config);
      const response: AICommentResponse = { comment };
      return c.json(response);
    } catch (error) {
      logger.error('AI comment generation failed:', error);
      return c.json<ErrorResponse>({ error: 'Failed to generate comment' }, 500);
    }
  });

  app.post('/api/ai-comment/stream', async (c) => {
    const request = await c.req.json<AICommentRequest>();

    if (!request.persona) {
      return c.json<ErrorResponse>({ error: 'Persona required' }, 400);
    }

    return sseResponse(AIService.generateCommentStream(
      request.persona,
      request.style,
      request.stats,
      config
    ));
  });

  app.post('/api/ai-analysis/stream', async (c) => {
    const { commits, repositories, style } = await c.req.json<{
      commits: Array<{ message: string; date: string }>;
      repositories: Array<{
        name: string;
        description: string;
        language: string;
        commits2026: number;
        stargazerCount: number;
        recentCommits: Array<{ message: string }>;
      }>;
      style?: string;
    }>();

    if (!commits || !repositories) {
      logger.warn('AI analysis request without commits or repositories');
      return c.json<ErrorResponse>({ error: 'Commits and repositories required' }, 400);
    }

    return sseResponse(AIService.generateAnalysisStream(commits, repositories, style, config));
  });

  app.get('/api/debug/config', (c) => c.json({
    hasClientId: !!config.OAUTH_CLIENT_ID,
    hasClientSecret: !!config.OAUTH_CLIENT_SECRET,
    redirectUri: config.OAUTH_REDIRECT_URI || 'derived from request origin',
    corsOrigin: config.CORS_ORIGIN || 'same origin',
    oauthApiUrl: config.OAUTH_API_URL,
    oauthTokenUrl: config.OAUTH_TOKEN_URL,
    hasAiKey: !!config.AI_API_KEY,
    environment: config.NODE_ENV,
  }));

  app.notFound((c) => c.json<ErrorResponse>({
    error: 'Resource not found',
    code: 'NOT_FOUND',
  }, 404));

  app.onError((error, c) => {
    logger.error('Unhandled request error:', error);
    if (error instanceof SyntaxError) {
      return c.json<ErrorResponse>({ error: 'Invalid request format', code: 'PARSE' }, 400);
    }
    return c.json<ErrorResponse>({
      error: error.message || 'Internal server error',
      code: 'INTERNAL_ERROR',
    }, 500);
  });

  return app;
}
