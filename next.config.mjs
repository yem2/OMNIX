const API_ORIGIN = process.env.API_ORIGIN || 'https://unie.space';
/** @type {import('next').NextConfig} */
export default {
  reactStrictMode: true,
  // `pg` est chargé par import() dynamique dans server/store.mjs : sans cette option le
  // traceur Next ne l'inclut pas dans la fonction serverless et l'import échoue en prod
  // (repli silencieux sur le stockage mémoire -> catalogue TV perdu à chaque déploiement).
  experimental: { serverComponentsExternalPackages: ['pg'] },
  output: process.env.DOCKER_BUILD ? 'standalone' : undefined,
  images: { unoptimized: true },
  // Proxy same-origin : évite les problèmes CORS entre la PWA et https://unie.space/api.
  // Les endpoints OMNIX (messagerie + super-admin) sont servis en natif par les route
  // handlers Next sous /omnix/* (jamais sous /api/*) et ne sont donc pas proxysés.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_ORIGIN}/api/:path*` }];
  },
};
