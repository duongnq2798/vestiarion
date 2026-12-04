import "server-only";
import { WALRUS_BLOB_ID, recordBytes, type InvoiceRecord, type PayoutReceipt } from "./records";
import { morseWriter, type MorseWriterFactory, type StoredBlob, type WalrusCollection } from "./morse";
import type { WalrusSettings } from "./settings";

export type { MorseWriter, MorseWriterFactory, StoredBlob, WalrusCollection } from "./morse";

/**
 * Writes one record to the deployment's Morse publication on Walrus (docs/superpowers/specs/2026-12-04-walrus-records-design.md
 * WR2): the bytes are uploaded to Walrus and added as a new published entry in one collection, in two Sui transactions.
 */

/** Why a write failed, as safe to keep and log: the error's kind and its message, never the key. */
export function walrusErrorText(error: unknown, settings: Pick<WalrusSettings, "privateKey">): string {
  const kind = error instanceof Error ? error.name : "Error";
  const message = error instanceof Error ? error.message : String(error);
  return `${kind}: ${message}`.split(settings.privateKey).join("[key]").slice(0, 500);
}

/**
 * Stores one record and returns where it is. Throws when the write fails or Walrus answers with something that is not
 * a blob id; the caller keeps the error (`walrusErrorText`) and tries again later.
 */
export async function storeRecordOnWalrus(
  settings: WalrusSettings,
  input: { collection: WalrusCollection; name: string; record: InvoiceRecord | PayoutReceipt },
  factory: MorseWriterFactory = morseWriter
): Promise<StoredBlob> {
  const writer = await factory(settings);
  const stored = await writer.addEntry({
    collectionName: input.collection,
    name: input.name,
    bytes: recordBytes(input.record),
    contentType: "application/json",
    epochs: settings.epochs,
  });
  if (!WALRUS_BLOB_ID.test(stored.blobId)) throw new Error("Walrus answered without a blob id");
  return stored;
}
