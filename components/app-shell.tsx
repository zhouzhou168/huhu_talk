"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { AudioLines, BookOpen, ChevronLeft, Moon, PenLine } from "lucide-react"

import { useBedtime } from "@/components/bedtime-provider"
import { Button } from "@/components/ui/button"
import { cn } from "cn"

const TABS = [
  { href: "/", label: "故事", icon: BookOpen },
  { href: "/write", label: "新故事", icon: PenLine },
  { href: "/voices", label: "声音", icon: AudioLines },
]

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { dim, setDim } = useBedtime()
  const onTab = TABS.some((tab) => tab.href === pathname)

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b border-border/70 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-lg items-center justify-between px-4">
          {onTab ? (
            <p className="text-lg tracking-wide">轻轻说</p>
          ) : (
            <Link
              href="/"
              className="inline-flex min-h-11 items-center gap-1 rounded-full pr-3 text-base"
            >
              <ChevronLeft className="size-5" />
              故事
            </Link>
          )}
          <Button
            variant={dim ? "default" : "outline"}
            size="touch"
            aria-pressed={dim}
            onClick={() => setDim(!dim)}
            className="rounded-full!"
          >
            <Moon />
            {dim ? "更暗" : "夜灯"}
          </Button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-lg px-4 pt-5 pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
        {children}
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border/80 bg-background/92 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-lg">
          {TABS.map((tab) => {
            const active = pathname === tab.href
            const Icon = tab.icon
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-sm",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <Icon className="size-5" />
                {tab.label}
              </Link>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
