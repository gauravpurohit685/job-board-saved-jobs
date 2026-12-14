import { readFile, writeFile, rename } from "node:fs/promises";

// Serialize mutations so overlapping requests cannot overwrite each other.
export function createSavedStore(path) {
  let pending = Promise.resolve();
  async function read() {
    try { return JSON.parse(await readFile(path, "utf8")); }
    catch (error) { if (error.code === "ENOENT") return []; throw error; }
  }
  return {
    async list() { await pending; return read(); },
    change(id, save) {
      const operation = pending.then(async () => {
        const ids = new Set(await read());
        if (save) ids.add(id); else ids.delete(id);
        const temporary = `${path}.tmp`;
        await writeFile(temporary, JSON.stringify([...ids], null, 2) + "\n");
        await rename(temporary, path);
      });
      pending = operation.catch(() => {});
      return operation;
    },
  };
}
