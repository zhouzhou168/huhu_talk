"use client"

import Link from "next/link"

import { useBedtime } from "@/components/bedtime-provider"
import { StoryPlayer } from "@/components/story-player"
import { getStory } from "@/lib/stories"

export function StoryScreen({ id }: { id: string }) {
  const { customStories, ready } = useBedtime()
  const story = getStory(id) ?? customStories.find((item) => item.id === id)

  if (!story && id.startsWith("custom-") && !ready) {
    return <p className="text-base text-muted-foreground">正在把故事拿出来。</p>
  }

  if (!story) {
    return (
      <div className="space-y-4">
        <h1 className="font-heading text-3xl">没有找到这则故事</h1>
        <p className="text-base text-muted-foreground">
          {id.startsWith("custom-")
            ? "自己写的故事只留在写它的那台手机上。"
            : "它不在现在的故事库里。"}
        </p>
        <Link href="/" className="inline-flex min-h-12 items-center text-base text-primary">
          回到故事库
        </Link>
      </div>
    )
  }

  return <StoryPlayer story={story} />
}
