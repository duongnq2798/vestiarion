/**
 * The two records a bill leaves on Walrus (docs/superpowers/specs/2026-12-04-walrus-records-design.md WR1): the invoice
 * record when the bill is added, the payout receipt once it is paid. Neither holds the invoice's file, which Vestiarion
 * never keeps: only its kind and SHA-256, so anyone holding the PDF can hash it and compare.
 *
 * Keys are written in a fixed order and amounts as decimal strings, so the same facts are always the same bytes and a
 * record can be rebuilt from the bill and compared with what Walrus holds.
 */

export const INVOICE_RECORD_SCHEMA = "vestiarion.invoice-record/v1";
export const PAYOUT_RECEIPT_SCHEMA = "vestiarion.payout-receipt/v1";

/** A Walrus blob id: 43 characters of URL-safe base64. */
export const WALRUS_BLOB_ID = /^[A-Za-z0-9_-]{43}$/;
const SHA256 = /^[0-9a-f]{64}$/;
const TX_HASH = /^0x[0-9a-fA-F]{64}$/;
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DECIMAL = /^\d{1,15}(\.\d{1,18})?$/;

export interface InvoiceRecordInput {
  invoiceId: string;
  workspace: string;
  payee: string;
  invoiceNumber: string | null;
  amount: string | number;
  currency: string;
  dueDate: string | null;
  document: { kind: string; sha256: string } | null;
  network: string;
  recordedAt: Date;
}

export interface InvoiceRecord {
  schema: typeof INVOICE_RECORD_SCHEMA;
  invoiceId: string;
  workspace: string;
  payee: string;
  invoiceNumber: string | null;
  amount: string;
  currency: string;
  dueDate: string | null;
  document: { kind: string; sha256: string } | null;
  network: string;
  recordedAt: string;
}

export interface PayoutReceiptInput {
  invoiceId: string;
  paymentId: string;
  invoiceRecordBlobId: string;
  amount: string | number;
  token: string;
  payee: { name: string; address: string };
  chain: string;
  txHash: string;
  explorerUrl: string;
  paidAt: Date;
  recordedAt: Date;
}

export interface PayoutReceipt {
  schema: typeof PAYOUT_RECEIPT_SCHEMA;
  invoiceId: string;
  paymentId: string;
  invoiceRecord: { blobId: string };
  amount: string;
  token: string;
  payee: { name: string; address: string };
  chain: string;
  txHash: string;
  explorerUrl: string;
  paidAt: string;
  recordedAt: string;
}

/** An amount as a plain decimal string, with no trailing zeros after the point; throws for anything else. */
export function decimalOf(value: string | number): string {
  const text = typeof value === "number" ? (Number.isFinite(value) ? String(value) : "") : value.trim();
  if (!DECIMAL.test(text)) throw new Error("amount is not a plain decimal");
  return text.includes(".") ? text.replace(/0+$/, "").replace(/\.$/, "") : text;
}

function textOf(value: string, field: string, max = 200): string {
  const text = value.trim();
  if (text.length === 0 || text.length > max) throw new Error(`${field} is empty or too long`);
  return text;
}

function isoOf(value: Date, field: string): string {
  if (Number.isNaN(value.getTime())) throw new Error(`${field} is not a time`);
  return value.toISOString();
}

export function invoiceRecordOf(input: InvoiceRecordInput): InvoiceRecord {
  if (input.dueDate !== null && !DAY.test(input.dueDate)) throw new Error("dueDate is not a day");
  if (input.document && !SHA256.test(input.document.sha256)) throw new Error("document sha256 is not 64 hex digits");
  return {
    schema: INVOICE_RECORD_SCHEMA,
    invoiceId: textOf(input.invoiceId, "invoiceId", 64),
    workspace: textOf(input.workspace, "workspace"),
    payee: textOf(input.payee, "payee"),
    invoiceNumber: input.invoiceNumber?.trim() ? textOf(input.invoiceNumber, "invoiceNumber", 100) : null,
    amount: decimalOf(input.amount),
    currency: textOf(input.currency, "currency", 10),
    dueDate: input.dueDate,
    document: input.document ? { kind: textOf(input.document.kind, "document kind", 20), sha256: input.document.sha256 } : null,
    network: textOf(input.network, "network", 40),
    recordedAt: isoOf(input.recordedAt, "recordedAt"),
  };
}

export function payoutReceiptOf(input: PayoutReceiptInput): PayoutReceipt {
  if (!WALRUS_BLOB_ID.test(input.invoiceRecordBlobId)) throw new Error("invoiceRecordBlobId is not a Walrus blob id");
  if (!TX_HASH.test(input.txHash)) throw new Error("txHash is not a 0x transaction hash");
  if (!ADDRESS.test(input.payee.address)) throw new Error("payee address is not a 0x address");
  if (!input.explorerUrl.startsWith("https://") || !input.explorerUrl.endsWith(input.txHash)) {
    throw new Error("explorerUrl does not link the transaction");
  }
  return {
    schema: PAYOUT_RECEIPT_SCHEMA,
    invoiceId: textOf(input.invoiceId, "invoiceId", 64),
    paymentId: textOf(input.paymentId, "paymentId", 64),
    invoiceRecord: { blobId: input.invoiceRecordBlobId },
    amount: decimalOf(input.amount),
    token: textOf(input.token, "token", 10),
    payee: { name: textOf(input.payee.name, "payee name"), address: input.payee.address },
    chain: textOf(input.chain, "chain", 40),
    txHash: input.txHash,
    explorerUrl: input.explorerUrl,
    paidAt: isoOf(input.paidAt, "paidAt"),
    recordedAt: isoOf(input.recordedAt, "recordedAt"),
  };
}

/** A record as the bytes stored on Walrus: two-space JSON and a final newline, readable on the aggregator as it is. */
export function recordBytes(record: InvoiceRecord | PayoutReceipt): Uint8Array {
  return new TextEncoder().encode(`${JSON.stringify(record, null, 2)}\n`);
}
