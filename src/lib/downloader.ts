// source: src/lib/downloader.ts

import { spawn } from "child_process"
import path from "path"
import fs from "fs"
import archiver from "archiver"
import { getSession, updateSong, updateProgress } from "./sessions"

function sanitize(s: string): string {
  return s.replace(/[/\\:*?"<>|]/g, "_").trim()
}

function getOutputDir(session: { id: string; outputDir?: string }): string {
  if (session.outputDir) {
    // Se for caminho relativo, resolve a partir do cwd
    if (!path.isAbsolute(session.outputDir)) {
      return path.resolve(process.cwd(), session.outputDir)
    }
    return session.outputDir
  }
  // Fallback: downloads/<sessionId> (comportamento anterior)
  return path.join(process.cwd(), "downloads", session.id)
}

export function getSongPath(
  sessionId: string,
  title: string,
  artist: string
): string {
  const session = getSession(sessionId)
  if (!session) return ""
  const dir = getOutputDir(session)
  const filename = `${sanitize(artist)} - ${sanitize(title)}.mp3`
  return path.join(dir, filename)
}

export function downloadSong(
  sessionId: string,
  songId: string,
  youtubeUrl: string,
  title: string,
  artist: string
): Promise<void> {
  return new Promise((resolve) => {
    const session = getSession(sessionId)
    if (!session) { resolve(); return }

    const dir = getOutputDir(session)
    fs.mkdirSync(dir, { recursive: true })

    const outputPath = getSongPath(sessionId, title, artist)

    // Se o arquivo já existe, pula
    if (fs.existsSync(outputPath)) {
      updateSong(sessionId, songId, { status: "downloaded" })
      resolve()
      return
    }

    const proc = spawn("yt-dlp", [
      youtubeUrl,
      "-x",
      "--audio-format", "mp3",
      "--audio-quality", "0",
      "--embed-thumbnail",
      "--add-metadata",
      "-o", outputPath,
      "--no-playlist",
      "--quiet",
    ])

    proc.on("close", (code) => {
      if (code === 0 && fs.existsSync(outputPath)) {
        updateSong(sessionId, songId, { status: "downloaded" })
      } else {
        updateSong(sessionId, songId, { status: "failed" })
        updateProgress(sessionId, { failed: (getSession(sessionId)?.downloadProgress.failed || 0) + 1 })
      }
      resolve()
    })

    proc.on("error", () => {
      updateSong(sessionId, songId, { status: "failed" })
      updateProgress(sessionId, { failed: (getSession(sessionId)?.downloadProgress.failed || 0) + 1 })
      resolve()
    })
  })
}

export async function downloadAll(sessionId: string): Promise<void> {
  const session = getSession(sessionId)
  if (!session) return

  const toDownload = session.songs.filter((s) => s.status === "confirmed" && s.youtubeUrl)
  const total = toDownload.length
  updateProgress(sessionId, { total, done: 0, failed: 0 })

  let done = 0
  for (const song of toDownload) {
    await downloadSong(sessionId, song.id, song.youtubeUrl!, song.title, song.artist)
    done++
    updateProgress(sessionId, { done })
  }
}

export function cleanupSession(sessionId: string): void {
  const session = getSession(sessionId)
  if (!session) return
  const dir = getOutputDir(session)
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

export function createZip(sessionId: string): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const session = getSession(sessionId)
    if (!session) { reject(new Error("Session not found")); return }

    const dir = getOutputDir(session)
    const archive = archiver("zip", { zlib: { level: 6 } })
    const buffers: Buffer[] = []

    archive.on("data", (d: Buffer) => buffers.push(d))
    archive.on("end", () => resolve(new Uint8Array(Buffer.concat(buffers))))
    archive.on("error", reject)

    archive.directory(dir, false)
    archive.finalize()
  })
}
