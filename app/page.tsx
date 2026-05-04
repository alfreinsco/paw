'use client'

import { useState, useCallback, useEffect, useRef, useMemo } from 'react'
import { Card } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { WaveformVisualizer } from '@/components/player/waveform-visualizer'
import { SectionButton } from '@/components/player/section-button'
import { TransposeControl } from '@/components/player/transpose-control'
import { PlayerControls } from '@/components/player/player-controls'
import { BottomNav } from '@/components/player/bottom-nav'
import {
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  Moon,
  Sun,
  Music,
  Search,
  Plus,
  Volume2,
  Smartphone,
} from 'lucide-react'
import { useTheme } from 'next-themes'
import type { SongMeta } from '@/lib/song-db'
import { getAllSongMeta, getSongBlob, saveSong } from '@/lib/song-db'
import {
  clearMusicRootHandle,
  ensureDirectoryReadPermission,
  getMusicRootHandle,
  isDirectoryPickerSupported,
  saveMusicRootHandle,
} from '@/lib/music-folder-settings'
import { scanDirectoryForAudio, type ScannedFolderSong } from '@/lib/scan-music-folder'
import {
  getAudioDurationFromFile,
  isLikelyAudioFile,
  parseTitleArtistFromFileName,
} from '@/lib/audio-import'

type Section = 'intro' | 'verse' | 'chorus' | 'bridge' | 'ending'
type NavTab = 'library' | 'player' | 'settings'

function scannedToSongMeta(s: ScannedFolderSong): SongMeta {
  return {
    id: s.id,
    title: s.title,
    artist: s.artist,
    durationSeconds: s.durationSeconds,
    mimeType: s.mimeType,
    createdAt: 0,
  }
}

export default function Home() {
  const { theme, setTheme, resolvedTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const [activeTab, setActiveTab] = useState<NavTab>('player')
  const [idbSongList, setIdbSongList] = useState<SongMeta[]>([])
  const [folderSongList, setFolderSongList] = useState<SongMeta[]>([])
  const [folderRootName, setFolderRootName] = useState<string | null>(null)
  const [linkFolderBusy, setLinkFolderBusy] = useState(false)
  const [librarySearch, setLibrarySearch] = useState('')
  const [durationOverride, setDurationOverride] = useState<number | null>(null)
  const folderHandlesRef = useRef<Map<string, FileSystemFileHandle>>(new Map())
  /** Mencegah hasil pemindaian lama menimpa setelah unlink / ganti folder. */
  const folderScanTokenRef = useRef(0)

  const [currentSong, setCurrentSong] = useState<SongMeta | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [volume, setVolume] = useState(80)
  const [transpose, setTranspose] = useState(0)
  const [activeSection, setActiveSection] = useState<Section | null>(null)
  const [queuedSection, setQueuedSection] = useState<Section | null>(null)
  const [waitForEnd, setWaitForEnd] = useState(false)
  const [importBusy, setImportBusy] = useState(false)
  const [importError, setImportError] = useState<string | null>(null)

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const objectUrlRef = useRef<string | null>(null)
  const waitForEndRef = useRef(waitForEnd)
  const queuedSectionRef = useRef<Section | null>(null)
  const isPlayingRef = useRef(isPlaying)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const librarySongs = useMemo(
    () => [...folderSongList, ...idbSongList],
    [folderSongList, idbSongList],
  )

  waitForEndRef.current = waitForEnd
  queuedSectionRef.current = queuedSection
  isPlayingRef.current = isPlaying

  const refreshLibrary = useCallback(async () => {
    const list = await getAllSongMeta()
    setIdbSongList(list)
  }, [])

  /** Sinkronkan lagu yang dipilih bila daftar berubah (folder diimpor ulang / IDB). */
  useEffect(() => {
    setCurrentSong((prev) => {
      if (librarySongs.length === 0) return null
      if (prev && librarySongs.some((s) => s.id === prev.id)) return prev
      return librarySongs[0]
    })
  }, [librarySongs])

  const applyFolderScan = useCallback(async (root: FileSystemDirectoryHandle, token: number) => {
    const scanned = await scanDirectoryForAudio(root)
    if (token !== folderScanTokenRef.current) return
    const m = new Map<string, FileSystemFileHandle>()
    for (const s of scanned) {
      m.set(s.id, s.fileHandle)
    }
    folderHandlesRef.current = m
    setFolderSongList(scanned.map(scannedToSongMeta))
    setFolderRootName(root.name)
  }, [])

  /** Pulihkan folder musik tersimpan (tanpa unggah ulang). */
  useEffect(() => {
    if (!mounted) return
    let cancelled = false
    const tokenAtStart = folderScanTokenRef.current
    ;(async () => {
      const root = await getMusicRootHandle()
      if (cancelled || folderScanTokenRef.current !== tokenAtStart || !root) return
      const ok = await ensureDirectoryReadPermission(root)
      if (cancelled || folderScanTokenRef.current !== tokenAtStart || !ok) return
      try {
        await applyFolderScan(root, tokenAtStart)
      } catch {
        /* handle tidak valid lagi */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [mounted, applyFolderScan])

  useEffect(() => {
    setMounted(true)
    void refreshLibrary()
  }, [refreshLibrary])

  /** Muat ulang dari IndexedDB saat membuka Library (hindari daftar kosong bila impor berhasil). */
  useEffect(() => {
    if (activeTab === 'library' && mounted) {
      void refreshLibrary()
    }
  }, [activeTab, mounted, refreshLibrary])

  /** Audio element + events */
  useEffect(() => {
    const audio = new Audio()
    audioRef.current = audio

    const onTimeUpdate = () => setProgress(audio.currentTime)

    const onEnded = () => {
      setIsPlaying(false)
      setProgress(0)
      if (waitForEndRef.current && queuedSectionRef.current) {
        setActiveSection(queuedSectionRef.current)
        setQueuedSection(null)
      }
    }

    audio.addEventListener('timeupdate', onTimeUpdate)
    audio.addEventListener('ended', onEnded)

    return () => {
      audio.pause()
      audio.removeEventListener('timeupdate', onTimeUpdate)
      audio.removeEventListener('ended', onEnded)
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current)
        objectUrlRef.current = null
      }
      audioRef.current = null
    }
  }, [])

  useEffect(() => {
    setDurationOverride(null)
  }, [currentSong?.id])

  /** Muat sumber audio: IndexedDB atau file langsung dari folder (File System Access API). */
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    if (!currentSong) {
      audio.pause()
      audio.removeAttribute('src')
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current)
        objectUrlRef.current = null
      }
      setProgress(0)
      return
    }

    let cancelled = false
    audio.pause()

    ;(async () => {
      let blob: Blob | undefined
      if (currentSong.id.startsWith('folder:')) {
        const fh = folderHandlesRef.current.get(currentSong.id)
        if (fh) {
          try {
            blob = await fh.getFile()
          } catch {
            blob = undefined
          }
        }
      } else {
        blob = await getSongBlob(currentSong.id)
      }
      if (cancelled || !blob) return

      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current)
        objectUrlRef.current = null
      }

      const url = URL.createObjectURL(blob)
      objectUrlRef.current = url
      audio.src = url
      audio.load()

      await new Promise<void>((resolve) => {
        const done = () => {
          audio.removeEventListener('canplay', done)
          audio.removeEventListener('error', onErr)
          resolve()
        }
        const onErr = () => {
          audio.removeEventListener('canplay', done)
          audio.removeEventListener('error', onErr)
          resolve()
        }
        audio.addEventListener('canplay', done)
        audio.addEventListener('error', onErr)
      })

      if (cancelled) return
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDurationOverride(audio.duration)
      }
      audio.currentTime = 0
      setProgress(0)
      if (isPlayingRef.current) {
        void audio.play().catch(() => setIsPlaying(false))
      }
    })()

    return () => {
      cancelled = true
    }
  }, [currentSong?.id])

  /** Play / pause */
  useEffect(() => {
    const audio = audioRef.current
    if (!audio?.src) return
    if (isPlaying) {
      void audio.play().catch(() => setIsPlaying(false))
    } else {
      audio.pause()
    }
  }, [isPlaying])

  /** Volume */
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.volume = Math.min(1, Math.max(0, volume / 100))
  }, [volume])

  const sections: Section[] = ['intro', 'verse', 'chorus', 'bridge', 'ending']

  const handleSectionClick = useCallback(
    (section: Section) => {
      if (waitForEnd) {
        setQueuedSection(section)
      } else {
        setActiveSection(section)
      }
    },
    [waitForEnd],
  )

  const handleNextSong = () => {
    if (librarySongs.length === 0) return
    const idx = currentSong ? librarySongs.findIndex((s) => s.id === currentSong.id) : -1
    const next = librarySongs[(idx + 1) % librarySongs.length]
    setCurrentSong(next)
    setProgress(0)
    setActiveSection(null)
    setQueuedSection(null)
    setIsPlaying(true)
  }

  const handlePrevSong = () => {
    if (librarySongs.length === 0) return
    const idx = currentSong ? librarySongs.findIndex((s) => s.id === currentSong.id) : 0
    const prev = librarySongs[(idx - 1 + librarySongs.length) % librarySongs.length]
    setCurrentSong(prev)
    setProgress(0)
    setActiveSection(null)
    setQueuedSection(null)
    setIsPlaying(true)
  }

  const handleProgressChange = useCallback((value: number) => {
    const audio = audioRef.current
    if (audio && audio.src) {
      audio.currentTime = value
    }
    setProgress(value)
  }, [])

  const handlePlayPause = useCallback(() => {
    if (!currentSong) return
    setIsPlaying((p) => !p)
  }, [currentSong])

  const openFilePicker = () => {
    setImportError(null)
    fileInputRef.current?.click()
  }

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    e.target.value = ''
    if (!files?.length) return

    setImportBusy(true)
    setImportError(null)
    try {
      let added = 0
      for (const file of Array.from(files)) {
        if (!isLikelyAudioFile(file)) continue
        const durationSeconds = await getAudioDurationFromFile(file)
        const { title, artist } = parseTitleArtistFromFileName(file.name)
        const id =
          typeof crypto !== 'undefined' && 'randomUUID' in crypto
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`
        const meta: SongMeta = {
          id,
          title,
          artist,
          durationSeconds: durationSeconds || 0,
          mimeType: file.type && file.type.startsWith('audio') ? file.type : 'audio/mpeg',
          createdAt: Date.now(),
        }
        await saveSong(meta, file)
        added += 1
      }
      if (added === 0) {
        setImportError(
          'Tidak ada file audio yang dikenali. Pilih .mp3, .m4a, .wav, .ogg, dll. (beberapa perangkat tidak mengisi tipe MIME; ekstensi file tetap dicek.)',
        )
        return
      }
      await refreshLibrary()
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Gagal menyimpan lagu')
    } finally {
      setImportBusy(false)
    }
  }

  const handleLinkMusicFolder = async () => {
    if (!isDirectoryPickerSupported()) {
      setImportError(
        'Browser ini tidak mendukung pemilihan folder. Gunakan Chrome atau Edge di desktop, atau tetap gunakan tombol + untuk menambah file.',
      )
      return
    }
    setImportError(null)
    setLinkFolderBusy(true)
    try {
      const dir = await window.showDirectoryPicker({
        id: 'paw-music-library',
        mode: 'read',
        startIn: 'music',
      })
      const ok = await ensureDirectoryReadPermission(dir)
      if (!ok) {
        setImportError('Izin baca folder ditolak. Coba pilih folder lagi dan izinkan akses.')
        return
      }
      await saveMusicRootHandle(dir)
      const token = ++folderScanTokenRef.current
      await applyFolderScan(dir, token)
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return
      setImportError(e instanceof Error ? e.message : 'Gagal menghubungkan folder musik')
    } finally {
      setLinkFolderBusy(false)
    }
  }

  const handleRefreshFolderList = async () => {
    setImportError(null)
    setLinkFolderBusy(true)
    try {
      const root = await getMusicRootHandle()
      if (!root) return
      const ok = await ensureDirectoryReadPermission(root)
      if (!ok) {
        setImportError('Izin baca folder ditolak. Izinkan akses lalu coba segarkan lagi.')
        return
      }
      const token = ++folderScanTokenRef.current
      await applyFolderScan(root, token)
    } catch (e) {
      setImportError(e instanceof Error ? e.message : 'Gagal memperbarui daftar folder')
    } finally {
      setLinkFolderBusy(false)
    }
  }

  const handleUnlinkMusicFolder = async () => {
    setImportError(null)
    folderScanTokenRef.current += 1
    try {
      await clearMusicRootHandle()
      setFolderSongList([])
      setFolderRootName(null)
      folderHandlesRef.current = new Map()
    } catch (e) {
      setImportError(e instanceof Error ? e.message : 'Gagal memutus folder')
    }
  }

  const filteredLibrary = librarySongs.filter((s) => {
    const q = librarySearch.trim().toLowerCase()
    if (!q) return true
    return s.title.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q)
  })

  const durationSeconds = currentSong?.durationSeconds ?? 0
  const safeDuration = Math.max(durationSeconds, durationOverride ?? 0, 0.01)
  const waveformProgress = safeDuration > 0 ? progress / safeDuration : 0

  return (
    <main className="min-h-screen bg-background pb-24">
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        multiple
        className="sr-only"
        aria-hidden
        onChange={handleFileInputChange}
      />

      {/* PLAYER TAB */}
      {activeTab === 'player' && (
        <div className="mx-auto mt-2 max-w-md space-y-6 p-4">
          {!currentSong || librarySongs.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-border bg-card/50 px-6 py-16 text-center">
              <Music className="h-14 w-14 text-muted-foreground" />
              <div>
                <p className="text-lg font-semibold text-foreground">Belum ada lagu</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Tambahkan file audio dari perpustakaan, lalu putar di sini.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('library')
                  openFilePicker()
                }}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                Buka perpustakaan & tambah lagu
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={handlePrevSong}
                  disabled={librarySongs.length < 2}
                  className="rounded-lg p-2 transition-colors hover:bg-muted disabled:opacity-40"
                >
                  <ChevronLeft className="h-6 w-6 text-muted-foreground" />
                </button>

                <div className="flex-1 text-center">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Now Playing
                  </h2>
                  <h1 className="mt-1 text-2xl font-bold text-foreground">{currentSong.title}</h1>
                  <p className="mt-1 text-sm text-muted-foreground">{currentSong.artist}</p>
                </div>

                <button
                  type="button"
                  onClick={handleNextSong}
                  disabled={librarySongs.length < 2}
                  className="rounded-lg p-2 transition-colors hover:bg-muted disabled:opacity-40"
                >
                  <ChevronRight className="h-6 w-6 text-muted-foreground" />
                </button>
              </div>

              <Card className="border-border bg-card p-2">
                <WaveformVisualizer isPlaying={isPlaying} progress={waveformProgress} />
              </Card>

              <div className="space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Sections
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {sections.slice(0, 3).map((section) => (
                    <SectionButton
                      key={section}
                      label={section.charAt(0).toUpperCase() + section.slice(1)}
                      isActive={activeSection === section}
                      isQueued={queuedSection === section}
                      onClick={() => handleSectionClick(section)}
                    />
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {sections.slice(3).map((section) => (
                    <SectionButton
                      key={section}
                      label={section.charAt(0).toUpperCase() + section.slice(1)}
                      isActive={activeSection === section}
                      isQueued={queuedSection === section}
                      onClick={() => handleSectionClick(section)}
                    />
                  ))}
                </div>
              </div>

              <Card className="flex items-center justify-between border-border bg-card p-4">
                <Label htmlFor="wait-for-end" className="cursor-pointer text-sm font-medium">
                  Wait for End
                </Label>
                <Switch
                  id="wait-for-end"
                  checked={waitForEnd}
                  onCheckedChange={setWaitForEnd}
                  className="data-[state=checked]:bg-primary"
                />
              </Card>

              <TransposeControl transpose={transpose} onTransposeChange={setTranspose} />

              <PlayerControls
                isPlaying={isPlaying}
                onPlayPause={handlePlayPause}
                progress={progress}
                duration={safeDuration}
                onProgressChange={handleProgressChange}
                volume={volume}
                onVolumeChange={setVolume}
              />
            </>
          )}
        </div>
      )}

      {/* LIBRARY TAB */}
      {activeTab === 'library' && mounted && (
        <div className="min-h-screen bg-background pb-24">
          <div className="mx-auto mt-2 max-w-md space-y-4 p-4">
            <div className="mb-6 flex items-center justify-between">
              <h1 className="text-2xl font-bold text-foreground">Song Library</h1>
              <button
                type="button"
                onClick={openFilePicker}
                disabled={importBusy}
                className="rounded-lg border border-border p-2 transition-colors hover:bg-muted disabled:opacity-50"
                aria-label="Tambah lagu"
              >
                <Plus className="h-5 w-5 text-muted-foreground" />
              </button>
            </div>

            {importError && (
              <p className="rounded-lg border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {importError}
              </p>
            )}
            {importBusy && (
              <p className="text-sm text-muted-foreground">Mengimpor lagu…</p>
            )}

            <Card className="space-y-3 border-border bg-card p-4">
              <p className="text-sm text-muted-foreground">
                <strong className="text-foreground">Folder musik:</strong> pilih folder sekali (mis. folder
                Musik). Daftar lagu dibaca langsung dari disk — tidak perlu mengunggah ulang setiap kali,
                selama folder tetap di tempat yang sama dan izin masih diberikan.
              </p>
              {isDirectoryPickerSupported() ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleLinkMusicFolder()}
                    disabled={linkFolderBusy || importBusy}
                    className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                  >
                    <FolderOpen className="h-4 w-4 shrink-0" />
                    {linkFolderBusy ? 'Memindai…' : 'Hubungkan folder musik'}
                  </button>
                </div>
              ) : (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  Pemilihan folder tidak didukung di browser/perangkat ini. Gunakan Chrome atau Edge di
                  desktop, atau impor file dengan tombol +.
                </p>
              )}
              {folderRootName && (
                <div className="flex flex-col gap-2 border-t border-border pt-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                  <span className="font-medium text-foreground">
                    Terhubung: <span className="text-primary">{folderRootName}</span> ({folderSongList.length}{' '}
                    lagu)
                  </span>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      disabled={linkFolderBusy}
                      onClick={() => void handleRefreshFolderList()}
                      className="text-primary underline-offset-2 hover:underline disabled:opacity-50"
                    >
                      Segarkan daftar
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleUnlinkMusicFolder()}
                      className="text-destructive underline-offset-2 hover:underline"
                    >
                      Putuskan
                    </button>
                  </div>
                </div>
              )}
            </Card>

            <div className="relative">
              <Search className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
              <input
                placeholder="Cari lagu…"
                value={librarySearch}
                onChange={(e) => setLibrarySearch(e.target.value)}
                className="w-full rounded-lg border border-border bg-card py-2 pl-10 pr-4 text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              {filteredLibrary.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  {librarySongs.length === 0
                    ? 'Belum ada lagu. Hubungkan folder musik di atas, atau tekan + untuk menyimpan file ke perangkat (IndexedDB).'
                    : 'Tidak ada lagu yang cocok dengan pencarian.'}
                </p>
              ) : (
                filteredLibrary.map((song) => (
                  <button
                    key={song.id}
                    type="button"
                    onClick={() => {
                      setCurrentSong(song)
                      setProgress(0)
                      setActiveTab('player')
                      setIsPlaying(true)
                    }}
                    className="group flex w-full items-center gap-3 rounded-lg border border-border bg-card p-3 text-left transition-colors hover:border-border hover:bg-muted/80"
                  >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/15 transition-colors group-hover:bg-primary/25">
                      <Music className="h-6 w-6 text-primary" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-foreground">{song.title}</p>
                      <p className="truncate text-sm text-muted-foreground">{song.artist}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-xs text-muted-foreground">
                        {Math.floor(song.durationSeconds / 60)}:
                        {(Math.floor(song.durationSeconds) % 60).toString().padStart(2, '0')}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS TAB */}
      {activeTab === 'settings' && mounted && (
        <div className="min-h-screen bg-background pb-24">
          <div className="mx-auto mt-2 max-w-md space-y-6 p-4">
            <div className="mb-6">
              <h1 className="text-2xl font-bold text-foreground">Settings</h1>
            </div>

            <div className="space-y-4">
              <div className="px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Appearance
              </div>

              <Card className="border-border bg-card p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {(resolvedTheme ?? 'dark') === 'dark' ? (
                      <Moon className="h-5 w-5 text-muted-foreground" />
                    ) : (
                      <Sun className="h-5 w-5 text-amber-500" />
                    )}
                    <label className="text-sm font-medium text-foreground">Theme</label>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setTheme('light')}
                      className={`rounded px-3 py-1 text-sm font-medium transition-all ${
                        theme === 'light'
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted text-muted-foreground hover:bg-muted/80'
                      }`}
                    >
                      Light
                    </button>
                    <button
                      type="button"
                      onClick={() => setTheme('dark')}
                      className={`rounded px-3 py-1 text-sm font-medium transition-all ${
                        theme === 'dark'
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted text-muted-foreground hover:bg-muted/80'
                      }`}
                    >
                      Dark
                    </button>
                  </div>
                </div>
              </Card>
            </div>

            <div className="space-y-4">
              <div className="px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Audio
              </div>

              <Card className="space-y-4 border-border bg-card p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Volume2 className="h-5 w-5 text-muted-foreground" />
                    <label htmlFor="auto-play" className="text-sm font-medium text-foreground">
                      Auto-Play Next Section
                    </label>
                  </div>
                  <Switch id="auto-play" defaultChecked={false} />
                </div>

                <div className="flex items-center justify-between border-t border-border pt-2">
                  <div className="flex items-center gap-3">
                    <Volume2 className="h-5 w-5 text-muted-foreground" />
                    <label htmlFor="click-track" className="text-sm font-medium text-foreground">
                      Click Track
                    </label>
                  </div>
                  <Switch id="click-track" defaultChecked={true} />
                </div>
              </Card>
            </div>

            <div className="space-y-4">
              <div className="px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Device
              </div>

              <Card className="border-border bg-card p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Smartphone className="h-5 w-5 text-muted-foreground" />
                    <label htmlFor="screen-lock" className="text-sm font-medium text-foreground">
                      Keep Screen On
                    </label>
                  </div>
                  <Switch id="screen-lock" defaultChecked={true} />
                </div>
              </Card>
            </div>

            <div className="space-y-4">
              <div className="px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                About
              </div>

              <Card className="space-y-3 border-border bg-card p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">App Version</span>
                  <span className="font-mono text-sm text-foreground">1.0.0</span>
                </div>
                <div className="border-t border-border" />
                <button
                  type="button"
                  className="flex w-full items-center justify-between py-2 transition-colors hover:text-primary"
                >
                  <span className="text-sm text-muted-foreground">Privacy Policy</span>
                  <span className="text-muted-foreground">→</span>
                </button>
                <button
                  type="button"
                  className="flex w-full items-center justify-between py-2 transition-colors hover:text-primary"
                >
                  <span className="text-sm text-muted-foreground">Terms of Service</span>
                  <span className="text-muted-foreground">→</span>
                </button>
              </Card>
            </div>
          </div>
        </div>
      )}

      <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />
    </main>
  )
}
