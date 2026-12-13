import { currentOrgId } from "../context";
import { db, platformDb, unwrap } from "../dal";
import { appendLedgerEntryBestEffort } from "../ledger-best-effort";
import { networkOf } from "../network";
import { homeChain } from "../payee-chains";
import { invoiceRecordOf, payoutReceiptOf, type InvoiceRecord, type PayoutReceipt } from "./records";
import { readWalrusRecordsSetting } from "./setting";
import { walrusSettingsFromEnv, type WalrusSettings } from "./settings";
import { storeRecordOnWalrus, walrusErrorText, type MorseWriterFactory, type StoredBlob, type WalrusCollection } from "./store";

/**
 * Writes the Walrus records the workspace in scope owes (docs/superpowers/specs/2026-12-04-walrus-records-design.md
 * WR5, WR6): an invoice record for each payable bill added since records were turned on, then a receipt for each of
 * those bills' payments confirmed on Arc since then, which waits for its bill's invoice record. Run by the agent's
 * cycle and right after a person adds or pays a bill.
 *
 * Each record is claimed before it is written, by its row's unique key, so two runs at once never write it twice. A
 * write takes seconds, so a run writes a few records at most, newest first, and the rest wait for the next run. Never
 * throws for one record: a failed write is kept on its row and tried again by a later run, three attempts in all.
 */

export const WRITES_PER_RUN = 3;
/** A claim older than this was left by a run that stopped: it may be taken again. */
export const STALE_CLAIM_MS = 10 * 60_000;
export const MAX_ATTEMPTS = 3;
const CANDIDATES = 25;
const TX_HASH = /^0x[0-9a-fA-F]{64}$/;

export interface WalrusRecordLine {
  kind: "invoice" | "receipt";
  invoiceId: string;
  outcome: "stored" | "failed";
  blobId?: string;
  error?: string;
}

interface RecordRow {
  id: string;
  invoice_id: string;
  payment_intent_id: string | null;
  kind: "invoice" | "receipt";
  status: "pending" | "stored" | "failed";
  attempts: number;
  claimed_at: string;
  blob_id: string | null;
}

interface BillRow {
  id: string;
  counterparty_id: string;
  amount: string | number;
  currency: string | null;
  due_date: string | null;
  created_at: string;
}

interface IntentRow {
  id: string;
  source_id: string;
  amount: string | number;
  token: string | null;
  tx_hash: string | null;
  chain: string | null;
  network: string | null;
  destination: string;
  payout_route: string | null;
  confirmed_at: string | null;
}

/** A row that a run may take now: never one stored, nor one another run holds, nor one out of attempts. */
export function claimable(row: Pick<RecordRow, "status" | "attempts" | "claimed_at">, now: number): boolean {
  if (row.status === "stored" || row.attempts >= MAX_ATTEMPTS) return false;
  if (row.status === "failed") return true;
  return now - Date.parse(row.claimed_at) > STALE_CLAIM_MS;
}

type Claim = { kind: "invoice"; invoiceId: string } | { kind: "receipt"; invoiceId: string; paymentId: string; txHash: string };

/** Takes a record for this run: a new row, or a failed or stale one by compare-and-set on its attempts. Null when another run has it. */
async function claim(target: Claim, existing: RecordRow | undefined, now: number): Promise<string | null> {
  const at = new Date(now).toISOString();
  if (!existing) {
    const inserted = await db()
      .from("walrus_records")
      .insert({
        invoice_id: target.invoiceId,
        kind: target.kind,
        ...(target.kind === "receipt" ? { payment_intent_id: target.paymentId, tx_hash: target.txHash } : {}),
        status: "pending",
        attempts: 1,
        claimed_at: at,
      })
      .select("id");
    if (inserted.error) {
      // Another run claimed it first.
      if (inserted.error.code === "23505") return null;
      throw new Error(inserted.error.message);
    }
    return ((inserted.data ?? []) as Array<{ id: string }>)[0]?.id ?? null;
  }
  if (!claimable(existing, now)) return null;
  const taken = unwrap(
    await db()
      .from("walrus_records")
      .update({ status: "pending", attempts: existing.attempts + 1, claimed_at: at })
      .eq("id", existing.id)
      .eq("attempts", existing.attempts)
      .eq("status", existing.status)
      .select("id")
  ) as Array<{ id: string }>;
  return taken[0]?.id ?? null;
}

/** Keeps why a claimed record was not written, for the next run to try again; never over a stored one. */
async function markFailed(rowId: string, text: string): Promise<void> {
  console.error("walrus record not stored", text);
  await db()
    .from("walrus_records")
    .update({ status: "failed", last_error: text.slice(0, 500) || "failed" })
    .eq("id", rowId)
    .neq("status", "stored")
    .then(
      () => undefined,
      () => undefined
    );
}

async function write(
  rowId: string,
  settings: WalrusSettings,
  input: { collection: WalrusCollection; name: string; record: InvoiceRecord | PayoutReceipt },
  factory: MorseWriterFactory | undefined
): Promise<{ ok: true; stored: StoredBlob } | { ok: false; error: string }> {
  try {
    const stored = await storeRecordOnWalrus(settings, input, factory);
    // An update that selects nothing answers with no rows, so only its error says whether it failed.
    const saved = await db()
      .from("walrus_records")
      .update({
        status: "stored",
        // The network it was stored on, so its links stay right after the deployment moves to another one.
        network: settings.network,
        blob_id: stored.blobId,
        blob_object_id: stored.blobObjectId.toLowerCase(),
        entry_id: stored.entryId,
        sui_digest: stored.digest,
        stored_at: new Date().toISOString(),
        last_error: null,
      })
      .eq("id", rowId);
    if (saved.error) throw new Error(saved.error.message);
    return { ok: true, stored };
  } catch (error) {
    const text = walrusErrorText(error, settings);
    await markFailed(rowId, text);
    return { ok: false, error: text };
  }
}

export async function storeWalrusRecords(
  options: { now?: number; limit?: number; settings?: WalrusSettings | null; writer?: MorseWriterFactory } = {}
): Promise<WalrusRecordLine[]> {
  const settings = options.settings === undefined ? walrusSettingsFromEnv() : options.settings;
  if (!settings) return [];
  const orgId = currentOrgId();
  const org = unwrap(await platformDb().from("orgs").select("name, mode, network").eq("id", orgId).single()) as {
    name: string;
    mode: string;
    network: string | null;
  };
  // A sandbox simulates its payments: nothing of it is stored anywhere public.
  if (org.mode !== "live") return [];
  const setting = await readWalrusRecordsSetting(db());
  if (!setting.on || !setting.since) return [];
  const now = options.now ?? Date.now();
  const limit = options.limit ?? WRITES_PER_RUN;
  const network = networkOf(org.network);

  const [bills, intents] = await Promise.all([
    db()
      .from("invoices")
      .select("id, counterparty_id, amount, currency, due_date, created_at")
      .eq("direction", "payable")
      .gte("created_at", setting.since)
      .order("created_at", { ascending: false })
      .limit(CANDIDATES),
    db()
      .from("payment_intents")
      .select("id, source_id, amount, token, tx_hash, chain, network, destination, payout_route, confirmed_at")
      .eq("source_type", "invoice")
      .eq("status", "confirmed")
      .eq("provider_mode", "live")
      .gte("confirmed_at", setting.since)
      .order("confirmed_at", { ascending: false })
      .limit(CANDIDATES),
  ]);
  const billRows = unwrap(bills) as BillRow[];
  // Paid on the workspace's own chain, with its transaction: a payout to another chain gets no receipt yet.
  const own = homeChain(network).id;
  const paid = (unwrap(intents) as IntentRow[]).filter(
    (intent) => (intent.chain ?? own) === own && !intent.payout_route && TX_HASH.test(intent.tx_hash ?? "") && intent.confirmed_at
  );
  const billIds = [...new Set([...billRows.map((row) => row.id), ...paid.map((intent) => intent.source_id)])];
  if (billIds.length === 0) return [];

  const older = paid.map((intent) => intent.source_id).filter((id) => !billRows.some((row) => row.id === id));
  const [recordRows, moreBills] = await Promise.all([
    db()
      .from("walrus_records")
      .select("id, invoice_id, payment_intent_id, kind, status, attempts, claimed_at, blob_id")
      .in("invoice_id", billIds),
    // A payment's bill added before the candidates' window is read too, if it was added since records were turned on.
    older.length > 0
      ? db()
          .from("invoices")
          .select("id, counterparty_id, amount, currency, due_date, created_at")
          .eq("direction", "payable")
          .gte("created_at", setting.since)
          .in("id", older)
      : Promise.resolve({ data: [], error: null }),
  ]);
  const records = unwrap(recordRows) as RecordRow[];
  const billsById = new Map([...billRows, ...(unwrap(moreBills) as BillRow[])].map((row) => [row.id, row]));
  const invoiceRecordOfBill = (id: string) => records.find((row) => row.kind === "invoice" && row.invoice_id === id);
  const receiptOfPayment = (id: string) => records.find((row) => row.kind === "receipt" && row.payment_intent_id === id);

  // Receipts first, for the payments whose bill has its invoice record; then the bills still without one, newest first.
  const receipts = paid.filter((intent) => billsById.has(intent.source_id) && claimableOrNew(receiptOfPayment(intent.id), now));
  const invoices = [...billsById.values()]
    .filter((row) => claimableOrNew(invoiceRecordOfBill(row.id), now))
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  if (receipts.length === 0 && invoices.length === 0) return [];

  const counterpartyIds = [...new Set([...billsById.values()].map((row) => row.counterparty_id))];
  const [counterparties, entries] = await Promise.all([
    db().from("counterparties").select("id, name").in("id", counterpartyIds),
    db()
      .from("ledger_entries")
      .select("detail")
      .eq("action", "create_invoice")
      .in("detail->>invoiceId", [...billsById.keys()])
      .limit(CANDIDATES * 2),
  ]);
  const names = new Map((unwrap(counterparties) as Array<{ id: string; name: string }>).map((row) => [row.id, row.name]));
  const added = new Map(
    (unwrap(entries) as Array<{ detail: { invoiceId?: string; invoiceNumber?: string; document?: { kind?: string; sha256?: string } } }>).map((row) => [
      row.detail.invoiceId ?? "",
      row.detail,
    ])
  );

  const lines: WalrusRecordLine[] = [];
  const storedInvoiceBlob = new Map<string, string>();
  for (const row of records) if (row.kind === "invoice" && row.status === "stored" && row.blob_id) storedInvoiceBlob.set(row.invoice_id, row.blob_id);

  const recorded = (kind: "invoice" | "receipt", invoiceId: string, stored: StoredBlob, paymentId?: string) =>
    appendLedgerEntryBestEffort(orgId, {
      actor: "agent",
      domain: "ap",
      action: "walrus_record_stored",
      summary: `Stored the bill's ${kind === "invoice" ? "invoice record" : "payout receipt"} on Walrus`,
      detail: { invoiceId, kind, blobId: stored.blobId, suiDigest: stored.digest, entryId: stored.entryId, ...(paymentId ? { paymentId } : {}) },
    });

  const writeInvoiceRecord = async (bill: BillRow): Promise<void> => {
    const rowId = await claim({ kind: "invoice", invoiceId: bill.id }, invoiceRecordOfBill(bill.id), now);
    if (!rowId) return;
    const detail = added.get(bill.id);
    const document = detail?.document?.kind && detail.document.sha256 ? { kind: detail.document.kind, sha256: detail.document.sha256 } : null;
    let record: InvoiceRecord;
    try {
      record = invoiceRecordOf({
        invoiceId: bill.id,
        workspace: org.name,
        payee: names.get(bill.counterparty_id) ?? "Unknown payee",
        invoiceNumber: detail?.invoiceNumber ?? null,
        amount: bill.amount,
        currency: bill.currency ?? "USDC",
        dueDate: bill.due_date ? bill.due_date.slice(0, 10) : null,
        document,
        network,
        recordedAt: new Date(now),
      });
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      await markFailed(rowId, text);
      lines.push({ kind: "invoice", invoiceId: bill.id, outcome: "failed", error: text });
      return;
    }
    const result = await write(rowId, settings, { collection: "invoices", name: bill.id, record }, options.writer);
    if (result.ok) {
      storedInvoiceBlob.set(bill.id, result.stored.blobId);
      await recorded("invoice", bill.id, result.stored);
      lines.push({ kind: "invoice", invoiceId: bill.id, outcome: "stored", blobId: result.stored.blobId });
    } else {
      lines.push({ kind: "invoice", invoiceId: bill.id, outcome: "failed", error: result.error });
    }
  };

  let writes = 0;
  for (const intent of receipts) {
    if (writes >= limit) break;
    const bill = billsById.get(intent.source_id) as BillRow;
    // The receipt names its bill's invoice record, so that comes first.
    if (!storedInvoiceBlob.has(bill.id)) {
      if (!claimableOrNew(invoiceRecordOfBill(bill.id), now)) continue;
      writes += 1;
      await writeInvoiceRecord(bill);
      if (!storedInvoiceBlob.has(bill.id) || writes >= limit) continue;
    }
    const rowId = await claim({ kind: "receipt", invoiceId: bill.id, paymentId: intent.id, txHash: intent.tx_hash as string }, receiptOfPayment(intent.id), now);
    if (!rowId) continue;
    writes += 1;
    const chain = homeChain(network);
    let receipt: PayoutReceipt;
    try {
      receipt = payoutReceiptOf({
        invoiceId: bill.id,
        paymentId: intent.id,
        invoiceRecordBlobId: storedInvoiceBlob.get(bill.id) as string,
        amount: intent.amount,
        token: intent.token ?? "USDC",
        payee: { name: names.get(bill.counterparty_id) ?? "Unknown payee", address: intent.destination },
        chain: chain.id,
        txHash: intent.tx_hash as string,
        explorerUrl: `${chain.explorerTx}${intent.tx_hash}`,
        paidAt: new Date(intent.confirmed_at as string),
        recordedAt: new Date(now),
      });
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      await markFailed(rowId, text);
      lines.push({ kind: "receipt", invoiceId: bill.id, outcome: "failed", error: text });
      continue;
    }
    const result = await write(rowId, settings, { collection: "receipts", name: intent.id, record: receipt }, options.writer);
    if (result.ok) {
      await recorded("receipt", bill.id, result.stored, intent.id);
      lines.push({ kind: "receipt", invoiceId: bill.id, outcome: "stored", blobId: result.stored.blobId });
    } else {
      lines.push({ kind: "receipt", invoiceId: bill.id, outcome: "failed", error: result.error });
    }
  }
  for (const bill of invoices) {
    if (writes >= limit) break;
    if (storedInvoiceBlob.has(bill.id) || lines.some((line) => line.kind === "invoice" && line.invoiceId === bill.id)) continue;
    writes += 1;
    await writeInvoiceRecord(bill);
  }
  return lines;
}

function claimableOrNew(row: RecordRow | undefined, now: number): boolean {
  return !row || claimable(row, now);
}

/** What a run did, as a cycle logs it: one line per record stored or failed. */
export function walrusRecordLines(lines: WalrusRecordLine[]): Array<{ domain: string; message: string }> {
  return lines.map((line) => ({
    domain: "ap",
    message:
      line.outcome === "stored"
        ? `Stored the ${line.kind === "invoice" ? "invoice record" : "payout receipt"} of bill ${line.invoiceId} on Walrus (blob ${line.blobId})`
        : `Could not store the ${line.kind === "invoice" ? "invoice record" : "payout receipt"} of bill ${line.invoiceId} on Walrus: ${line.error}`,
  }));
}
