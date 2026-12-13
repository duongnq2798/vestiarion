import type { WalrusNetwork, WalrusSettings } from "./settings";

/**
 * The Morse writer (docs/superpowers/specs/2026-12-04-walrus-records-design.md WR2), apart from `store.ts` so the setup
 * script can run it outside Next.js. The SDK is loaded only when a writer is made, so a deployment without Walrus never
 * loads it.
 */

/** The publication's collections: one per record kind, and `checks` for the setup script's test writes. */
export type WalrusCollection = "invoices" | "receipts" | "checks";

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
 * short-lived function may not finish. The testnet relay takes a flat tip of 105 MIST. The mainnet relay takes 40 MIST
 * per KiB of encoded size, and Walrus encodes even a small record to about 63 MiB on its 1,000 shards: about 2.6 million
 * MIST (0.0026 SUI) a record. The cap only bounds the tip, so a relay that raises it is refused rather than paid.
 */
const UPLOAD_RELAY: Record<WalrusNetwork, { host: string; maxTipMist: number }> = {
  testnet: { host: "https://upload-relay.testnet.walrus.space", maxTipMist: 10_000 },
  mainnet: { host: "https://upload-relay.mainnet.walrus.space", maxTipMist: 5_000_000 },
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
