import { isLikelyAudioFileName, parseTitleArtistFromFileName } from '@/lib/audio-import'

const FOLDER_ID_PREFIX = 'folder:'

export type ScannedFolderSong = {
  id: string
  relativePath: string
  title: string
  artist: string
  durationSeconds: number
  mimeType: string
  fileHandle: FileSystemFileHandle
}

export function folderTrackId(relativePath: string): string {
  return `${FOLDER_ID_PREFIX}${encodeURIComponent(relativePath)}`
}

/** Memindai subfolder untuk file audio (tanpa menyalin ke IndexedDB). */
export async function scanDirectoryForAudio(
  root: FileSystemDirectoryHandle,
  options?: { maxFiles?: number; maxDepth?: number },
): Promise<ScannedFolderSong[]> {
  const maxFiles = options?.maxFiles ?? 1200
  const maxDepth = options?.maxDepth ?? 14
  const out: ScannedFolderSong[] = []

  async function walk(dir: FileSystemDirectoryHandle, prefix: string, depth: number) {
    if (out.length >= maxFiles || depth > maxDepth) return

    for await (const [name, handle] of dir.entries()) {
      if (out.length >= maxFiles) break

      if (handle.kind === 'file') {
        const fh = handle as FileSystemFileHandle
        if (!isLikelyAudioFileName(name)) continue
        const relativePath = `${prefix}${name}`
        const { title, artist } = parseTitleArtistFromFileName(name)
        out.push({
          id: folderTrackId(relativePath),
          relativePath,
          title,
          artist,
          durationSeconds: 0,
          mimeType: 'audio/mpeg',
          fileHandle: fh,
        })
      } else if (handle.kind === 'directory' && depth < maxDepth) {
        await walk(handle as FileSystemDirectoryHandle, `${prefix}${name}/`, depth + 1)
      }
    }
  }

  await walk(root, '', 0)
  return out
}
