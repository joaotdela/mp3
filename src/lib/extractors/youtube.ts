// source: src/lib/extractors/youtube.ts

import { execSync } from "child_process"
import type { StdioOptions } from "child_process"

interface YouTubeItem {
  title: string
  artist: string
  duration: number
  youtubeUrl: string
}

function execCapture(cmd: string, extraTimeout?: number): string {
  try {
    return execSync(cmd, {
      timeout: extraTimeout || 30000,
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
    })
  } catch (e: any) {
    const stdout = e.stdout || ""
    if (stdout.trim()) return stdout
    throw new Error(e.stderr?.trim() || "yt-dlp error")
  }
}

function isYoutubeUrl(url: string): boolean {
  return /(youtube\.com|youtu\.be)/i.test(url)
}

function isPlaylist(url: string): boolean {
  // Apenas URLs explícitas de playlist (/playlist/ no path)
  if (/youtube\.com\/playlist\//i.test(url)) return true
  // Ignora &list= de vídeos individuais (incluindo Mix automáticos RDMM, RD, etc)
  return false
}

export function extract(url: string): { title?: string; songs: YouTubeItem[] } {
  if (!isYoutubeUrl(url)) {
    throw new Error("URL do YouTube inválida")
  }

  if (isPlaylist(url)) {
    return extractPlaylist(url)
  }
  return extractVideo(url)
}

function extractPlaylist(url: string): { title?: string; songs: YouTubeItem[] } {
  // Primeiro obtém o título da playlist
  let playlistTitle: string | undefined
  try {
    const info = execCapture(`yt-dlp --dump-json --flat-playlist --playlist-end 1 "${url}"`, 15000)
    const first = JSON.parse(info.trim().split("\n")[0])
    playlistTitle = first.playlist_title || first.playlist || "YouTube Playlist"
  } catch {
    playlistTitle = "YouTube Playlist"
  }

  // Depois obtém todos os itens
  const cmd = `yt-dlp --flat-playlist --dump-json "${url}"`
  let output: string
  try {
    output = execCapture(cmd)
  } catch {
    throw new Error("Erro ao extrair playlist do YouTube")
  }

  const lines = output.trim().split("\n").filter(Boolean)
  const songs: YouTubeItem[] = []

  for (const line of lines) {
    try {
      const data = JSON.parse(line)
      if (!data.id || !data.title) continue

      songs.push({
        title: data.title,
        artist: data.channel || data.uploader || data.channel_id || "YouTube",
        duration: data.duration || 0,
        youtubeUrl: `https://youtube.com/watch?v=${data.id}`,
      })
    } catch {
      continue
    }
  }

  return { title: playlistTitle, songs }
}

function extractVideo(url: string): { title?: string; songs: YouTubeItem[] } {
  const output = execCapture(`yt-dlp --dump-json --no-playlist "${url}"`, 15000)
  const data = JSON.parse(output.trim())

  return {
    title: data.title,
    songs: [
      {
        title: data.title,
        artist: data.channel || data.uploader || "YouTube",
        duration: data.duration || 0,
        youtubeUrl: `https://youtube.com/watch?v=${data.id}`,
      },
    ],
  }
}
