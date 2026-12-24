import { useEffect, useState } from 'react';

export function mediaFallbackText() {
  return 'Portrait unavailable';
}

export function MediaImage({ src, mediaId, client, alt, className = '' }: {
  src?: string;
  mediaId?: string;
  client?: any;
  alt: string;
  className?: string;
}) {
  const [url, setUrl] = useState(src || '');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    if (src) { setUrl(src); return; }
    if (!mediaId || !client?.getMediaUrl) { setFailed(true); return; }
    client.getMediaUrl(mediaId).then((result: any) => setUrl(result.url)).catch(() => setFailed(true));
  }, [src, mediaId, client]);

  if (failed || !url) return <span role="img" aria-label={alt} className={`flex items-center justify-center rounded-control bg-surface-input text-xs text-text-subtle ${className}`}>{mediaFallbackText()}</span>;
  return <img src={url} alt={alt} onError={() => setFailed(true)} className={`rounded-control border border-border-subtle object-cover ${className}`} />;
}
