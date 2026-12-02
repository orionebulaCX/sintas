// Local storage layer: IndexedDB (durable, large) with an in-memory fallback for
// contexts where IndexedDB is unavailable (private mode, some embedded previews).
import { openDB, type IDBPDatabase } from 'idb';

type Store = 'kv' | 'notes' | 'outbox' | 'events';
let dbp: Promise<IDBPDatabase | null> | null = null;
const mem: Record<Store, Map<IDBValidKey, unknown>> = { kv: new Map(), notes: new Map(), outbox: new Map(), events: new Map() };
let memSeq = 1;

function db() {
  if (!dbp) {
    dbp = openDB('sintas', 1, {
      upgrade(d) {
        d.createObjectStore('kv');
        d.createObjectStore('notes', { keyPath: 'id' });
        d.createObjectStore('outbox', { keyPath: 'seq', autoIncrement: true });
        d.createObjectStore('events', { keyPath: 'id' });
      },
    }).catch(() => null);
  }
  return dbp;
}

export async function kvGet<T>(key: string): Promise<T | undefined> {
  const d = await db();
  try { return d ? ((await d.get('kv', key)) as T) : (mem.kv.get(key) as T); } catch { return mem.kv.get(key) as T; }
}
export async function kvSet(key: string, value: unknown) {
  const d = await db();
  try { if (d) return void (await d.put('kv', value, key)); } catch { /* fall through */ }
  mem.kv.set(key, value);
}

export interface Note { id: string; text: string; updatedAt: string; checklist?: Record<string, boolean> }
export async function noteGet(id: string): Promise<Note | undefined> {
  const d = await db();
  try { return d ? await d.get('notes', id) : (mem.notes.get(id) as Note); } catch { return mem.notes.get(id) as Note; }
}
export async function notePut(n: Note) {
  const d = await db();
  try { if (d) return void (await d.put('notes', n)); } catch { /* */ }
  mem.notes.set(n.id, n);
}
export async function notesAll(): Promise<Note[]> {
  const d = await db();
  try { return d ? await d.getAll('notes') : ([...mem.notes.values()] as Note[]); } catch { return [...mem.notes.values()] as Note[]; }
}

export interface OutboxItem { seq?: number; kind: 'note' | 'correction' | 'sighting'; refId: string; body: string; lat?: number; lon?: number; createdAt: string }
export async function outboxAdd(item: OutboxItem) {
  const d = await db();
  try { if (d) return void (await d.add('outbox', item)); } catch { /* */ }
  mem.outbox.set(memSeq, { ...item, seq: memSeq++ });
}
export async function outboxAll(): Promise<OutboxItem[]> {
  const d = await db();
  try { return d ? await d.getAll('outbox') : ([...mem.outbox.values()] as OutboxItem[]); } catch { return [...mem.outbox.values()] as OutboxItem[]; }
}
export async function outboxDelete(seq: number) {
  const d = await db();
  try { if (d) return void (await d.delete('outbox', seq)); } catch { /* */ }
  mem.outbox.delete(seq);
}
