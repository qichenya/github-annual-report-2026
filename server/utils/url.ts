export function isLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '[::1]' ||
    host.endsWith('.localhost')
  );
}

/**
 * Cloudflare serves production traffic over HTTPS. Upgrade callback URLs too,
 * in case a request arrived through an HTTP edge or a config value used HTTP.
 * Local development hosts keep HTTP.
 */
export function ensureHttps(url: URL): URL {
  if (url.protocol === 'http:' && !isLocalHostname(url.hostname)) {
    url.protocol = 'https:';
  }
  return url;
}
