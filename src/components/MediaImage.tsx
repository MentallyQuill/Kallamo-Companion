import { useLayoutEffect, useRef, useState } from 'react';

const MEDIA_CACHE_LIMIT = 250;
const MEDIA_SAFETY_MARGIN_MS = 30_000;
const signedUrlCache = new Map<string, { url: string; expiresAt: number }>();
const inflightMediaRequests = new Map<string, Promise<string>>();

function mediaCacheKey(baseUrl: string | undefined, mediaId: string | undefined) {
  return baseUrl && mediaId ? `${baseUrl}\0${mediaId}` : '';
}

function parseExpiresAt(url: string) {
  try {
    const expires = Number(new URL(url).searchParams.get('expires'));
    return Number.isFinite(expires) && expires > 0 ? expires : Date.now() + 4 * 60_000;
  } catch {
    return Date.now() + 4 * 60_000;
  }
}

function readCachedMediaUrl(key: string) {
  if (!key) return '';
  const cached = signedUrlCache.get(key);
  if (!cached) return '';
  if (cached.expiresAt - MEDIA_SAFETY_MARGIN_MS <= Date.now()) {
    signedUrlCache.delete(key);
    return '';
  }
  return cached.url;
}

function rememberMediaUrl(key: string, url: string) {
  if (!key || !url) return;
  signedUrlCache.delete(key);
  signedUrlCache.set(key, { url, expiresAt: parseExpiresAt(url) });
  while (signedUrlCache.size > MEDIA_CACHE_LIMIT) {
    const oldest = signedUrlCache.keys().next().value;
    if (oldest === undefined) break;
    signedUrlCache.delete(oldest);
  }
}

function fetchSignedMediaUrl(client: any, mediaId: string, key: string) {
  const existing = key ? inflightMediaRequests.get(key) : undefined;
  if (existing) return existing;
  const request = client.getMediaUrl(mediaId).then((result: any) => {
    const resolved = new URL(result.url, client.baseUrl).toString();
    rememberMediaUrl(key, resolved);
    return resolved;
  }).finally(() => {
    if (key) inflightMediaRequests.delete(key);
  });
  if (key) inflightMediaRequests.set(key, request);
  return request;
}

export function prefetchMediaUrl(client: any, mediaId: string) {
  const key = mediaCacheKey(client?.baseUrl, mediaId);
  const cached = readCachedMediaUrl(key);
  if (cached) return Promise.resolve(cached);
  return fetchSignedMediaUrl(client, mediaId, key);
}

export function mediaFallbackText(label = 'Portrait') {
  return `${label} unavailable`;
}

export function MediaImage({ src, mediaId, client, alt, className = '', label = 'Portrait', fallback, fallbackMediaId }: {
  src?: string;
  mediaId?: string;
  fallbackMediaId?: string;
  client?: any;
  alt: string;
  className?: string;
  label?: string;
  fallback?: React.ReactNode;
}) {
  const cacheKey = mediaCacheKey(client?.baseUrl, mediaId);
  const [url, setUrl] = useState(() => src || readCachedMediaUrl(cacheKey));
  const [failed, setFailed] = useState(false);
  const [refreshAttempt, setRefreshAttempt] = useState(0);
  const requestRef = useRef(0);

  useLayoutEffect(() => {
    const request = ++requestRef.current;
    setFailed(false);
    if (src) {
      setUrl(src);
      return;
    }
    if (!mediaId || !client?.getMediaUrl) {
      setUrl('');
      setFailed(true);
      return;
    }
    const cached = refreshAttempt === 0 ? readCachedMediaUrl(cacheKey) : '';
    if (cached) {
      setUrl(cached);
      return;
    }
    setUrl('');
    fetchSignedMediaUrl(client, mediaId, cacheKey)
      .then((resolved: string) => { if (request === requestRef.current) setUrl(resolved); })
      .catch(() => { if (request === requestRef.current) setFailed(true); });
    return () => { requestRef.current += 1; };
  }, [src, mediaId, client, cacheKey, refreshAttempt]);

  function handleError() {
    if (!src && cacheKey && refreshAttempt === 0 && signedUrlCache.has(cacheKey)) {
      signedUrlCache.delete(cacheKey);
      setRefreshAttempt(1);
      return;
    }
    setFailed(true);
  }

  if (failed && fallbackMediaId) return <MediaImage mediaId={fallbackMediaId} client={client} alt={alt} className={className} fallback={fallback} label={label} />;
  if (failed || !url) return fallback !== undefined ? <>{fallback}</> : <span role="img" aria-label={alt} className={`flex items-center justify-center rounded-control bg-surface-input text-xs text-text-subtle ${className}`}>{mediaFallbackText(label)}</span>;
  return <img src={url} alt={alt} onError={handleError} className={`rounded-control border border-border-subtle object-cover ${className}`} />;
}
