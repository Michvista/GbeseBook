const CACHE = "gbese-book-v1";
const APP_SHELL = ["/", "/book", "/manifest.webmanifest", "/icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) caches.open(CACHE).then((cache) => cache.put(request, response.clone()));
        return response;
      })
      .catch(async () => (await caches.match(request)) || (await caches.match("/book")) || Response.error()),
  );
});

const OFFLINE_DB = "gbese-book-offline";
const VOICE_STORE = "voice-notes";

function openOfflineDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(OFFLINE_DB, 1);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function claimVoiceNote(db, id) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(VOICE_STORE, "readwrite");
    const store = transaction.objectStore(VOICE_STORE);
    const request = store.get(id);
    let claimed = null;
    request.onsuccess = () => {
      const note = request.result;
      if (note && !note.draft && (!note.processingUntil || note.processingUntil < Date.now())) {
        note.processingUntil = Date.now() + 90_000;
        claimed = note;
        store.put(note);
      }
    };
    transaction.oncomplete = () => resolve(claimed);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

function saveVoiceDraft(db, note, draft) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(VOICE_STORE, "readwrite");
    note.draft = draft;
    delete note.processingUntil;
    transaction.objectStore(VOICE_STORE).put(note);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

function releaseVoiceNote(db, note) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(VOICE_STORE, "readwrite");
    delete note.processingUntil;
    transaction.objectStore(VOICE_STORE).put(note);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

async function processSavedVoiceNotes() {
  const db = await openOfflineDb();
  let processed = false;
  try {
    const notes = await new Promise((resolve, reject) => {
      const request = db.transaction(VOICE_STORE, "readonly").objectStore(VOICE_STORE).getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    for (const note of notes.sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
      const claimed = await claimVoiceNote(db, note.id);
      if (!claimed) continue;
      try {
        const form = new FormData();
        form.append("audio", claimed.blob, `voice.${claimed.mimeType?.includes("mp4") ? "mp4" : "webm"}`);
        form.append("language", claimed.language || "pcm");
        form.append("customers", JSON.stringify(claimed.customers || []));
        const response = await fetch("/api/hear", { method: "POST", credentials: "include", body: form });
        if (!response.ok) throw new Error(`Voice sync failed with status ${response.status}`);
        await saveVoiceDraft(db, claimed, await response.json());
        processed = true;
      } catch (error) {
        await releaseVoiceNote(db, claimed);
        throw error;
      }
    }
  } finally {
    db.close();
  }
  if (processed) {
    const pages = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const page of pages) page.postMessage({ type: "gbese-voice-sync-complete" });
  }
}

self.addEventListener("sync", (event) => {
  if (event.tag === "gbese-voice-sync") event.waitUntil(processSavedVoiceNotes());
});
