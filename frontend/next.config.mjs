/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    domains: ['api.dicebear.com', 'lh3.googleusercontent.com'],
  },
  async rewrites() {
    return [
      {
        source: '/Google.png',
        destination: '/google.png',
      },
    ];
  },
};

export default nextConfig;

