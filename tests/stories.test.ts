import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

import { THEMES, composeStory } from "../lib/compose"
import { hashText } from "../lib/hash"
import { storyParent, storyScript } from "../lib/playback"
import { resolveProvider } from "../lib/server/config"
import { findBlocked, storySafetyError } from "../lib/safety"
import { DAD_MOON_STORY, STORIES } from "../lib/stories"
import { spokenChars, toMinimaxText } from "../lib/text"
import { isValidVoiceId, newVoiceId } from "../lib/voice-id"

const moonFile = JSON.parse(
  readFileSync(new URL("../content/dad/xiao-yue-liang.json", import.meta.url), "utf8"),
) as { id: string; title: string; text: string; voice: string }

test("小月亮 stays first and uses the caller's exact words", () => {
  assert.equal(STORIES[0]?.id, "xiao-yue-liang")
  assert.equal(DAD_MOON_STORY.id, moonFile.id)
  assert.equal(DAD_MOON_STORY.title, moonFile.title)
  assert.equal(DAD_MOON_STORY.text, moonFile.text)
  assert.equal(DAD_MOON_STORY.fixedParent, "dad")
  assert.equal(DAD_MOON_STORY.verbatim, true)
  assert.equal(moonFile.voice, "dad")
  assert.equal(storyParent(DAD_MOON_STORY, "mom"), "dad")
  assert.equal(storyScript(DAD_MOON_STORY, "团团"), moonFile.text)
  assert.equal(findBlocked(moonFile.text), null)
  assert.equal(storySafetyError(moonFile.text), null)
  assert.ok(moonFile.text.includes("喵——"))
  assert.ok(toMinimaxText(moonFile.text) !== moonFile.text)
})

test("starter library is gentle and long enough to murmur", () => {
  const starters = STORIES.filter((story) => story.id !== "xiao-yue-liang")
  assert.ok(starters.length >= 12)
  const ids = new Set<string>()
  for (const story of STORIES) {
    assert.equal(ids.has(story.id), false)
    ids.add(story.id)
    assert.ok(story.title.length > 0)
    assert.ok(story.description.length > 0)
    assert.equal(findBlocked(story.text), null)
    assert.equal(storySafetyError(story.text), null)
    if (!story.verbatim) {
      assert.ok(spokenChars(story.text) >= 150, `${story.id} is short`)
      assert.ok(story.text.includes("宝宝"))
    }
  }
})

test("composed stories stay age-appropriate", () => {
  for (const theme of THEMES) {
    for (let variant = 0; variant < theme.variants.length; variant++) {
      const story = composeStory({ themeId: theme.id, variant, nickname: "宝宝" })
      assert.ok(story)
      assert.equal(storySafetyError(story.text), null)
      assert.equal(findBlocked(story.text), null)
    }
  }
  const withPhrase = composeStory({
    themeId: "moon",
    variant: 0,
    phrase: "小被子",
    nickname: "团团",
  })
  assert.ok(withPhrase?.text.includes("小被子"))
  assert.ok(withPhrase?.text.includes("团团"))
  assert.equal(composeStory({ themeId: "moon", variant: 0, phrase: "可怕" })?.text.includes("可怕"), false)
})

test("provider selection never requires a key to choose preview", () => {
  assert.deepEqual(resolveProvider({ requested: "auto", minimaxKey: "", elevenKey: "" }), {
    provider: "preview",
    misconfigured: false,
  })
  assert.equal(
    resolveProvider({ requested: "auto", minimaxKey: "k", elevenKey: "e" }).provider,
    "minimax",
  )
  assert.equal(
    resolveProvider({ requested: "elevenlabs", minimaxKey: "k", elevenKey: "e" }).provider,
    "elevenlabs",
  )
  assert.deepEqual(resolveProvider({ requested: "minimax", minimaxKey: "", elevenKey: "e" }), {
    provider: "preview",
    misconfigured: true,
  })
})

test("cache hash and voice ids stay stable", () => {
  assert.equal(hashText("小月亮"), hashText("小月亮"))
  assert.notEqual(hashText("小月亮"), hashText("小月亮。"))
  assert.equal(isValidVoiceId(newVoiceId("dad")), true)
  assert.equal(isValidVoiceId(newVoiceId("mom")), true)
  const paused = toMinimaxText("第一段。\n\n第二段。")
  assert.equal(paused.includes("<#0.55#>"), true)
  assert.equal(paused.startsWith("<#"), false)
})
