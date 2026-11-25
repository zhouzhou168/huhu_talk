import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  webpack: (config, { dev }) => {
    if (dev) {
      config.watchOptions = {
        ...config.watchOptions,
        ignored: ["**/node_modules/**", "**/.git/**", "**/data/**"],
      }
    }
    return config
  },
}

export default nextConfig
