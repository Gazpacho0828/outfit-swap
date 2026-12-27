export type StoredAssetKind = "person" | "garment" | "result";

export interface StoredAssetMeta {
  id: string;
  sessionId: string;
  kind: StoredAssetKind;
  contentType: string;
  sizeBytes: number;
  width: number;
  height: number;
  createdAt: number;
  expiresAt: number;
  ivHex: string;
  authTagHex: string;
}

export interface StoragePutInput {
  sessionId: string;
  kind: StoredAssetKind;
  buffer: Buffer;
  contentType: string;
  width: number;
  height: number;
  ttlMs?: number;
}

export interface StorageGetResult {
  meta: StoredAssetMeta;
  buffer: Buffer;
}

export interface StorageAdapter {
  put(input: StoragePutInput): Promise<StoredAssetMeta>;
  get(id: string): Promise<StorageGetResult | null>;
  getMeta(id: string): Promise<StoredAssetMeta | null>;
  delete(id: string): Promise<boolean>;
  deleteBySession(sessionId: string): Promise<number>;
  purgeExpired(nowMs?: number): Promise<number>;
}
