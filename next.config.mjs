const API_ORIGIN = process.env.API_ORIGIN || 'https://unie.space';
// Backend OMNIX auto-hébergé (server/api.mjs) : messagerie + super-admin.
const OMNIX_API = process.env.OMNIX_API_URL || 'http://localhost:4000';
/** @type {import('next').NextConfig} */
export default {
  reactStrictMode: true,
  output: process.env.DOCKER_BUILD ? 'standalone' : undefined,
  images: { unoptimized: true },
  // Proxy same-origin : évite les problèmes CORS entre la PWA et https://unie.space/api
  async rewrites() {
    return [
      // Les routes OMNIX auto-hébergées passent par notre propre backend.
      { source: '/api/messages/:path*', destination: `${OMNIX_API}/api/messages/:path*` },
      { source: '/api/admin/:path*', destination: `${OMNIX_API}/api/admin/:path*` },
      // Le reste (auth, fil, TV…) est servi par unie.space.
      { source: '/api/:path*', destination: `${API_ORIGIN}/api/:path*` },
    ];
  },
};
