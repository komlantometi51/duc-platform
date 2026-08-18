/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**" }, // à restreindre en prod (ex: votre bucket S3/Supabase)
    ],
  },
};

module.exports = nextConfig;
