const AUDIO_EXT = /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|webm|wma|aif|aiff|caf|mp2|mpa)$/i

/** Deteksi audio dari nama file (pemindaian folder / MIME kosong). */
export function isLikelyAudioFileName(fileName: string): boolean {
  return AUDIO_EXT.test(fileName)
}

/** Banyak OS/browser mengosongkan `file.type`; gunakan ekstensi sebagai cadangan. */
export function isLikelyAudioFile(file: File): boolean {
  if (file.type.startsWith('audio/')) return true
  if (file.type === 'audio/mp4' || file.type === 'video/mp4') return true
  if (file.type === '' || file.type === 'application/octet-stream') {
    return isLikelyAudioFileName(file.name)
  }
  return false
}

/** Durasi file audio (detik) via metadata browser. */
export function getAudioDurationFromFile(file: File): Promise<number> {
  const url = URL.createObjectURL(file)
  return new Promise((resolve) => {
    const audio = new Audio()
    audio.preload = 'metadata'
    let settled = false
    const done = (seconds: number) => {
      if (settled) return
      settled = true
      clearTimeout(timeout)
      URL.revokeObjectURL(url)
      resolve(seconds)
    }
    const timeout = setTimeout(() => done(0), 15_000)
    audio.onloadedmetadata = () => {
      const d = audio.duration
      done(Number.isFinite(d) && d > 0 ? d : 0)
    }
    audio.onerror = () => done(0)
    audio.src = url
    try {
      audio.load()
    } catch {
      done(0)
    }
  })
}

/** Judul dari nama file: "Artis - Judul.mp3" atau "Judul.mp3". */
export function parseTitleArtistFromFileName(fileName: string): { title: string; artist: string } {
  const base = fileName.replace(/\.[^/.]+$/, '').trim() || 'Tanpa judul'
  const sep = ' - '
  const idx = base.indexOf(sep)
  if (idx > 0) {
    return {
      artist: base.slice(0, idx).trim() || 'Artis tidak diketahui',
      title: base.slice(idx + sep.length).trim() || base,
    }
  }
  return { title: base, artist: 'Artis tidak diketahui' }
}
