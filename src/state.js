// Remembers which posts were already sent, so you never get the same alert twice.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";

export const STATE_FILE = process.env.STATE_FILE || ".state/seen.json";

export async function loadState(file = STATE_FILE) {
  try {
    const data = JSON.parse(await readFile(file, "utf8"));
    return { firstRun: false, seen: data.seen || {} };
  } catch {
    return { firstRun: true, seen: {} };
  }
}

export async function saveState(state, file = STATE_FILE, keepDays = 7) {
  const cutoff = Date.now() - keepDays * 864e5;
  for (const [id, t] of Object.entries(state.seen)) if (t < cutoff) delete state.seen[id];
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify({ seen: state.seen }, null, 0));
}
