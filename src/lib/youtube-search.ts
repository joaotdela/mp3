// source: src/lib/youtube-search.ts

import { exec } from "child_process"
import util from "util"

const execAsync = util.promisify(exec)

interface YouTubeResult {
  url: string
  title: string
  duration: number
  confidence: number
}

function similarity(a: string, b: string): number {
  const aNorm = a.toLowerCase().replace(/[^a-z0-9\s]/g, "")
  const bNorm = b.toLowerCase().replace(/[^a-z0-9\s]/g, "")
  const aWords = new Set(aNorm.split(/\s+/).filter(Boolean))
  const bWords = new Set(bNorm.split(/\s+/).filter(Boolean))

  if (aWords.size === 0 || bWords.size === 0) return 0

  let intersection = 0
  for (const w of aWords) {
    if (bWords.has(w)) intersection++
  }

  return intersection / Math.max(aWords.size, bWords.size)
}

function durationDiff(a: number, b: number): number {
  if (!a || !b) return 0
  return Math.abs(a - b) / Math.max(a, b)
}

export async function searchYouTube(
  title: string,
  artist: string,
  targetDuration?: number
): Promise<YouTubeResult[]> {
  const query = `ytsearch1:${title} ${artist}`
  const cmd = `yt-dlp "${query}" --dump-json --no-playlist --max-downloads 1 2>/dev/null`

  let output = ""
  try {
    const result = await execAsync(cmd, { timeout: 30000 })
    output = result.stdout || ""
  } catch (e: any) {
    // yt-dlp pode retornar exit code != 0 mesmo com resultado (ex: falta JS runtime)
    output = e.stdout || ""
    if (!output.trim()) return []
  }

  const lines = output.trim().split("\n").filter(Boolean)
  const results: YouTubeResult[] = []

  for (const line of lines) {
    try {
      const data = JSON.parse(line)
      const ytTitle: string = data.title || ""
      const ytDuration: number = data.duration || 0

      // Score baseado em similaridade de título
      let score = similarity(title, ytTitle)

      // Bônus se o artista aparece no título do vídeo
      const artistWords = artist.toLowerCase().split(/\s+/)
      const titleLower = ytTitle.toLowerCase()
      const artistBonus = artistWords.some((w) => titleLower.includes(w)) ? 0.2 : 0

      // Penalidade por diferença de duração
      const durPenalty =
        targetDuration && ytDuration
          ? Math.min(durationDiff(targetDuration, ytDuration) * 0.5, 0.3)
          : 0

      const finalScore = Math.min(score + artistBonus - durPenalty, 1)

      results.push({
        url: `https://youtube.com/watch?v=${data.id}`,
        title: ytTitle,
        duration: ytDuration,
        confidence: Math.round(finalScore * 100) / 100,
      })
    } catch {
      continue
    }
  }

  return results.sort((a, b) => b.confidence - a.confidence)
}
