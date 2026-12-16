const API_ORIGIN = process.env.API_ORIGIN || 'https://unie.space';
/** @type {import('next').NextConfig} */
export default {
  reactStrictMode: true,
  // `pg` est chargé par import() dynamique dans server/store.mjs : sans cette option le
  // traceur Next ne l'inclut pas dans la fonction serverless et l'import échoue en prod
  // (repli silencieux sur le stockage mémoire -> catalogue TV perdu à chaque déploiement).
  experimental: { serverComponentsExternalPackages: ['pg'] },
  output: process.env.DOCKER_BUILD ? 'standalone' : undefined,
  poweredByHeader: false,
  images: { unoptimized: true },
  // En-têtes de sécurité de base (les en-têtes complets CORS sont gérés par les route
  // handlers / server/*.mjs). Pas de CSP stricte ici : Next injecte des scripts inline
  // (hydratation) et l'app charge des images de chaînes depuis des hôtes externes.
  async headers() {
    const base = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), geolocation=()' },
      { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
    ];
    return [{ source: '/:path*', headers: base }];
  },
  // Proxy same-origin : évite les problèmes CORS entre la PWA et https://unie.space/api.
  // Les endpoints OMNIX (messagerie + super-admin) sont servis en natif par les route
  // handlers Next sous /omnix/* (jamais sous /api/*) et ne sont donc pas proxysés.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_ORIGIN}/api/:path*` }];
  },
};
