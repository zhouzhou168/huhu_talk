import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "轻轻说",
    short_name: "轻轻说",
    description: "用爸爸和妈妈的声音，给宝宝讲睡前小故事。",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#1a1410",
    theme_color: "#1a1410",
    lang: "zh-CN",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  }
}
