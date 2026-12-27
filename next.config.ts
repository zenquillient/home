import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow Mobile Network testing on local LAN
  allowedDevOrigins: ['192.168.1.45', '192.168.1.116'],
  images: {
    // Allows arbitrary external image URLs (Google Drive, Unsplash, CDNs, etc.) without server optimization limits
    unoptimized: true,
  },
};

export default nextConfig;
