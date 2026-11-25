import type { NextConfig } from "next"

import { basePath } from "./lib/base-path"

const nextConfig: NextConfig = {
  basePath,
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
