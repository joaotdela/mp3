// source: src/lib/extractors/index.ts

import * as deezer from "./deezer"
import * as youtube from "./youtube"

interface ExtractedSong {
  title: string
  artist: string
  duration: number
  youtubeUrl?: string
}

interface ExtractResult {
  title?: string
  songs: ExtractedSong[]
  source: "deezer" | "youtube"
}

function detectSource(url: string): "deezer" | "youtube" | null {
  if (/deezer\.com|deezer\.page\.link|link\.deezer\.com/i.test(url)) return "deezer"
  if (/(youtube\.com|youtu\.be)/i.test(url)) return "youtube"
  return null
}

export async function extract(url: string): Promise<ExtractResult> {
  const source = detectSource(url)
  if (!source) {
    throw new Error(
      "URL não reconhecida. Use um link do Deezer (playlist/música) ou YouTube (vídeo/playlist)."
    )
  }

  if (source === "deezer") {
    const result = await deezer.extract(url)
    const rawSongs = deezer.normalizeTracks(result.songs)
    return {
      title: result.title,
      songs: rawSongs,
      source: "deezer",
    }
  }

  if (source === "youtube") {
    const result = youtube.extract(url)
    // Músicas do YouTube já vêm com youtubeUrl preenchido
    const songs = result.songs.map((s) => ({
      title: s.title,
      artist: s.artist,
      duration: s.duration,
      youtubeUrl: s.youtubeUrl,
    }))
    return {
      title: result.title,
      songs,
      source: "youtube",
    }
  }

  throw new Error("Plataforma não suportada")
}
