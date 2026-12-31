import type { AppConfig } from '../utils/env';
import { logger } from '../utils/logger';
import type { GitHubOAuthTokenResponse } from '../types';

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
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query, variables }),
      });

      const data = await response.json() as {
        data?: unknown;
        errors?: Array<{ message?: string }>;
        message?: string;
      };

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
