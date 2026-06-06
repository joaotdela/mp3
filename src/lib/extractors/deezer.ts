import { DeezerTrack } from "@/types"

function extractId(url: string): { type: "playlist" | "track"; id: string } | null {
  const patterns = [
    // https://www.deezer.com/playlist/123456789
    /deezer\.com\/(?:br\/)?playlist\/(\d+)/i,
    // https://www.deezer.com/track/123456789
    /deezer\.com\/(?:br\/)?track\/(\d+)/i,
    // deezer.page.link/xxx (shortlink)
    /deezer\.page\.link\/([\w-]+)/i,
  ]

  for (const p of patterns) {
    const m = url.match(p)
    if (m) {
      if (m[0].includes("/track/") || m[0].includes("/track?")) return { type: "track", id: m[1] }
      if (m[0].includes("/playlist/")) return { type: "playlist", id: m[1] }
    }
  }
  return null
}

async function resolveShortlink(url: string): Promise<string> {
  // Segue redirect do Deezer shortlink pra descobrir o tipo e ID real
  const resp = await fetch(url, { redirect: "manual" })
  if (resp.status >= 300 && resp.status < 400) {
    const loc = resp.headers.get("location")
    if (!loc) return url

    // link.deezer.com/?dest=<url-real>&awf=... — extrai o dest
    if (loc.includes("link.deezer.com") && loc.includes("dest=")) {
      const destMatch = loc.match(/[?&]dest=([^&]+)/)
      if (destMatch) {
        return decodeURIComponent(destMatch[1])
      }
    }

    return loc
  }
  return url
}

async function fetchJson(url: string): Promise<any> {
  const resp = await fetch(url, {
    headers: { "User-Agent": "PlaylistToMP3/1.0" },
  })
  if (!resp.ok) throw new Error(`Deezer API: ${resp.status} ${resp.statusText}`)
  return resp.json()
}

export async function extract(url: string) {
  let resolvedUrl = url

  // Resolver shortlink se necessário (page.link ou link.deezer.com)
  if (url.includes("page.link") || url.includes("link.deezer.com")) {
    resolvedUrl = await resolveShortlink(url)
    const parsed = extractId(resolvedUrl)
    if (!parsed) throw new Error("Não foi possível identificar o link do Deezer")
    return extractById(parsed.type, parsed.id)
  }

  const parsed = extractId(url)
  if (!parsed) throw new Error("Link do Deezer inválido. Use um link de playlist ou música do Deezer.")

  return extractById(parsed.type, parsed.id)
}

async function extractById(
  type: "playlist" | "track",
  id: string
): Promise<{ title?: string; songs: DeezerTrack[] }> {
  if (type === "playlist") {
    const data = await fetchJson(`https://api.deezer.com/playlist/${id}`)
    let allTracks = data.tracks?.data || []

    // Paginar para pegar TODAS as músicas
    let nextUrl = data.tracks?.next
    while (nextUrl) {
      const page = await fetchJson(nextUrl)
      allTracks = allTracks.concat(page.data || [])
      nextUrl = page.next
    }

    return {
      title: data.title,
      songs: allTracks,
    }
  } else {
    const data = await fetchJson(`https://api.deezer.com/track/${id}`)
    return {
      songs: [data],
    }
  }
}

export function normalizeTracks(
  tracks: DeezerTrack[]
): { title: string; artist: string; duration: number }[] {
  return tracks
    .filter((t: any) => t?.title && t?.artist?.name)
    .map((t: any) => ({
      title: t.title,
      artist: t.artist.name,
      duration: t.duration,
    }))
}
