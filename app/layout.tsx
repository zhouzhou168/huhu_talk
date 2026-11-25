import type { Metadata, Viewport } from "next"
import { ThemeProvider } from "next-themes"

import { withBase } from "@/lib/base-path"
import { AppShell } from "@/components/app-shell"
import { BedtimeProvider } from "@/components/bedtime-provider"
import { SwRegister } from "@/components/sw-register"
import { Toaster } from "@/components/ui/sonner"
import "./globals.css"

export const metadata: Metadata = {
  title: {
    default: "轻轻说",
    template: "%s · 轻轻说",
  },
  description: "用爸爸和妈妈的声音，给三个月的宝宝讲很短、很软的普通话故事。",
  applicationName: "轻轻说",
  appleWebApp: {
    capable: true,
    title: "轻轻说",
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false },
  icons: {
    icon: [{ url: withBase("/icon-192.png"), sizes: "192x192", type: "image/png" }],
    apple: [{ url: withBase("/apple-touch-icon.png"), sizes: "180x180" }],
  },
}

export const viewport: Viewport = {
  themeColor: "#1a1410",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "dark",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="zh-CN" className="dark" suppressHydrationWarning>
      <body className="min-h-dvh antialiased">
        <ThemeProvider attribute="class" forcedTheme="dark" enableSystem={false}>
          <BedtimeProvider>
            <AppShell>{children}</AppShell>
            <Toaster position="top-center" />
            <SwRegister />
          </BedtimeProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
