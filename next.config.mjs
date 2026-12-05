/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    serverComponentsExternalPackages: [
      "@mozilla/readability",
      "jsdom",
      "@whiskeysockets/baileys",
      "pino",
      "qrcode",
    ],
  },
};

export default nextConfig;
