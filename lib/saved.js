// new addition - File operations for persistent saved job IDs.
import { readFile, writeFile, rename } from "node:fs/promises";

// new addition - Serialize mutations so overlapping requests cannot overwrite each other.
export function createSavedStore(path) {
  let pending = Promise.resolve();
// new addition - Treat a missing data file as an empty saved list.
  async function read() {
    try { return JSON.parse(await readFile(path, "utf8")); }
    catch (error) { if (error.code === "ENOENT") return []; throw error; }
  }
  return {
// new addition - Wait for queued writes before reading saved IDs.
    async list() { await pending; return read(); },
    change(id, save) {
      const operation = pending.then(async () => {
        const ids = new Set(await read());
        if (save) ids.add(id); else ids.delete(id);
// new addition - Replace the data file only after the complete JSON is written.
        const temporary = `${path}.tmp`;
        await writeFile(temporary, JSON.stringify([...ids], null, 2) + "\n");
        await rename(temporary, path);
      });
// new addition - Keep the queue usable after a failed write; return the error to the caller.
      pending = operation.catch(() => {});
      return operation;
    },
  };
}
