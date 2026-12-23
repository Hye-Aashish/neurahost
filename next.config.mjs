/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  experimental: {
    // Starts the background worker, see src/instrumentation.ts.
    instrumentationHook: true,
    serverComponentsExternalPackages: ['ssh2', 'pg', 'mysql2', 'ioredis', 'mongodb', 'adm-zip', 'nodemailer'],
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'plus.unsplash.com',
      },
    ],
  },
  async redirects() {
    return [
      {
        source: '/dashboard/settings',
        destination: '/dashboard/profile',
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
