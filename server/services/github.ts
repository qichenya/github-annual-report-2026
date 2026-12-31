import type { AppConfig } from '../utils/env';
import { logger } from '../utils/logger';
import type { GitHubOAuthTokenResponse } from '../types';

// GitHub requires a User-Agent on API requests. Cloudflare Workers does not add
// one automatically, unlike Bun and Node, so set it explicitly for every call.
const GITHUB_USER_AGENT = 'github-annual-report-2026/1.0';

export class GitHubApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = 'GitHubApiError';
  }
}

export class GitHubService {
  static async exchangeCodeForToken(
    code: string,
    config: AppConfig,
    redirectUri: string
  ): Promise<string> {
    try {
      const response = await fetch(config.OAUTH_TOKEN_URL, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'User-Agent': GITHUB_USER_AGENT,
        },
        body: JSON.stringify({
          client_id: config.OAUTH_CLIENT_ID,
          client_secret: config.OAUTH_CLIENT_SECRET,
          code,
          redirect_uri: redirectUri,
        }),
      });

      const data = await response.json() as GitHubOAuthTokenResponse & {
        error?: string;
        error_description?: string;
      };

      if (!response.ok || data.error || !data.access_token) {
        throw new Error(data.error_description || data.error || `GitHub token exchange returned ${response.status}`);
      }

      return data.access_token;
    } catch (error) {
      logger.error('Failed to exchange code for token:', error);
      throw new Error('Failed to authenticate with GitHub');
    }
  }

  static async queryGraphQL(
    query: string,
    variables: unknown,
    token: string,
    config: AppConfig
  ): Promise<any> {
    try {
      const response = await fetch(config.OAUTH_API_URL, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          'User-Agent': GITHUB_USER_AGENT,
        },
        body: JSON.stringify({ query, variables }),
      });

      const responseText = await response.text();
      let data: {
        data?: unknown;
        errors?: Array<{ message?: string }>;
        message?: string;
      };
      try {
        data = JSON.parse(responseText);
      } catch {
        throw new GitHubApiError(
          responseText.trim().slice(0, 300) || `GitHub API returned ${response.status}`,
          response.status
        );
      }

      if (!response.ok) {
        throw new GitHubApiError(
          data.message || data.errors?.[0]?.message || `GitHub API returned ${response.status}`,
          response.status
        );
      }

      if (data.errors?.length) {
        logger.error('GitHub GraphQL errors:', data.errors);
        throw new GitHubApiError(data.errors[0]?.message || 'GraphQL query failed', 502);
      }

      return data;
    } catch (error) {
      logger.error('GitHub GraphQL request failed:', error instanceof Error ? error.message : error);
      throw error;
    }
  }
}
