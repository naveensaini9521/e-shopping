/** @type {import('next').NextConfig} */
const path = require('path');
const nextConfig = {
  typescript: {

    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'http',
        hostname: 'localhost',
        port: '3000',
        pathname: '/**',
      },
    ],
  },
  reactStrictMode: true,
  turbopack: {
    resolveAlias: {
      '@': path.resolve(__dirname, './'),
    },
  },
}

module.exports = nextConfig