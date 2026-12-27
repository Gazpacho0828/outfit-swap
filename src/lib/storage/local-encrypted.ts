import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { getServerConfig } from "../config";
import { decryptBuffer, encryptBuffer } from "./crypto";
import type {
  StorageAdapter,
  StorageGetResult,
  StoragePutInput,
  StoredAssetMeta,
} from "./types";

const ASSET_ID_RE = /^[a-zA-Z0-9_-]{16,64}$/;

export class LocalEncryptedStorage implements StorageAdapter {
  private readonly rootDir: string;
  private readonly encryptionKeyHex?: string;

  constructor(options?: { rootDir?: string; encryptionKeyHex?: string }) {
    this.rootDir = options?.rootDir || getServerConfig().storage.dir;
    this.encryptionKeyHex = options?.encryptionKeyHex;
  }

  private async ensureDir(): Promise<void> {
    await fs.mkdir(this.rootDir, { recursive: true, mode: 0o700 });
  }

  private blobPath(id: string): string {
    return path.join(this.rootDir, `${id}.enc`);
  }

  private metaPath(id: string): string {
    return path.join(this.rootDir, `${id}.meta.json`);
  }

  private assertSafeId(id: string): void {
    if (!ASSET_ID_RE.test(id)) {
      throw new Error("Invalid asset ID");
    }
  }

  async put(input: StoragePutInput): Promise<StoredAssetMeta> {
    await this.ensureDir();
    const id = crypto.randomBytes(18).toString("base64url");
    const now = Date.now();
    const maxTtl = getServerConfig().storage.retentionTtlMs;
    const ttlMs = input.ttlMs ? Math.min(input.ttlMs, maxTtl) : maxTtl;

    const { ciphertext, ivHex, authTagHex } = encryptBuffer(
      input.buffer,
      this.encryptionKeyHex
    );

    const meta: StoredAssetMeta = {
      id,
      sessionId: input.sessionId,
      kind: input.kind,
      contentType: input.contentType,
      sizeBytes: input.buffer.byteLength,
      width: input.width,
      height: input.height,
      createdAt: now,
      expiresAt: now + ttlMs,
      ivHex,
      authTagHex,
    };

    await fs.writeFile(this.blobPath(id), ciphertext, { mode: 0o600 });
    await fs.writeFile(this.metaPath(id), JSON.stringify(meta), {
      mode: 0o600,
    });

    return meta;
  }

  async getMeta(id: string): Promise<StoredAssetMeta | null> {
    if (!ASSET_ID_RE.test(id)) return null;
    try {
      const raw = await fs.readFile(this.metaPath(id), "utf8");
      const meta = JSON.parse(raw) as StoredAssetMeta;
      if (meta.expiresAt <= Date.now()) {
        await this.delete(id);
        return null;
      }
      return meta;
    } catch {
      return null;
    }
  }

  async get(id: string): Promise<StorageGetResult | null> {
    const meta = await this.getMeta(id);
    if (!meta) return null;

    try {
      const ciphertext = await fs.readFile(this.blobPath(id));
      const buffer = decryptBuffer(
        ciphertext,
        meta.ivHex,
        meta.authTagHex,
        this.encryptionKeyHex
      );
      return { meta, buffer };
    } catch {
      return null;
    }
  }

  async delete(id: string): Promise<boolean> {
    if (!ASSET_ID_RE.test(id)) return false;
    this.assertSafeId(id);
    let deleted = false;
    for (const file of [this.blobPath(id), this.metaPath(id)]) {
      try {
        await fs.unlink(file);
        deleted = true;
      } catch {
        // Already removed
      }
    }
    return deleted;
  }

  async deleteBySession(sessionId: string): Promise<number> {
    await this.ensureDir();
    let count = 0;
    const entries = await fs.readdir(this.rootDir);
    for (const entry of entries) {
      if (!entry.endsWith(".meta.json")) continue;
      const fullPath = path.join(this.rootDir, entry);
      try {
        const raw = await fs.readFile(fullPath, "utf8");
        const meta = JSON.parse(raw) as StoredAssetMeta;
        if (meta.sessionId === sessionId) {
          await this.delete(meta.id);
          count += 1;
        }
      } catch {
        // Ignore corrupt or concurrently deleted entries
      }
    }
    return count;
  }

  async purgeExpired(nowMs = Date.now()): Promise<number> {
    await this.ensureDir();
    let purged = 0;
    const entries = await fs.readdir(this.rootDir);
    for (const entry of entries) {
      if (!entry.endsWith(".meta.json")) continue;
      const fullPath = path.join(this.rootDir, entry);
      try {
        const raw = await fs.readFile(fullPath, "utf8");
        const meta = JSON.parse(raw) as StoredAssetMeta;
        if (meta.expiresAt <= nowMs) {
          await this.delete(meta.id);
          purged += 1;
        }
      } catch {
        // Ignore corrupt or concurrently deleted entries
      }
    }
    return purged;
  }
}
