const DB_NAME = 'paw-song-library'
const DB_VERSION = 1
const STORE_META = 'songMeta'
const STORE_BLOBS = 'songBlobs'

export type SongMeta = {
  id: string
  title: string
  artist: string
  durationSeconds: number
  mimeType: string
  createdAt: number
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'))
    req.onsuccess = () => resolve(req.result)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS, { keyPath: 'id' })
      }
    }
  })
}

function settleOnce(): {
  end: (fn: () => void) => void
} {
  let done = false
  return {
    end(fn: () => void) {
      if (done) return
      done = true
      fn()
    },
  }
}

export async function getAllSongMeta(): Promise<SongMeta[]> {
  const db = await openDb()
  try {
    return await new Promise<SongMeta[]>((resolve, reject) => {
      const { end } = settleOnce()
      const tx = db.transaction(STORE_META, 'readonly')
      const r = tx.objectStore(STORE_META).getAll()
      let rows: SongMeta[] = []
      r.onsuccess = () => {
        rows = (r.result as SongMeta[]) ?? []
      }
      tx.oncomplete = () => {
        end(() => resolve(rows.sort((a, b) => b.createdAt - a.createdAt)))
      }
      tx.onerror = () => {
        end(() => reject(tx.error ?? new Error('Gagal membaca daftar lagu')))
      }
      tx.onabort = () => {
        end(() => reject(new Error('Baca daftar lagu dibatalkan')))
      }
    })
  } finally {
    db.close()
  }
}

export async function getSongBlob(id: string): Promise<Blob | undefined> {
  const db = await openDb()
  try {
    return await new Promise<Blob | undefined>((resolve, reject) => {
      const { end } = settleOnce()
      const tx = db.transaction(STORE_BLOBS, 'readonly')
      const r = tx.objectStore(STORE_BLOBS).get(id)
      let blob: Blob | undefined
      r.onsuccess = () => {
        const row = r.result as { id: string; blob: Blob } | undefined
        blob = row?.blob
      }
      tx.oncomplete = () => {
        end(() => resolve(blob))
      }
      tx.onerror = () => {
        end(() => reject(tx.error ?? new Error('Gagal membaca file audio')))
      }
      tx.onabort = () => {
        end(() => reject(new Error('Baca audio dibatalkan')))
      }
    })
  } finally {
    db.close()
  }
}

type BlobRow = { id: string; blob: Blob }

export async function saveSong(meta: SongMeta, blob: Blob): Promise<void> {
  const db = await openDb()
  try {
    await new Promise<void>((resolve, reject) => {
      const { end } = settleOnce()
      const tx = db.transaction([STORE_META, STORE_BLOBS], 'readwrite')
      tx.oncomplete = () => {
        end(() => resolve())
      }
      tx.onerror = () => {
        end(() => reject(tx.error ?? new Error('Gagal menyimpan lagu')))
      }
      tx.onabort = () => {
        end(() => reject(new Error('Simpan lagu dibatalkan')))
      }
      tx.objectStore(STORE_META).put(meta)
      tx.objectStore(STORE_BLOBS).put({ id: meta.id, blob } satisfies BlobRow)
    })
  } finally {
    db.close()
  }
}

export async function deleteSong(id: string): Promise<void> {
  const db = await openDb()
  try {
    await new Promise<void>((resolve, reject) => {
      const { end } = settleOnce()
      const tx = db.transaction([STORE_META, STORE_BLOBS], 'readwrite')
      tx.oncomplete = () => {
        end(() => resolve())
      }
      tx.onerror = () => {
        end(() => reject(tx.error ?? new Error('Gagal menghapus lagu')))
      }
      tx.onabort = () => {
        end(() => reject(new Error('Hapus lagu dibatalkan')))
      }
      tx.objectStore(STORE_META).delete(id)
      tx.objectStore(STORE_BLOBS).delete(id)
    })
  } finally {
    db.close()
  }
}
