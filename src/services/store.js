import { readFile, writeFile } from "node:fs/promises";

export async function loadStore(storeFile) {
  const raw = await readFile(storeFile, "utf8");
  return JSON.parse(raw);
}

export async function persistStore(storeFile, store) {
  await writeFile(storeFile, JSON.stringify(store, null, 2), "utf8");
}
