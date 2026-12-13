import { db, platformDb } from "../dal";
import { WALRUS_BLOB_ID } from "./records";
import { isWalrusNetwork, type WalrusNetwork } from "./settings";

/**
 * A bill's stored records on Walrus, as its pages show them (docs/superpowers/specs/2026-12-04-walrus-records-design.md
 * WR7): its invoice record and its newest payout receipt, each with its blob and the Sui transaction that stored it.
 * Every read here is best effort: before migration 0151, or when the read fails, a page shows no Walrus line.
 *
 * Each record names the Walrus network it was stored on (migration 0152), because a bill added before the deployment
 * moved to mainnet keeps its invoice record on testnet while its receipt is stored on mainnet.
 */

export interface WalrusStored {
  blobId: string;
  suiDigest: string;
  storedAt: string;
  /** The network this record is on; when absent, the view's own network. */
  network?: WalrusNetwork;
}

export interface WalrusRecordsView {
  /** The bill's first stored record's network, for a record that does not name its own. */
  network: WalrusNetwork;
  invoice: WalrusStored | null;
  receipt: (WalrusStored & { txHash: string }) | null;
}

function storedOf(value: unknown, network: WalrusNetwork): WalrusStored | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (typeof row.blobId !== "string" || !WALRUS_BLOB_ID.test(row.blobId) || typeof row.suiDigest !== "string") return null;
  return {
    blobId: row.blobId,
    suiDigest: row.suiDigest,
    storedAt: typeof row.storedAt === "string" ? row.storedAt : "",
    network: isWalrusNetwork(row.network) ? row.network : network,
  };
}

/** The view of what a database function answers for one bill; null when nothing in it is stored. */
export function walrusRecordsViewOf(value: unknown): WalrusRecordsView | null {
  if (!value || typeof value !== "object") return null;
  const found = value as Record<string, unknown>;
  const network: WalrusNetwork = isWalrusNetwork(found.network) ? found.network : "testnet";
  const invoice = storedOf(found.invoice, network);
  const receiptStored = storedOf(found.receipt, network);
  const txHash = (found.receipt as Record<string, unknown> | null)?.txHash;
  const receipt = receiptStored && typeof txHash === "string" ? { ...receiptStored, txHash } : null;
  if (!invoice && !receipt) return null;
  return { network, invoice, receipt };
}

interface Row {
  invoice_id: string;
  kind: "invoice" | "receipt";
  blob_id: string;
  sui_digest: string;
  stored_at: string;
  tx_hash: string | null;
  network: string;
}

/** The workspace's stored records for these bills, by bill; empty when none, before 0151, or when the read fails. */
export async function walrusRecordsOf(invoiceIds: string[]): Promise<Map<string, WalrusRecordsView>> {
  const views = new Map<string, WalrusRecordsView>();
  if (invoiceIds.length === 0) return views;
  try {
    const result = await db()
      .from("walrus_records")
      .select("invoice_id, kind, blob_id, sui_digest, stored_at, tx_hash, network")
      .eq("status", "stored")
      .in("invoice_id", invoiceIds)
      .order("stored_at", { ascending: true });
    if (result.error) return views;
    for (const row of (result.data ?? []) as Row[]) {
      const network: WalrusNetwork = isWalrusNetwork(row.network) ? row.network : "testnet";
      const view = views.get(row.invoice_id) ?? { network, invoice: null, receipt: null };
      const stored = { blobId: row.blob_id, suiDigest: row.sui_digest, storedAt: row.stored_at, network };
      // Oldest first, so the newest receipt is the one kept.
      if (row.kind === "invoice") view.invoice = stored;
      else if (row.tx_hash) view.receipt = { ...stored, txHash: row.tx_hash };
      views.set(row.invoice_id, view);
    }
  } catch (error) {
    console.error("walrus records not read", error instanceof Error ? error.message : error);
  }
  return views;
}

/** A shared receipt's bill's stored records, by the receipt link's hash; null when none or before 0151. */
export async function walrusRecordsByReceiptToken(tokenHash: string): Promise<WalrusRecordsView | null> {
  try {
    const answer = await platformDb().rpc("walrus_records_by_receipt_token", { p_token_hash: tokenHash });
    return answer.error ? null : walrusRecordsViewOf(answer.data);
  } catch {
    return null;
  }
}

/** A payee link's paid bills with stored records, by the bill's transaction (txRef); empty when none or before 0151. */
export async function walrusRecordsByPayeeLink(tokenHash: string): Promise<Map<string, WalrusRecordsView>> {
  const views = new Map<string, WalrusRecordsView>();
  try {
    const answer = await platformDb().rpc("walrus_records_by_payee_link", { p_token_hash: tokenHash });
    if (answer.error || !Array.isArray(answer.data)) return views;
    for (const item of answer.data as Array<{ txRef?: unknown; records?: unknown }>) {
      const view = walrusRecordsViewOf(item.records);
      if (typeof item.txRef === "string" && view) views.set(item.txRef.toLowerCase(), view);
    }
  } catch {
    // Best effort: the page shows no Walrus line.
  }
  return views;
}
