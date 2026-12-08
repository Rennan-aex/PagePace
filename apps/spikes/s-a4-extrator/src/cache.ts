import type { ExtractionCacheStore } from "../../../../packages/extractor/src/cache";

export async function openCache(): Promise<ExtractionCacheStore> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open("sa4-book-cache", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("books");
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });

  return {
    get(key) {
      return new Promise((resolve, reject) => {
        const request = db.transaction("books").objectStore("books").get(key);
        request.onsuccess = () => resolve(request.result ?? null);
        request.onerror = () => reject(request.error);
      });
    },
    set(key, value) {
      return new Promise((resolve, reject) => {
        const transaction = db.transaction("books", "readwrite");
        transaction.objectStore("books").put(value, key);
        transaction.oncomplete = () => resolve();
        transaction.onabort = () => reject(transaction.error);
      });
    },
  };
}
