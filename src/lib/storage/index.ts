import { LocalEncryptedStorage } from "./local-encrypted";
import type { StorageAdapter } from "./types";

let storageInstance: StorageAdapter | null = null;
let lastPurgeAt = 0;
const PURGE_INTERVAL_MS = 5 * 60 * 1000; // sweep at least every 5 minutes

export function getStorage(): StorageAdapter {
  if (!storageInstance) {
    storageInstance = new LocalEncryptedStorage();
  }
  return storageInstance;
}

export function setStorageForTesting(adapter: StorageAdapter | null): void {
  storageInstance = adapter;
}

export async function maybePurgeExpiredAssets(): Promise<void> {
  const now = Date.now();
  if (now - lastPurgeAt < PURGE_INTERVAL_MS) return;
  lastPurgeAt = now;
  try {
    await getStorage().purgeExpired(now);
  } catch {
    // Non-blocking cleanup sweep
  }
}
