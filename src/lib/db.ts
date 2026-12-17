/** Mała warstwa nad IndexedDB: magazyn kart SRS i magazyn klucz–wartość. */
import { course } from './course';

/** Każdy kurs ma własną bazę (Radek: papo-potiguar, Marina: papo-polaco). */
const DB_NAME = course().db;
const VERSION = 1;
let dbp: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('cards')) db.createObjectStore('cards', { keyPath: 'key' });
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    // Poproś o trwały zapis (Safari może inaczej czyścić dane po 7 dniach bez użycia).
    try { navigator.storage?.persist?.(); } catch { /* */ }
  }
  return dbp;
}

const wrap = <T>(r: IDBRequest<T>) => new Promise<T>((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const done = (tx: IDBTransaction) => new Promise<void>((res, rej) => { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); });

export async function getAll<T>(store: 'cards'): Promise<T[]> {
  const db = await open();
  return wrap(db.transaction(store).objectStore(store).getAll()) as Promise<T[]>;
}

export async function putMany<T>(store: 'cards', items: T[]) {
  const db = await open();
  const tx = db.transaction(store, 'readwrite');
  const os = tx.objectStore(store);
  for (const it of items) os.put(it);
  return done(tx);
}

export async function kvGet<T>(key: string): Promise<T | undefined> {
  const db = await open();
  return wrap(db.transaction('kv').objectStore('kv').get(key)) as Promise<T | undefined>;
}

export async function kvSet<T>(key: string, value: T) {
  const db = await open();
  const tx = db.transaction('kv', 'readwrite');
  tx.objectStore('kv').put(value, key);
  return done(tx);
}

export async function kvAll(): Promise<Record<string, unknown>> {
  const db = await open();
  const tx = db.transaction('kv');
  const os = tx.objectStore('kv');
  const [keys, vals] = await Promise.all([wrap(os.getAllKeys()), wrap(os.getAll())]);
  return Object.fromEntries(keys.map((k, i) => [String(k), vals[i]]));
}

/** Zastępuje całą zawartość bazy (import kopii). */
export async function replaceAll(cards: unknown[], kv: Record<string, unknown>) {
  const db = await open();
  const tx = db.transaction(['cards', 'kv'], 'readwrite');
  const cs = tx.objectStore('cards'), ks = tx.objectStore('kv');
  cs.clear(); ks.clear();
  for (const c of cards) cs.put(c);
  for (const [k, v] of Object.entries(kv)) ks.put(v, k);
  return done(tx);
}
