import { useEffect } from 'react';

const SITE_NAME = 'StreamTube';
const DEFAULT_DESCRIPTION =
  'Watch, share, and discover curated videos in a calm, cinematic experience.';

interface PageMetaOptions {
  title?: string;
  description?: string;
  /** Full URL of an image for Open Graph (og:image). Used on watch pages. */
  ogImage?: string;
  /** Canonical URL for og:url. Defaults to current href. */
  ogUrl?: string;
  /** og:type — defaults to 'website'. Use 'video.other' for watch pages. */
  ogType?: string;
}

function setMeta(property: string, content: string, attr: 'name' | 'property' = 'name') {
  let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${property}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, property);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function removeMeta(property: string, attr: 'name' | 'property' = 'name') {
  document.querySelector(`meta[${attr}="${property}"]`)?.remove();
}

/**
 * Sets document.title and meta description on every render where the values
 * change. OG tags are set when ogImage is provided (watch pages) and cleaned
 * up when the component unmounts.
 */
export function usePageMeta({
  title,
  description = DEFAULT_DESCRIPTION,
  ogImage,
  ogUrl,
  ogType = 'website',
}: PageMetaOptions) {
  const fullTitle = title ? `${title} — ${SITE_NAME}` : SITE_NAME;

  useEffect(() => {
    document.title = fullTitle;
    setMeta('description', description);

    if (ogImage) {
      setMeta('og:type', ogType, 'property');
      setMeta('og:title', fullTitle, 'property');
      setMeta('og:description', description, 'property');
      setMeta('og:image', ogImage, 'property');
      setMeta('og:url', ogUrl ?? window.location.href, 'property');
      setMeta('og:site_name', SITE_NAME, 'property');
    }

    return () => {
      // Restore defaults on unmount so stale tags don't linger between routes
      document.title = SITE_NAME;
      setMeta('description', DEFAULT_DESCRIPTION);
      if (ogImage) {
        removeMeta('og:type', 'property');
        removeMeta('og:title', 'property');
        removeMeta('og:description', 'property');
        removeMeta('og:image', 'property');
        removeMeta('og:url', 'property');
        removeMeta('og:site_name', 'property');
      }
    };
  }, [fullTitle, description, ogImage, ogUrl, ogType]);
}
