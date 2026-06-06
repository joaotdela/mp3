export interface Session {
  id: string
  sourceUrl: string
  songs: Song[]
  outputDir?: string
  createdAt: number
  downloadProgress: DownloadProgress
}

export interface Song {
  id: string
  title: string
  artist: string
  duration?: number
  status: 'pending' | 'confirmed' | 'skipped' | 'downloaded' | 'failed'
  youtubeUrl?: string
  youtubeTitle?: string
  youtubeDuration?: number
  confidence?: number
}

export interface DownloadProgress {
  total: number
  done: number
  failed: number
}

export interface DeezerTrack {
  id: number
  title: string
  artist: { name: string }
  duration: number
}
