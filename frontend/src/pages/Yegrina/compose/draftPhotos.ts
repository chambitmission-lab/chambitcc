// 쓰던 글의 사진 보관 (Single Responsibility: 고른 사진 파일을 이 기기의 IndexedDB 에 두고 꺼내기)
// 글은 localStorage 에 바로 적고(draft.ts), 그 글이 여기 사진을 이름으로 가리킨다.

const DB_NAME = 'chambit-yegrina-draft'
const STORE = 'photos'
const FILE_PREFIX = 'f-'
/** 다른 창에서 막 담은 사진을 지우지 않게 하루는 둔다 */
const KEEP_MS = 24 * 60 * 60 * 1000

export const isFileKey = (key: string) => key.startsWith(FILE_PREFIX)
export const newFileKey = () => FILE_PREFIX + Date.now() + '-' + Math.random().toString(36).slice(2, 10)

const openDb = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
    req.onblocked = () => reject(new Error('blocked'))
  })

/** 다 적힌 뒤에 끝난다 — 저장 공간이 모자라면 던진다 */
const inStore = async <T,>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>[]): Promise<T[]> => {
  const db = await openDb()
  try {
    return await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const requests = run(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(requests.map((r) => r.result))
      tx.onabort = () => reject(tx.error)
      tx.onerror = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

/** 담았으면 true */
export const keepPhoto = async (key: string, file: File): Promise<boolean> => {
  try {
    await inStore('readwrite', (s) => [s.put(file, key)])
    return true
  } catch {
    return false
  }
}

export const readPhotos = async (keys: string[]): Promise<Map<string, File>> => {
  if (keys.length === 0) return new Map()
  try {
    const files = await inStore<File | undefined>('readonly', (s) => keys.map((key) => s.get(key)))
    return new Map(keys.flatMap((key, i) => (files[i] ? [[key, files[i]] as const] : [])))
  } catch {
    return new Map()
  }
}

export const dropPhotos = async (keys: string[]) => {
  if (keys.length === 0) return
  try {
    await inStore('readwrite', (s) => keys.map((key) => s.delete(key)))
  } catch {
    // 못 지우면 다음에 창을 열 때 다시 지운다
  }
}

/** 어느 글도 가리키지 않는 사진을 치운다 */
export const sweepPhotos = async (used: Set<string>, now = Date.now()) => {
  try {
    const [keys] = await inStore('readonly', (s) => [s.getAllKeys()])
    await dropPhotos(keys.map(String).filter((key) => !used.has(key) && now - Number(key.split('-')[1]) > KEEP_MS))
  } catch {
    // 저장소를 못 여는 브라우저면 치울 것도 없다
  }
}
