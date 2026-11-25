"use client"

import Link from "next/link"
import { useEffect, useState } from "react"

import { useBedtime } from "@/components/bedtime-provider"
import { Badge } from "@/components/ui/badge"
import { PARENTS, voiceShort } from "@/lib/parents"
import { estimateSeconds, formatDuration } from "@/lib/text"
import { CATEGORIES, DAD_AUTHORED_STORIES, STORIES } from "@/lib/stories"
import type { CategoryId, ParentId } from "@/lib/types"
import { cn } from "cn"

const FEATURED_IDS = new Set(DAD_AUTHORED_STORIES.map((story) => story.id))

export function StoryLibrary() {
  const { parent, setParent, status, statusError, customStories } = useBedtime()
  const [category, setCategory] = useState<"all" | CategoryId>("all")
  const [greeting, setGreeting] = useState("今晚，想听哪一个？")

  useEffect(() => {
    const hour = new Date().getHours()
    if (hour >= 5 && hour < 11) setGreeting("早安。要不要听一个短短的？")
    else if (hour >= 11 && hour < 17) setGreeting("午后安静的时候，也可以轻轻讲。")
    else if (hour >= 17 && hour < 21) setGreeting("晚上好。今晚想听哪一个？")
    else setGreeting("夜深了。我们讲一个很短的。")
  }, [])

  const library = STORIES.filter((story) => !FEATURED_IDS.has(story.id)).filter((story) =>
    category === "all" ? true : story.category === category,
  )
  const mine =
    category === "all" || category === "custom" ? customStories : []

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-heading text-3xl leading-tight">{greeting}</h1>
        <p className="text-base text-muted-foreground">
          给三个月的宝宝。句子很短，重复很多。最前面是爸爸讲的《小月亮》和《小雨滴》。
        </p>
      </div>

      <div
        role="radiogroup"
        aria-label="谁来讲"
        className="grid grid-cols-2 gap-2 rounded-3xl bg-card p-1.5"
      >
        {(["dad", "mom"] as const).map((id) => (
          <ParentChoice
            key={id}
            id={id}
            selected={parent === id}
            statusLabel={status ? voiceShort(status.parents[id].mode) : "…"}
            onSelect={() => setParent(id)}
          />
        ))}
      </div>
      {statusError ? <p className="text-sm text-muted-foreground">{statusError}</p> : null}

      <div className="space-y-3">
        {DAD_AUTHORED_STORIES.map((story) => (
          <Link
            key={story.id}
            href={`/story/${story.id}`}
            className="block rounded-3xl border border-dad/40 bg-card px-5 py-5 shadow-[0_0_40px_oklch(0.8_0.04_230_/_0.12)]"
          >
            <div className="flex items-center justify-between gap-3">
              <Badge className="bg-dad/20 text-dad">爸爸讲的故事</Badge>
              <span className="text-sm text-muted-foreground">
                {formatDuration(estimateSeconds(story.text))}
                {status ? ` · ${voiceShort(status.parents.dad.mode)}` : ""}
              </span>
            </div>
            <h2 className="font-heading mt-3 text-4xl">{story.title}</h2>
            <p className="story-text mt-3 text-lg whitespace-pre-wrap text-foreground/90">
              {story.text.split(/\n+/).find(Boolean)}
            </p>
            <p className="mt-4 text-sm text-muted-foreground">
              按爸爸的原话来读。还没有声音样本时，用爸爸这一档的预览声音。
            </p>
          </Link>
        ))}
      </div>

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        {CATEGORIES.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={category === item.id}
            onClick={() => setCategory(item.id)}
            className={cn(
              "h-10 shrink-0 rounded-full px-4 text-base",
              category === item.id
                ? "bg-primary text-primary-foreground"
                : "bg-card text-foreground",
            )}
          >
            {item.label}
          </button>
        ))}
        {customStories.length > 0 ? (
          <button
            type="button"
            aria-pressed={category === "custom"}
            onClick={() => setCategory("custom")}
            className={cn(
              "h-10 shrink-0 rounded-full px-4 text-base",
              category === "custom"
                ? "bg-primary text-primary-foreground"
                : "bg-card text-foreground",
            )}
          >
            我写的
          </button>
        ) : null}
      </div>

      <div className="space-y-3">
        {category === "custom"
          ? null
          : library.map((story) => (
              <Link
                key={story.id}
                href={`/story/${story.id}`}
                className="block min-h-20 rounded-3xl bg-card px-4 py-4 active:scale-[0.99]"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="font-heading text-2xl">{story.title}</h2>
                  <span className="shrink-0 text-sm text-muted-foreground">
                    {formatDuration(estimateSeconds(story.text))}
                  </span>
                </div>
                <p className="mt-1 text-base text-muted-foreground">{story.description}</p>
              </Link>
            ))}
        {mine.map((story) => (
          <Link
            key={story.id}
            href={`/story/${story.id}`}
            className="block min-h-20 rounded-3xl bg-card px-4 py-4"
          >
            <p className="text-sm text-muted-foreground">我写的 · {story.themeLabel}</p>
            <h2 className="font-heading text-2xl">{story.title}</h2>
            <p className="mt-1 text-base text-muted-foreground">{story.description}</p>
          </Link>
        ))}
        {category === "custom" && mine.length === 0 ? (
          <p className="rounded-3xl bg-card px-4 py-6 text-base text-muted-foreground">
            还没有自己写的故事。可以去「新故事」轻轻写一则。
          </p>
        ) : null}
      </div>
    </div>
  )
}

function ParentChoice({
  id,
  selected,
  statusLabel,
  onSelect,
}: {
  id: ParentId
  selected: boolean
  statusLabel: string
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "min-h-16 rounded-2xl px-3 py-2 text-left",
        selected
          ? id === "dad"
            ? "bg-dad/20 text-foreground"
            : "bg-mom/20 text-foreground"
          : "text-muted-foreground",
      )}
    >
      <span className="block text-2xl">{PARENTS[id].label}</span>
      <span className="text-sm">{statusLabel}</span>
    </button>
  )
}
