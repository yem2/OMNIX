const API_ORIGIN = process.env.API_ORIGIN || 'https://unie.space';
/** @type {import('next').NextConfig} */
export default {
  reactStrictMode: true,
  serverExternalPackages: ['pg'],
  output: process.env.DOCKER_BUILD ? 'standalone' : undefined,
  images: { unoptimized: true },
  // Proxy same-origin : évite les problèmes CORS entre la PWA et https://unie.space/api
  async rewrites() { return [{ source: '/api/:path*', destination: `${API_ORIGIN}/api/:path*` }]; },
};
