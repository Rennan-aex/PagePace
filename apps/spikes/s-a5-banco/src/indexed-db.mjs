function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("IndexedDB em uso por outra aba"));
  });
}

function transactionFinished(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
  });
}

export async function openIndexedDb() {
  const name = `pagepace-sa5-${crypto.randomUUID()}`;
  const request = indexedDB.open(name, 1);
  request.onupgradeneeded = () => {
    const db = request.result;
    db.createObjectStore("books", { keyPath: "id" });
    const notes = db.createObjectStore("notes", { keyPath: "id" });
    notes.createIndex("byTag", "tag");
    const boxes = db.createObjectStore("boxes", { keyPath: "id" });
    boxes.createIndex("byPage", ["bookId", "page"]);
  };
  const db = await requestResult(request);

  async function write(name, rows) {
    const tx = db.transaction(name, "readwrite", { durability: "strict" });
    const finished = transactionFinished(tx);
    const store = tx.objectStore(name);
    for (const row of rows) store.add(row);
    await finished;
  }

  async function read(name, select) {
    const tx = db.transaction(name);
    const [result] = await Promise.all([
      requestResult(select(tx.objectStore(name))),
      transactionFinished(tx),
    ]);
    return result;
  }

  return {
    runtime: navigator.userAgent,
    fts5: "sem recurso nativo",
    writeBooks: (rows) => write("books", rows),
    writeNotes: (rows) => write("notes", rows),
    writeBoxes: (rows) => write("boxes", rows),
    readBook: async (id) => (await read("books", (store) => store.get(id)))?.payload,
    readNote: async (id) => (await read("notes", (store) => store.get(id)))?.body,
    readPageBoxes: (book, page) =>
      read("boxes", (store) => store.index("byPage").getAll([book, page])),
    searchScan: async (term) => {
      const notes = await read("notes", (store) => store.getAll());
      return notes.filter((note) => note.body.includes(term)).map((note) => note.id);
    },
    filterTag: (tag) => read("notes", (store) => store.index("byTag").getAllKeys(tag)),
    dispose: async () => {
      db.close();
      await requestResult(indexedDB.deleteDatabase(name));
    },
  };
}
