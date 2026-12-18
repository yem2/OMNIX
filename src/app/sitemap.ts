import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

const origin = SITE_URL.origin;
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: origin, lastModified: now, changeFrequency: 'daily', priority: 1 },
  ];
}
