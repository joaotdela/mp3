import { Session, Song, DownloadProgress } from "@/types"
import crypto from "crypto"

const sessions = new Map<string, Session>()

export function createSession(sourceUrl: string, songs: Song[], outputDir?: string): Session {
  const id = crypto.randomUUID()
  const session: Session = {
    id,
    sourceUrl,
    songs,
    outputDir,
    createdAt: Date.now(),
    downloadProgress: { total: 0, done: 0, failed: 0 },
  }
  sessions.set(id, session)
  return session
}

export function getSession(id: string): Session | undefined {
  return sessions.get(id)
}

export function updateSong(
  sessionId: string,
  songId: string,
  updates: Partial<Song>
): Session | undefined {
  const session = sessions.get(sessionId)
  if (!session) return undefined
  const idx = session.songs.findIndex((s) => s.id === songId)
  if (idx === -1) return undefined
  session.songs[idx] = { ...session.songs[idx], ...updates }
  return session
}

export function updateProgress(
  sessionId: string,
  progress: Partial<DownloadProgress>
): Session | undefined {
  const session = sessions.get(sessionId)
  if (!session) return undefined
  session.downloadProgress = { ...session.downloadProgress, ...progress }
  return session
}
