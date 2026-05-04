const DB_NAME = 'paw-music-root'
const DB_VERSION = 1
const STORE = 'kv'
const ROOT_KEY = 'musicDirectory'

type RootRow = { key: typeof ROOT_KEY; handle: FileSystemDirectoryHandle }

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onerror = () => reject(req.error ?? new Error('IDB music root gagal dibuka'))
    req.onsuccess = () => resolve(req.result)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'key' })
      }
    }
  })
}

export async function ensureDirectoryReadPermission(
  dir: FileSystemDirectoryHandle,
): Promise<boolean> {
  const opts = { mode: 'read' as const }
  try {
    if ((await dir.queryPermission(opts)) === 'granted') return true
    return (await dir.requestPermission(opts)) === 'granted'
  } catch {
    return false
  }
}

export async function saveMusicRootHandle(handle: FileSystemDirectoryHandle): Promise<void> {
  const db = await openDb()
  try {
    await new Promise<void>((resolve, reject) => {
      let done = false
      const end = (fn: () => void) => {
        if (done) return
        done = true
        fn()
      }
      const tx = db.transaction(STORE, 'readwrite')
      tx.oncomplete = () => end(() => resolve())
      tx.onerror = () => end(() => reject(tx.error ?? new Error('Gagal simpan folder musik')))
      tx.onabort = () => end(() => reject(new Error('Simpan folder musik dibatalkan')))
      tx.objectStore(STORE).put({ key: ROOT_KEY, handle } satisfies RootRow)
    })
  } finally {
    db.close()
  }
}

export async function getMusicRootHandle(): Promise<FileSystemDirectoryHandle | null> {
  const db = await openDb()
  try {
    return await new Promise<FileSystemDirectoryHandle | null>((resolve, reject) => {
      let done = false
      const end = (fn: () => void) => {
        if (done) return
        done = true
        fn()
      }
      const tx = db.transaction(STORE, 'readonly')
      const r = tx.objectStore(STORE).get(ROOT_KEY)
      let row: RootRow | undefined
      r.onsuccess = () => {
        row = r.result as RootRow | undefined
      }
      tx.oncomplete = () => end(() => resolve(row?.handle ?? null))
      tx.onerror = () => end(() => reject(tx.error ?? new Error('Gagal baca folder musik')))
      tx.onabort = () => end(() => reject(new Error('Baca folder musik dibatalkan')))
    })
  } finally {
    db.close()
  }
}

export async function clearMusicRootHandle(): Promise<void> {
  const db = await openDb()
  try {
    await new Promise<void>((resolve, reject) => {
      let done = false
      const end = (fn: () => void) => {
        if (done) return
        done = true
        fn()
      }
      const tx = db.transaction(STORE, 'readwrite')
      tx.oncomplete = () => end(() => resolve())
      tx.onerror = () => end(() => reject(tx.error ?? new Error('Gagal hapus folder musik')))
      tx.onabort = () => end(() => reject(new Error('Hapus folder musik dibatalkan')))
      tx.objectStore(STORE).delete(ROOT_KEY)
    })
  } finally {
    db.close()
  }
}

export function isDirectoryPickerSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function'
}
