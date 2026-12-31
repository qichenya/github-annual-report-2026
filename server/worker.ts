import { createApp } from './app';
import { loadConfig } from './utils/env';

interface AssetsBinding {
  fetch(request: Request): Promise<Response>;
}

type WorkerEnv = Record<string, unknown> & {
  ASSETS: AssetsBinding;
};

function isBackendRoute(pathname: string): boolean {
  return (
    pathname === '/api' ||
    pathname.startsWith('/api/') ||
    pathname === '/auth' ||
    pathname.startsWith('/auth/')
  );
}

/**
 * Cloudflare Worker entry point.
 *
 * In production, static requests are served from the Workers Assets binding
 * and only /api/* and /auth/* are routed through this handler. The assets
 * fallback below also makes local previews behave consistently.
 */
export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);

    if (isBackendRoute(url.pathname)) {
      return createApp(loadConfig(env)).fetch(request);
    }

    return env.ASSETS.fetch(request);
  },
};
