"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { Song } from "@/types"
import UrlInput from "@/components/url-input"
import Pagination from "@/components/pagination"
import SearchModal from "@/components/search-modal"

const LIMIT = 15

type Status = "idle" | "extracting" | "ready" | "downloading"

export default function Home() {
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [songs, setSongs] = useState<Song[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [status, setStatus] = useState<Status>("idle")
  const [error, setError] = useState<string | null>(null)
  const [playlistTitle, setPlaylistTitle] = useState("")
  const [searchingSong, setSearchingSong] = useState<Song | null>(null)
  const [searchingYoutube, setSearchingYoutube] = useState(false)

  // Progresso do download
  const [downloadProgress, setDownloadProgress] = useState({ total: 0, done: 0, failed: 0 })

  const loadSongs = useCallback(async (sid: string, p: number) => {
    setSearchingYoutube(true)
    const resp = await fetch(`/api/session/${sid}/songs?page=${p}&limit=${LIMIT}`)
    const data = await resp.json()
    setSongs(data.songs)
    setTotal(data.total)
    setPage(data.page)
    setTotalPages(data.totalPages)
    setSearchingYoutube(false)
  }, [])

  const handleImport = async (url: string) => {
    setError(null)
    setStatus("extracting")
    setSessionId(null)
    setDownloadProgress({ total: 0, done: 0, failed: 0 })

    try {
      const resp = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      })
      const data = await resp.json()

      if (!resp.ok) {
        throw new Error(data.error || "Erro ao extrair")
      }

      setSessionId(data.sessionId)
      setPlaylistTitle(data.title || "")
      setSongs(data.songs)
      setTotal(data.total)
      setPage(1)
      setTotalPages(Math.ceil(data.total / LIMIT))
      setStatus("ready")
    } catch (err: any) {
      setError(err.message || "Erro ao processar URL")
      setStatus("idle")
    }
  }

  const handleAction = async (songId: string, action: string, youtubeUrl?: string) => {
    if (!sessionId) return
    const body: any = { action }
    if (youtubeUrl) body.youtubeUrl = youtubeUrl

    const resp = await fetch(`/api/session/${sessionId}/songs/${songId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })

    if (!resp.ok) {
      const err = await resp.json()
      setError(err.error || "Erro na ação")
      return
    }

    if (action === "download") {
      setStatus("downloading")
      // Polling de progresso
      const interval = setInterval(async () => {
        const progResp = await fetch(`/api/session/${sessionId}/progress`)
        const prog = await progResp.json()
        setDownloadProgress(prog)
        if (prog.done >= prog.total && prog.total > 0) {
          clearInterval(interval)
          setStatus("ready")
          loadSongs(sessionId, page)
        }
      }, 2000)
    } else {
      loadSongs(sessionId, page)
    }
  }

  const handleConfirmAll = async () => {
    if (!sessionId) return
    setStatus("downloading")
    const confirmResp = await fetch(`/api/session/${sessionId}/confirm-all`, { method: "POST" })
    if (!confirmResp.ok) {
      const err = await confirmResp.json().catch(() => ({}))
      setError(err.error || "Erro ao iniciar download")
      setStatus("ready")
      return
    }

    // Polling de progresso
    const interval = setInterval(async () => {
      const resp = await fetch(`/api/session/${sessionId}/progress`)
      const prog = await resp.json()
      setDownloadProgress(prog)
      if (prog.done >= prog.total && prog.total > 0) {
        clearInterval(interval)
        setStatus("ready")
        loadSongs(sessionId, page)
      }
    }, 2000)
  }

  const handleModalSelect = async (youtubeUrl: string, youtubeTitle: string) => {
    if (!sessionId || !searchingSong) return
    await fetch(`/api/session/${sessionId}/songs/${searchingSong.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "custom", youtubeUrl, youtubeTitle }),
    })
    setSearchingSong(null)
    loadSongs(sessionId, page)
  }

  const handleModalCustomUrl = async (youtubeUrl: string) => {
    if (!sessionId || !searchingSong) return
    await fetch(`/api/session/${sessionId}/songs/${searchingSong.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "custom", youtubeUrl }),
    })
    setSearchingSong(null)
    loadSongs(sessionId, page)
  }

  const confirmedCount = songs.filter((s) => s.status === "confirmed").length
  const allConfirmed = songs.length > 0 && songs.every((s) => s.status !== "pending")

  // Atualizar a página se sessionId mudar
  const fetchedKey = useRef<string | null>(null)
  useEffect(() => {
    const key = `${sessionId}-p${page}`
    if (sessionId && status === "ready" && fetchedKey.current !== key) {
      fetchedKey.current = key
      loadSongs(sessionId, page)
    }
  }, [sessionId, page, loadSongs, status])

  return (
    <main className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-1">Playlist to MP3</h1>
      <p className="text-zinc-500 text-sm mb-6">
        Cole a URL do Deezer ou YouTube, revise e baixe os MP3s.
      </p>

      {/* Input */}
      <UrlInput onImport={handleImport} loading={status === "extracting"} />

      {/* Erro */}
      {error && (
        <div className="mt-4 bg-red-900/50 border border-red-700 rounded-lg px-4 py-3 text-red-300 text-sm">
          {error}
        </div>
      )}

      {/* Loading */}
      {status === "extracting" && (
        <div className="mt-8 text-center text-zinc-400">
          <div className="inline-block w-6 h-6 border-2 border-zinc-600 border-t-emerald-500 rounded-full animate-spin mb-2" />
          <p>Extraindo e buscando no YouTube... (1 resultado por música)</p>
        </div>
      )}

      {/* Tabela */}
      {status !== "extracting" && songs.length > 0 && (
        <div className="mt-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <span className="text-zinc-400 text-sm">
                {total} música{total !== 1 ? "s" : ""}
                {playlistTitle ? ` — ${playlistTitle}` : ""}
              </span>
              {searchingYoutube && (
                <span className="ml-3 text-xs text-amber-500 animate-pulse">Buscando no YouTube...</span>
              )}
            </div>
            <div className="flex gap-2">
              {status === "ready" && (
                <button
                  onClick={handleConfirmAll}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                >
                  Baixar {confirmedCount} confirmada{confirmedCount !== 1 ? "s" : ""}
                </button>
              )}
            </div>
          </div>

          {/* Tabela */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-800 text-zinc-500 text-left">
                  <th className="pb-2 pr-2 w-10">#</th>
                  <th className="pb-2 pr-4">Música</th>
                  <th className="pb-2 pr-4">Resultado (YouTube)</th>
                  <th className="pb-2">Ação</th>
                </tr>
              </thead>
              <tbody>
                {songs.map((song, i) => (
                  <tr key={song.id} className="border-b border-zinc-800/50 hover:bg-zinc-900/50">
                    <td className="py-3 pr-2 text-zinc-500 align-top">
                      {(page - 1) * LIMIT + i + 1}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="font-medium text-zinc-200">{song.title}</div>
                      <div className="text-xs text-zinc-500">{song.artist}</div>
                      {song.duration && (
                        <div className="text-xs text-zinc-600">
                          {Math.floor(song.duration / 60)}:{String(song.duration % 60).padStart(2, "0")}
                        </div>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      {song.status === "skipped" ? (
                        <span className="text-zinc-600 text-xs">Ignorada</span>
                      ) : song.status === "downloaded" ? (
                        <div className="flex items-center gap-1 text-emerald-400 text-xs">
                          <span>✓ Baixado</span>
                        </div>
                      ) : song.status === "failed" ? (
                        <div className="flex items-center gap-1 text-red-500 text-xs">
                          <span>Falha</span>
                        </div>
                      ) : song.youtubeUrl ? (
                        <div>
                          <a
                            href={song.youtubeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-emerald-400 hover:text-emerald-300 underline underline-offset-2 text-xs font-medium"
                          >
                            {song.youtubeTitle || song.youtubeUrl}
                          </a>
                          {song.confidence !== undefined && (
                            <span
                              className={`ml-2 text-xs ${
                                song.confidence >= 0.7
                                  ? "text-emerald-500"
                                  : song.confidence >= 0.4
                                  ? "text-amber-500"
                                  : "text-red-500"
                              }`}
                            >
                              {Math.round(song.confidence * 100)}%
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-amber-500 text-xs">Sem resultado</span>
                      )}
                    </td>
                    <td className="py-3 w-24">
                      <div className="flex items-center gap-2">
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={song.status !== "skipped" && song.status !== "pending"}
                            disabled={song.status === "downloaded" || song.status === "failed"}
                            onChange={() =>
                              handleAction(
                                song.id,
                                song.status === "skipped" || song.status === "pending"
                                  ? "confirm"
                                  : "skip"
                              )
                            }
                            className="w-4 h-4 rounded border-zinc-600 bg-zinc-800 text-emerald-600 focus:ring-emerald-500 focus:ring-offset-0 accent-emerald-600"
                          />
                          <span className="text-xs text-zinc-500 select-none">Baixar</span>
                        </label>
                        <button
                          onClick={() => setSearchingSong(song)}
                          className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-xs transition-colors"
                          title="Trocar resultado"
                        >
                          ↻
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />

          {/* Download progress */}
          {status === "downloading" && (
            <div className="mt-6 bg-zinc-900 border border-zinc-700 rounded-lg p-4">
              <p className="text-sm text-zinc-300 mb-2">
                Baixando MP3s... {downloadProgress.done}/{downloadProgress.total}
                {downloadProgress.failed > 0 && ` (${downloadProgress.failed} falhas)`}
              </p>
              {downloadProgress.total > 0 && (
                <div className="w-full bg-zinc-800 rounded-full h-2">
                  <div
                    className="bg-emerald-600 h-2 rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.round(
                        (downloadProgress.done / downloadProgress.total) * 100
                      )}%`,
                    }}
                  />
                </div>
              )}
              {downloadProgress.done >= downloadProgress.total && downloadProgress.total > 0 && (
                <div className="mt-4">
                  <a
                    href={`/api/session/${sessionId}/download`}
                    className="inline-block bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-colors"
                  >
                    Baixar tudo (ZIP)
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Estado vazio */}
      {status === "idle" && !error && (
        <div className="mt-16 text-center text-zinc-600">
          <p className="text-5xl mb-4">🎵</p>
          <p>Cole o link de uma playlist ou música do Deezer ou YouTube</p>
        </div>
      )}

      {/* Modal de troca */}
      {searchingSong && sessionId && (
        <SearchModal
          sessionId={sessionId}
          song={searchingSong}
          onClose={() => setSearchingSong(null)}
          onSelect={handleModalSelect}
          onCustomUrl={handleModalCustomUrl}
        />
      )}
    </main>
  )
}
