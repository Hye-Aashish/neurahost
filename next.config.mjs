/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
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
        source: '/dashboard/billing',
        destination: '/dashboard/invoices',
        permanent: false,
      },
      {
        source: '/dashboard/settings',
        destination: '/dashboard/profile',
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
