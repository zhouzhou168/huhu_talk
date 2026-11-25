"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { useBedtime } from "@/components/bedtime-provider"
import { StoryPlayer } from "@/components/story-player"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { composeStory, THEMES } from "@/lib/compose"
import { storySafetyError, cleanPhrase } from "@/lib/safety"
import type { Story } from "@/lib/types"
import { cn } from "cn"

export function StoryWriter() {
  const router = useRouter()
  const { nickname, saveCustom } = useBedtime()
  const [themeId, setThemeId] = useState(THEMES[0]?.id ?? "moon")
  const [phrase, setPhrase] = useState("")
  const [variant, setVariant] = useState(0)
  const [draft, setDraft] = useState<Story | null>(null)
  const [note, setNote] = useState<string | null>(null)

  const safety = useMemo(
    () => (draft ? storySafetyError(draft.text) : null),
    [draft],
  )

  function writeNext(nextVariant: number) {
    const typed = phrase.trim()
    const cleaned = typed ? cleanPhrase(typed) : null
    if (typed && !cleaned) {
      setNote("这句话先不放进故事里。我们用软软的、短短的句子来写。")
    } else {
      setNote(null)
    }
    const story = composeStory({
      themeId,
      variant: nextVariant,
      phrase: cleaned ?? undefined,
      nickname,
    })
    if (!story) return
    setDraft({ ...story, id: `draft-${themeId}-${nextVariant}` })
    setVariant(nextVariant)
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-heading text-3xl">写一个很短的故事</h1>
        <p className="text-base text-muted-foreground">
          还是给三个月的宝宝：重复、柔软、没有惊吓。写好就能用现在选的声音读。
        </p>
      </div>

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        {THEMES.map((theme) => (
          <button
            key={theme.id}
            type="button"
            aria-pressed={themeId === theme.id}
            onClick={() => setThemeId(theme.id)}
            className={cn(
              "h-10 shrink-0 rounded-full px-4 text-base",
              themeId === theme.id ? "bg-primary text-primary-foreground" : "bg-card",
            )}
          >
            {theme.label}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        <label htmlFor="phrase" className="text-base">
          想轻轻带上一个词吗？可以空着
        </label>
        <Input
          id="phrase"
          value={phrase}
          maxLength={16}
          placeholder="比如：小被子"
          onChange={(event) => setPhrase(event.target.value)}
          className="h-12! text-base"
        />
      </div>

      <Button size="touch" className="w-full" onClick={() => writeNext(draft ? variant + 1 : 0)}>
        {draft ? "再写一个" : "写成小故事"}
      </Button>
      {note ? <p className="text-base text-muted-foreground">{note}</p> : null}

      {draft ? (
        <div className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="draft" className="text-base">
              可以改句子。短一点，软一点。
            </label>
            <Textarea
              id="draft"
              value={draft.text}
              onChange={(event) => setDraft({ ...draft, text: event.target.value })}
              className="story-text min-h-64 text-lg"
            />
            {safety ? <p className="text-base">{safety}</p> : null}
          </div>
          {safety ? null : (
            <StoryPlayer key={`${draft.id}:${draft.text}`} story={draft} />
          )}
          <Button
            variant="secondary"
            size="touch"
            className="w-full"
            disabled={Boolean(safety)}
            onClick={() => {
              if (!draft || safety) return
              const saved: Story = {
                ...draft,
                id: `custom-${Date.now().toString(36)}`,
                custom: true,
                createdAt: new Date().toISOString(),
                category: "custom",
              }
              saveCustom(saved)
              toast("已留在这台手机的故事库")
              router.push(`/story/${saved.id}`)
            }}
          >
            留在故事库
          </Button>
        </div>
      ) : null}
    </div>
  )
}
