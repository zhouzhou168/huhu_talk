import { personalize } from "@/lib/personalize"
import { cleanPhrase } from "@/lib/safety"
import type { CategoryId, Story } from "@/lib/types"

export type Theme = {
  id: string
  label: string
  title: string
  category: CategoryId
  variants: string[]
}

export const THEMES: Theme[] = [
  {
    id: "moon",
    label: "月亮",
    title: "月亮还在",
    category: "sleep",
    variants: [
      `宝宝，月亮出来了。
月亮圆圆的。月亮亮亮的。
它看着窗户。它看着宝宝。

爸爸说，月亮在。
妈妈说，月亮不走。
我们也不走。我们在宝宝身边。

眼睛看一会儿。
然后可以闭一闭。
月亮还在上面。
宝宝可以休息了。

晚安，月亮。
晚安，宝宝。晚安。`,
      `小床边有一点光。
那是月亮送来的。
轻轻的光。暖暖的房间。

宝宝躺好。被子盖好。
小手放松。小脚放松。
月亮慢慢走。我们慢慢说。

一下，一下。
像月亮那样慢。
宝宝睡吧。
月亮看着。爸爸看着。妈妈看着。`,
    ],
  },
  {
    id: "rain",
    label: "小雨",
    title: "小雨在外面",
    category: "world",
    variants: [
      `听，小雨来了。
沙沙。沙沙沙。
雨在窗户上。宝宝在屋子里。

屋子里干干的。暖暖的。
爸爸在。妈妈在。
雨声小小的。刚刚好。

宝宝跟着雨呼吸。
呼，吸。呼，吸。
雨慢慢下。宝宝慢慢睡。

晚安，小雨。
晚安，宝宝。`,
      `雨点一颗一颗。
打在叶子上。打在屋上。
不急。一颗，再一颗。

宝宝也不急。
小肚子暖暖的。小被子软软的。
我们听一会儿雨。

沙。沙沙。沙。
听着听着，眼睛就重了。
没关系。闭闭眼。
雨替宝宝看着夜晚。`,
    ],
  },
  {
    id: "arms",
    label: "抱抱",
    title: "抱一抱",
    category: "family",
    variants: [
      `宝宝，过来。抱一抱。
抱紧一点点。再松一点点。
暖暖的。软软的。

爸爸的胳膊在。
妈妈的胳膊在。
宝宝放在中间。安安稳稳。

摇一摇。慢慢摇。
左边一点。右边一点。
然后停在中间。

心跳在这里。
咚，咚。咚，咚。
宝宝听着。宝宝休息。`,
      `抱抱的时候，世界很小。
只有宝宝。只有我们。
脸贴着脸。暖暖的。

小手抓住衣服。
抓住就好。不用放开。
我们等宝宝松开。

轻轻拍。拍拍。拍拍。
拍到呼吸变慢。
拍到眼睛闭上。

还抱着。还在。
晚安，宝宝。`,
    ],
  },
  {
    id: "milk",
    label: "吃奶",
    title: "慢慢吃奶",
    category: "routine",
    variants: [
      `宝宝饿了。我们慢慢喂。
不急。一口。停一停。
再一口。再停一停。

小手会抓。小脚会动。
那是宝宝在吃。真好。
小小的声音。咕，咕。

吃着吃着，眼睛软了。
小肚子圆了一点。
够了。可以靠一靠。

拍拍背。轻轻拍。
吃好了。宝宝吃好了。
休息一会儿吧。`,
      `奶香香的。人暖暖的。
宝宝靠在胳膊上。
小脑袋托好。小脖子稳稳的。

找一找。找到了。
吃吧。慢慢吃。
爸爸在旁边。妈妈在旁边。

吃完了，嘴角湿湿的。
擦一擦。轻轻擦。
干干的。舒服了。

现在饱饱的。
现在安静了。
宝宝，吃好了。`,
    ],
  },
  {
    id: "hands",
    label: "小手",
    title: "小手在这里",
    category: "body",
    variants: [
      `宝宝的小手在这里。
张开。慢慢张开。
握住。轻轻握住。

一根手指。又一根手指。
软软的。小小的。
放进爸爸的手心。暖暖的。

拍一拍。轻轻拍。
小手对自己说，我在。
我们看见了。我们笑一笑。

现在不拍了。
小手放下来。
放松。晚安，小手。晚安，宝宝。`,
      `两只小手，像两片小叶子。
动一动。停一停。
摸一摸被子。软的。
摸一摸脸。也是软的。

宝宝抓到妈妈的手指了。
抓紧。没关系。
妈妈不抽走。

过一会儿，小手会松开。
松开也就休息了。
手指弯一弯。放好。

小手晚安。
宝宝晚安。`,
    ],
  },
  {
    id: "cat",
    label: "小猫",
    title: "小猫坐坐",
    category: "animals",
    variants: [
      `小猫来坐坐。
它走路没有声音。
喵。轻轻一声。

宝宝看小猫。小猫看宝宝。
尾巴摇一下。再摇一下。
大家都慢慢的。

小猫的耳朵小小的。
小猫的鼻子小小的。
宝宝的鼻子也小小的。

今天只看，不追。
小猫趴下。宝宝躺好。
喵，晚安。宝宝，晚安。`,
      `小猫在垫子上。
圆圆的一团。暖暖的一团。
宝宝也是圆圆的。暖暖的。

我们说，小猫好。
小猫说，喵。
说完就安静。

窗外有光。屋里有猫。
小床里有宝宝。
真好。真好。

小猫先睡一会儿。
宝宝也睡一会儿。
醒来还在。我们都在。`,
    ],
  },
  {
    id: "stars",
    label: "星星",
    title: "星星眨眨眼",
    category: "world",
    variants: [
      `天上有星星。
一颗。两颗。好多颗。
它们离得远。光却很轻。

宝宝看一看。
亮一下。暗一下。
像在打招呼。你好。你好。

看一会儿就够了。
眼睛可以休息。
星星不会跑掉。

爸爸指一指。妈妈说，星星。
然后把灯光调小。
只留一点点。

晚安，星星。
晚安，宝宝。`,
      `夜深了。星星还亮着。
它们不吵。它们只亮。
宝宝也不用吵。宝宝只是在。

小被子拉高一点。
露出小脸。暖着小脚。
刚刚好。

星星在天上值夜。
爸爸妈妈在床边。
宝宝在最软的地方。

闭闭眼。
星星替你亮着。
睡吧，宝宝。睡吧。`,
    ],
  },
  {
    id: "wind",
    label: "小风",
    title: "风轻轻吹",
    category: "world",
    variants: [
      `小风来了。很小。
树叶说，沙。
窗帘说，呼。
然后都停住。

风不进屋子。
屋子里是宝宝的地方。
暖的。静的。软的。

爸爸听听风。
妈妈摇摇宝宝。
风远了。人还在。

宝宝不用跟着风走。
宝宝就在小床里。
晚安，小风。晚安，宝宝。`,
      `风从很远的地方来。
走过树。走过窗。
留下一声轻轻的呼。

宝宝听见了，就听。
没听见，也没关系。
小脚还是暖的。小手还是暖的。

我们把故事说慢。
比风还慢。
一下。一下。

风走了。
故事也要结束了。
留下抱抱。留下晚安。`,
    ],
  },
]

export function getTheme(id: string): Theme | undefined {
  return THEMES.find((theme) => theme.id === id)
}

export function composeStory(input: {
  themeId: string
  variant: number
  phrase?: string
  nickname?: string
}): Story | null {
  const theme = getTheme(input.themeId) ?? THEMES[0]
  if (!theme) return null
  const index =
    ((input.variant % theme.variants.length) + theme.variants.length) %
    theme.variants.length
  const base = theme.variants[index] ?? theme.variants[0]!
  const phrase = input.phrase ? cleanPhrase(input.phrase) : null
  const withPhrase = phrase ? `今天轻轻说说${phrase}。\n${base}` : base
  const text = personalize(withPhrase, input.nickname)
  const phraseNote = phrase ? `说到${phrase}。` : "短短的，软软的。"
  return {
    id: `custom-${theme.id}-${index}-${phrase ?? "plain"}`,
    title: theme.title,
    description: phraseNote,
    category: "custom",
    themeId: theme.id,
    themeLabel: theme.label,
    text,
    custom: true,
  }
}
