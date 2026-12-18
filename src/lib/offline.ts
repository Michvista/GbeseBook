import type { Language, VoiceDraft } from "@/lib/types";

export interface QueuedVoiceNote {
  id: string;
  blob: Blob;
  mimeType: string;
  createdAt: string;
  language: Language;
  customers: Array<{ id: string; displayName: string }>;
  draft?: VoiceDraft;
  processingUntil?: number;
}

const DB_NAME = "gbese-book-offline";
const STORE_NAME = "voice-notes";
const VERSION = 1;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  if (typeof indexedDB === "undefined") throw new Error("Offline storage is not available");
  const database = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, mode);
      const request = action(transaction.objectStore(STORE_NAME));
      let result: T;
      request.onsuccess = () => { result = request.result; };
      request.onerror = () => reject(request.error);
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(transaction.error ?? new Error("The offline change could not be saved."));
    });
  } finally {
    database.close();
  }
}

export async function queueVoiceNote(note: QueuedVoiceNote): Promise<void> {
  await withStore("readwrite", (store) => store.put(note));
}

export async function getQueuedVoiceNotes(): Promise<QueuedVoiceNote[]> {
  try {
    const notes = await withStore<QueuedVoiceNote[]>("readonly", (store) => store.getAll());
    return notes.sort((a: QueuedVoiceNote, b: QueuedVoiceNote) => a.createdAt.localeCompare(b.createdAt));
  } catch {
    return [];
  }
}

export async function removeQueuedVoiceNote(id: string): Promise<void> {
  await withStore("readwrite", (store) => store.delete(id) as IDBRequest<undefined>);
}

export async function countQueuedVoiceNotes(): Promise<number> {
  try {
    return await withStore("readonly", (store) => store.count());
  } catch {
    return 0;
  }
}
