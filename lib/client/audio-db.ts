import type { ParentId, VoiceMode } from "@/lib/types"

const DB_NAME = "qingqingshuo"
const DB_VERSION = 1
const STORE = "clips"

export type SavedClip = {
  id: string
  storyId: string
  parent: ParentId
  textHash: string
  fingerprint: string
  mode: Exclude<VoiceMode, "preview">
  createdAt: number
  blob: Blob
}

function clipId(
  storyId: string,
  parent: ParentId,
  textHash: string,
  fingerprint: string,
): string {
  return `${storyId}:${parent}:${textHash}:${fingerprint}`
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" })
        store.createIndex("byStory", ["storyId", "parent", "textHash"])
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function getClip(
  storyId: string,
  parent: ParentId,
  textHash: string,
  fingerprint: string,
): Promise<SavedClip | null> {
  const db = await openDb()
  const clip = await requestToPromise(
    db
      .transaction(STORE, "readonly")
      .objectStore(STORE)
      .get(clipId(storyId, parent, textHash, fingerprint)),
  )
  db.close()
  return (clip as SavedClip | undefined) ?? null
}

export async function getLatestClip(
  storyId: string,
  parent: ParentId,
  textHash: string,
): Promise<SavedClip | null> {
  const db = await openDb()
  const clips = (await requestToPromise(
    db
      .transaction(STORE, "readonly")
      .objectStore(STORE)
      .index("byStory")
      .getAll([storyId, parent, textHash]),
  )) as SavedClip[]
  db.close()
  clips.sort((a, b) => b.createdAt - a.createdAt)
  return clips[0] ?? null
}

export async function putClip(
  clip: Omit<SavedClip, "id" | "createdAt"> & { createdAt?: number },
): Promise<void> {
  const db = await openDb()
  const record: SavedClip = {
    ...clip,
    id: clipId(clip.storyId, clip.parent, clip.textHash, clip.fingerprint),
    createdAt: clip.createdAt ?? Date.now(),
  }
  await requestToPromise(
    db.transaction(STORE, "readwrite").objectStore(STORE).put(record),
  )
  db.close()
}

export async function countClips(): Promise<number> {
  const db = await openDb()
  const count = await requestToPromise(
    db.transaction(STORE, "readonly").objectStore(STORE).count(),
  )
  db.close()
  return count
}

export async function clearClips(): Promise<void> {
  const db = await openDb()
  await requestToPromise(db.transaction(STORE, "readwrite").objectStore(STORE).clear())
  db.close()
}
