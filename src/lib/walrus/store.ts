import "server-only";
import { WALRUS_BLOB_ID, recordBytes, type InvoiceRecord, type PayoutReceipt } from "./records";
import type { WalrusNetwork, WalrusSettings } from "./settings";

/**
 * Writes one record to the deployment's Morse publication on Walrus (docs/superpowers/specs/2026-12-04-walrus-records-design.md
 * WR2): the bytes are uploaded to Walrus and added as a new published entry in one collection, in two Sui transactions.
 * The SDK is loaded only when a record is written, so a deployment without Walrus never loads it.
 */

export type WalrusCollection = "invoices" | "receipts";

export interface StoredBlob {
  /** Walrus's content-addressed blob id: the record's address on any aggregator. */
  blobId: string;
  /** The blob's Sui object id. */
  blobObjectId: string;
  /** The Morse entry's id in its collection. */
  entryId: number;
  /** The Sui transaction that certified the blob and added the entry. */
  digest: string;
}

export interface MorseWriter {
  addEntry(args: { collectionName: WalrusCollection; name: string; bytes: Uint8Array; contentType: string; epochs: number }): Promise<StoredBlob>;
}

export type MorseWriterFactory = (settings: WalrusSettings) => Promise<MorseWriter>;

/**
 * Walrus's upload relay for each network: one request from the server instead of one to every storage node, which a
 * short-lived function may not finish. The testnet relay takes a flat tip of 105 MIST; the cap only bounds it.
 */
const UPLOAD_RELAY: Record<WalrusNetwork, { host: string; maxTipMist: number }> = {
  testnet: { host: "https://upload-relay.testnet.walrus.space", maxTipMist: 10_000 },
};

/** The writer backed by the Morse SDK, signing with the deployment's key. */
export const morseWriter: MorseWriterFactory = async (settings) => {
  const [morse, { SuiGrpcClient }, { Ed25519Keypair }] = await Promise.all([
    import("@arcadiasystems/morse-sdk"),
    import("@mysten/sui/grpc"),
    import("@mysten/sui/keypairs/ed25519"),
  ]);
  const config = morse.morseConfig({ network: settings.network });
  const client = new SuiGrpcClient({ network: settings.network, baseUrl: config.rpcUrl });
  const keypair = Ed25519Keypair.fromSecretKey(settings.privateKey);
  const adapter = morse.KeypairAdapter.fromSecretKey(settings.privateKey, client);
  const relay = UPLOAD_RELAY[settings.network];
  const walrus = morse.DefaultWalrusWriteAdapter.fromConfig(
    { network: settings.network, suiClient: client, uploadRelay: { host: relay.host, sendTip: { max: relay.maxTipMist } } },
    keypair
  );
  return {
    async addEntry({ collectionName, name, bytes, contentType, epochs }) {
      const result = await morse.addEntryFromBytes(adapter, config, {
        walrus,
        publicationId: settings.publicationId as Parameters<typeof morse.addEntryFromBytes>[2]["publicationId"],
        publisherCapId: settings.publisherCapId as Parameters<typeof morse.addEntryFromBytes>[2]["publisherCapId"],
        collectionName,
        name,
        bytes,
        contentType,
        // Morse's contract takes only deletable blobs; nothing here ever deletes one.
        upload: { epochs, deletable: true },
      });
      return { blobId: result.blobId, blobObjectId: result.blobObjectId, entryId: result.entryId, digest: result.digest };
    },
  };
};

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
