const API_ORIGIN = process.env.API_ORIGIN || 'https://unie.space';
/** @type {import('next').NextConfig} */
export default {
  reactStrictMode: true,
  output: process.env.DOCKER_BUILD ? 'standalone' : undefined,
  images: { unoptimized: true },
  // Proxy same-origin : évite les problèmes CORS entre la PWA et https://unie.space/api.
  // Les endpoints OMNIX (messagerie + super-admin) sont servis en natif par les route
  // handlers Next sous /omnix/* (jamais sous /api/*) et ne sont donc pas proxysés.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_ORIGIN}/api/:path*` }];
  },
};
