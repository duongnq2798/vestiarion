import { WALRUS_BLOB_ID } from "./records";
import type { WalrusRecordsView, WalrusStored } from "./read";
import type { WalrusNetwork } from "./settings";

/**
 * Where anyone can read a record without Vestiarion (docs/superpowers/specs/2026-12-04-walrus-records-design.md WR7):
 * the blob on Mysten's public Walrus aggregator, and the Sui transaction that added it to the Morse publication.
 */

const AGGREGATOR: Record<WalrusNetwork, string> = {
  testnet: "https://aggregator.walrus-testnet.walrus.space",
  mainnet: "https://aggregator.walrus-mainnet.walrus.space",
};
const SUI_EXPLORER: Record<WalrusNetwork, string> = {
  testnet: "https://suiscan.xyz/testnet/tx/",
  mainnet: "https://suiscan.xyz/mainnet/tx/",
};
/** A Sui transaction digest: 32 bytes in base58, 43 or 44 characters. */
const SUI_DIGEST = /^[1-9A-HJ-NP-Za-km-z]{43,44}$/;

/** The blob's bytes on the aggregator; null for anything but a Walrus blob id, so no stored text becomes a link. */
export function walrusBlobUrl(network: WalrusNetwork, blobId: string): string | null {
  return WALRUS_BLOB_ID.test(blobId) ? `${AGGREGATOR[network]}/v1/blobs/${blobId}` : null;
}

/** The Sui transaction that certified the blob and added the entry; null for anything but a digest. */
export function suiTxUrl(network: WalrusNetwork, digest: string): string | null {
  return SUI_DIGEST.test(digest) ? `${SUI_EXPLORER[network]}${digest}` : null;
}

/** The network a stored record's links go to: its own, else the bill's. */
export function networkOfStored(view: WalrusRecordsView, stored: WalrusStored): WalrusNetwork {
  return stored.network ?? view.network;
}
