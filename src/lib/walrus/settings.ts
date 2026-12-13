/**
 * The deployment's Morse publication on Walrus (docs/superpowers/specs/2026-12-04-walrus-records-design.md WR3). Off
 * unless the key, the publication and its PublisherCap are all set: then no record is written and no Walrus line shows.
 * MORSE_NETWORK picks Walrus testnet (the default) or mainnet; on mainnet the key pays real SUI gas and WAL storage.
 */

export type WalrusNetwork = "testnet" | "mainnet";

export const WALRUS_NETWORKS: readonly WalrusNetwork[] = ["testnet", "mainnet"];

export function isWalrusNetwork(value: unknown): value is WalrusNetwork {
  return typeof value === "string" && (WALRUS_NETWORKS as readonly string[]).includes(value);
}

export interface WalrusSettings {
  /** The Sui key (Bech32 `suiprivkey1...`) holding the PublisherCap; it pays SUI gas and WAL storage. Never logged. */
  privateKey: string;
  publicationId: string;
  publisherCapId: string;
  network: WalrusNetwork;
  /** Walrus epochs each blob is kept for, 1 to 53 (WR3); an epoch is about a day on testnet and two weeks on mainnet. */
  epochs: number;
}

/** Walrus keeps a blob for at most 53 epochs from when it is stored. */
export const MAX_EPOCHS = 53;
const SUI_PRIVATE_KEY = /^suiprivkey1[0-9a-z]{20,120}$/;
const SUI_OBJECT_ID = /^0x[0-9a-fA-F]{64}$/;

export function walrusSettingsFromEnv(env: Record<string, string | undefined> = process.env): WalrusSettings | null {
  const privateKey = env.MORSE_PRIVATE_KEY?.trim();
  const publicationId = env.MORSE_PUBLICATION_ID?.trim();
  const publisherCapId = env.MORSE_PUBLISHER_CAP_ID?.trim();
  if (!privateKey || !publicationId || !publisherCapId) return null;
  // Never the values themselves: only which one was not used.
  if (!SUI_PRIVATE_KEY.test(privateKey)) {
    console.warn("Walrus records are off: MORSE_PRIVATE_KEY is not a Bech32 suiprivkey key");
    return null;
  }
  if (!SUI_OBJECT_ID.test(publicationId) || !SUI_OBJECT_ID.test(publisherCapId)) {
    console.warn("Walrus records are off: MORSE_PUBLICATION_ID and MORSE_PUBLISHER_CAP_ID must be 0x Sui object ids");
    return null;
  }
  const network = env.MORSE_NETWORK?.trim() || "testnet";
  if (!isWalrusNetwork(network)) {
    console.warn("Walrus records are off: MORSE_NETWORK must be testnet or mainnet");
    return null;
  }
  const epochsText = env.MORSE_EPOCHS?.trim();
  const epochs = epochsText ? Number(epochsText) : MAX_EPOCHS;
  return {
    privateKey,
    publicationId: publicationId.toLowerCase(),
    publisherCapId: publisherCapId.toLowerCase(),
    network,
    epochs: Number.isInteger(epochs) && epochs >= 1 && epochs <= MAX_EPOCHS ? epochs : MAX_EPOCHS,
  };
}
