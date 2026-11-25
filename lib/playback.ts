import { personalize } from "@/lib/personalize"
import type { ParentId, Story } from "@/lib/types"

export function storyParent(story: Story, selected: ParentId): ParentId {
  return story.fixedParent ?? selected
}

/** Verbatim stories keep the caller's words, including 宝宝. */
export function storyScript(
  story: Story,
  nickname: string | null | undefined,
): string {
  if (story.verbatim) return story.text
  return personalize(story.text, nickname)
}
