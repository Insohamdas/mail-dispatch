/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    domains: ['api.dicebear.com', 'lh3.googleusercontent.com'],
  },
  async rewrites() {
    return [
      {
        source: '/google.png',
        destination: '/Google.png',
      },
      {
        source: '/google.svg',
        destination: '/Google.svg',
      },
    ];
  },
};

export default nextConfig;

