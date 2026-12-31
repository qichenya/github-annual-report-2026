import { createApp } from './app';
import { loadConfig } from './utils/env';
import { isLocalHostname } from './utils/url';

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
 * All requests pass through the Worker so non-local HTTP traffic can be
 * redirected to HTTPS before static assets are served. API/OAuth requests
 * are handled by Hono; everything else is delegated to Workers Assets.
 */
export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);

    if (url.protocol === 'http:' && !isLocalHostname(url.hostname)) {
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 308);
    }

    if (isBackendRoute(url.pathname)) {
      return createApp(loadConfig(env)).fetch(request);
    }

    return env.ASSETS.fetch(request);
  },
};
