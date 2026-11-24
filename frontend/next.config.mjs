const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'api.dicebear.com' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
    ],
  },
  async rewrites() {
    return [
      {
        source: '/favicon.ico',
        destination: '/favicon.svg',
      },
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

