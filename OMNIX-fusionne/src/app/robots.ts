import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: ['/api/', '/omnix/admin/', '/admin', '/settings', '/messages', '/notifications', '/saved', '/activity', '/profile/me', '/reels', '/games', '/vod', '/music', '/iptv', '/explore', '/news', '/tag/'] },
    ],
    sitemap: new URL('/sitemap.xml', SITE_URL).toString(),
    host: SITE_URL.host,
  };
}
