export function hashText(input: string): string {
  let a = 2166136261
  let b = 2166136261 ^ 0x9e3779b9
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i)
    a ^= code
    a = Math.imul(a, 16777619)
    b ^= code + i
    b = Math.imul(b, 2246822519)
  }
  return (
    (a >>> 0).toString(16).padStart(8, "0") +
    (b >>> 0).toString(16).padStart(8, "0")
  )
}
