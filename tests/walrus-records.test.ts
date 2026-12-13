import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { suiTxUrl, walrusBlobUrl } from "@/lib/walrus/links";
import {
  INVOICE_RECORD_SCHEMA,
  PAYOUT_RECEIPT_SCHEMA,
  decimalOf,
  invoiceRecordOf,
  payoutReceiptOf,
  recordBytes,
  type InvoiceRecordInput,
  type PayoutReceiptInput,
} from "@/lib/walrus/records";
import { MAX_EPOCHS, walrusSettingsFromEnv, type WalrusSettings } from "@/lib/walrus/settings";
import { storeRecordOnWalrus, walrusErrorText, type MorseWriter } from "@/lib/walrus/store";

/**
 * Bill records on Walrus (docs/superpowers/specs/2026-12-04-walrus-records-design.md WR1-WR3): the settings, the two
 * records' exact bytes, the public links, and the write through an injected Morse writer. No test reaches Sui or Walrus.
 */

const KEY = `suiprivkey1${"q".repeat(58)}`;
const PUBLICATION = `0x${"ab".repeat(32)}`;
const CAP = `0x${"CD".repeat(32)}`;
const BLOB = "M4hsZGQ1oCktdzegB6HnI6Mi28S2nqOPHxK-W7_4BUk";
const TX = `0x${"1f".repeat(32)}`;
const DIGEST = "8xTq1d3P7kSxZbM5eYQhW2RtNv4uJcLmA9gHfKpE6oD";

const logged: string[] = [];
beforeEach(() => {
  logged.length = 0;
  for (const level of ["log", "info", "warn", "error"] as const) {
    vi.spyOn(console, level).mockImplementation((...args: unknown[]) => {
      logged.push(args.map(String).join(" "));
    });
  }
});
afterEach(() => vi.restoreAllMocks());

describe("walrusSettingsFromEnv (WR3)", () => {
  const full = { MORSE_PRIVATE_KEY: KEY, MORSE_PUBLICATION_ID: PUBLICATION, MORSE_PUBLISHER_CAP_ID: CAP };

  it("is off unless the key, the publication and the cap are all set", () => {
    expect(walrusSettingsFromEnv({})).toBeNull();
    expect(walrusSettingsFromEnv({ ...full, MORSE_PUBLISHER_CAP_ID: " " })).toBeNull();
    expect(logged).toEqual([]);
  });

  it("reads testnet with the longest storage by default, ids lowercased", () => {
    expect(walrusSettingsFromEnv(full)).toEqual({
      privateKey: KEY,
      publicationId: PUBLICATION,
      publisherCapId: CAP.toLowerCase(),
      network: "testnet",
      epochs: MAX_EPOCHS,
    });
  });

  it("keeps a storage length from 1 to 53 epochs and falls back for anything else", () => {
    expect(walrusSettingsFromEnv({ ...full, MORSE_EPOCHS: "5" })?.epochs).toBe(5);
    expect(walrusSettingsFromEnv({ ...full, MORSE_EPOCHS: "54" })?.epochs).toBe(MAX_EPOCHS);
    expect(walrusSettingsFromEnv({ ...full, MORSE_EPOCHS: "0" })?.epochs).toBe(MAX_EPOCHS);
    expect(walrusSettingsFromEnv({ ...full, MORSE_EPOCHS: "2.5" })?.epochs).toBe(MAX_EPOCHS);
  });

  it("stores on testnet by default, or on mainnet when MORSE_NETWORK says so", () => {
    expect(walrusSettingsFromEnv(full)?.network).toBe("testnet");
    expect(walrusSettingsFromEnv({ ...full, MORSE_NETWORK: "mainnet" })?.network).toBe("mainnet");
  });

  it("refuses another network, a hex key and ids that are not Sui object ids, without logging a value", () => {
    expect(walrusSettingsFromEnv({ ...full, MORSE_NETWORK: "devnet" })).toBeNull();
    expect(walrusSettingsFromEnv({ ...full, MORSE_PRIVATE_KEY: "0x" + "ab".repeat(32) })).toBeNull();
    expect(walrusSettingsFromEnv({ ...full, MORSE_PUBLICATION_ID: "my-publication" })).toBeNull();
    expect(logged).toHaveLength(3);
    expect(logged.join("\n")).not.toContain(KEY);
    expect(logged.join("\n")).not.toContain("ab".repeat(32));
  });
});

const invoiceInput: InvoiceRecordInput = {
  invoiceId: "7d0c9b1e-2f4a-4c55-9d8e-3b1a2c4d5e6f",
  workspace: "Pinecrest Studio",
  payee: "Lumen Print Co.",
  invoiceNumber: " INV-1042 ",
  amount: "125.50",
  currency: "USDC",
  dueDate: "2026-12-20",
  document: { kind: "pdf", sha256: "a".repeat(64) },
  network: "arc-testnet",
  recordedAt: new Date("2026-12-04T09:30:00Z"),
};

const receiptInput: PayoutReceiptInput = {
  invoiceId: invoiceInput.invoiceId,
  paymentId: "b5f1e2d3-4c5b-4a69-8f70-1a2b3c4d5e6f",
  invoiceRecordBlobId: BLOB,
  amount: 125.5,
  token: "USDC",
  payee: { name: "Lumen Print Co.", address: "0x" + "9a".repeat(20) },
  chain: "ARC-TESTNET",
  txHash: TX,
  explorerUrl: `https://explorer.testnet.arc.io/tx/${TX}`,
  paidAt: new Date("2026-12-05T10:00:00Z"),
  recordedAt: new Date("2026-12-05T10:00:05Z"),
};

describe("the records (WR1)", () => {
  it("writes the invoice record's keys in a fixed order, with the document's hash and never its file", () => {
    const record = invoiceRecordOf(invoiceInput);
    expect(Object.keys(record)).toEqual([
      "schema",
      "invoiceId",
      "workspace",
      "payee",
      "invoiceNumber",
      "amount",
      "currency",
      "dueDate",
      "document",
      "network",
      "recordedAt",
    ]);
    expect(record).toMatchObject({
      schema: INVOICE_RECORD_SCHEMA,
      invoiceNumber: "INV-1042",
      amount: "125.5",
      document: { kind: "pdf", sha256: "a".repeat(64) },
      recordedAt: "2026-12-04T09:30:00.000Z",
    });
  });

  it("keeps no invoice number or document when the bill has none", () => {
    expect(invoiceRecordOf({ ...invoiceInput, invoiceNumber: "  ", document: null, dueDate: null })).toMatchObject({
      invoiceNumber: null,
      document: null,
      dueDate: null,
    });
  });

  it("refuses a malformed hash, day or amount rather than storing it", () => {
    expect(() => invoiceRecordOf({ ...invoiceInput, document: { kind: "pdf", sha256: "xyz" } })).toThrow(/sha256/);
    expect(() => invoiceRecordOf({ ...invoiceInput, dueDate: "20 Dec" })).toThrow(/day/);
    expect(() => invoiceRecordOf({ ...invoiceInput, amount: "-3" })).toThrow(/decimal/);
    expect(() => invoiceRecordOf({ ...invoiceInput, payee: "" })).toThrow(/payee/);
  });

  it("links the receipt to the invoice record's blob and to the Arc transaction", () => {
    const receipt = payoutReceiptOf(receiptInput);
    expect(receipt).toEqual({
      schema: PAYOUT_RECEIPT_SCHEMA,
      invoiceId: invoiceInput.invoiceId,
      paymentId: receiptInput.paymentId,
      invoiceRecord: { blobId: BLOB },
      amount: "125.5",
      token: "USDC",
      payee: receiptInput.payee,
      chain: "ARC-TESTNET",
      txHash: TX,
      explorerUrl: receiptInput.explorerUrl,
      paidAt: "2026-12-05T10:00:00.000Z",
      recordedAt: "2026-12-05T10:00:05.000Z",
    });
  });

  it("refuses a receipt without a blob id, a transaction hash, a payee address or a link to that transaction", () => {
    expect(() => payoutReceiptOf({ ...receiptInput, invoiceRecordBlobId: "short" })).toThrow(/blob id/);
    expect(() => payoutReceiptOf({ ...receiptInput, txHash: "0x12" })).toThrow(/transaction hash/);
    expect(() => payoutReceiptOf({ ...receiptInput, payee: { name: "Lumen", address: "lumen.eth" } })).toThrow(/address/);
    expect(() => payoutReceiptOf({ ...receiptInput, explorerUrl: "https://example.com/tx/0x1" })).toThrow(/explorerUrl/);
  });

  it("is the same bytes for the same facts: two-space JSON and a final newline", () => {
    const bytes = recordBytes(invoiceRecordOf(invoiceInput));
    expect(recordBytes(invoiceRecordOf({ ...invoiceInput }))).toEqual(bytes);
    const text = new TextDecoder().decode(bytes);
    expect(text.startsWith(`{\n  "schema": "${INVOICE_RECORD_SCHEMA}",`)).toBe(true);
    expect(text.endsWith("}\n")).toBe(true);
  });

  it("writes amounts as plain decimals", () => {
    expect(decimalOf("100.00")).toBe("100");
    expect(decimalOf("0.10")).toBe("0.1");
    expect(decimalOf(42)).toBe("42");
    expect(() => decimalOf(1e-7)).toThrow();
    expect(() => decimalOf(Number.NaN)).toThrow();
  });
});

describe("the links (WR7)", () => {
  it("links a blob on the public testnet aggregator and a digest on the Sui explorer", () => {
    expect(walrusBlobUrl("testnet", BLOB)).toBe(`https://aggregator.walrus-testnet.walrus.space/v1/blobs/${BLOB}`);
    expect(suiTxUrl("testnet", DIGEST)).toBe(`https://suiscan.xyz/testnet/tx/${DIGEST}`);
  });

  it("links a mainnet record on the mainnet aggregator and explorer", () => {
    expect(walrusBlobUrl("mainnet", BLOB)).toBe(`https://aggregator.walrus-mainnet.walrus.space/v1/blobs/${BLOB}`);
    expect(suiTxUrl("mainnet", DIGEST)).toBe(`https://suiscan.xyz/mainnet/tx/${DIGEST}`);
  });

  it("makes no link of anything else", () => {
    expect(walrusBlobUrl("testnet", "../../etc")).toBeNull();
    expect(suiTxUrl("testnet", "0OIl" + "a".repeat(40))).toBeNull();
  });
});

describe("storeRecordOnWalrus (WR2)", () => {
  const settings: WalrusSettings = { privateKey: KEY, publicationId: PUBLICATION, publisherCapId: CAP, network: "testnet", epochs: 7 };

  it("adds the record's bytes as a JSON entry in its collection, kept for the configured epochs", async () => {
    const addEntry = vi.fn<MorseWriter["addEntry"]>(async () => ({ blobId: BLOB, blobObjectId: PUBLICATION, entryId: 3, digest: DIGEST }));
    const factory = vi.fn(async () => ({ addEntry }));
    const record = invoiceRecordOf(invoiceInput);

    const stored = await storeRecordOnWalrus(settings, { collection: "invoices", name: invoiceInput.invoiceId, record }, factory);

    expect(stored).toEqual({ blobId: BLOB, blobObjectId: PUBLICATION, entryId: 3, digest: DIGEST });
    expect(factory).toHaveBeenCalledWith(settings);
    expect(addEntry).toHaveBeenCalledWith({
      collectionName: "invoices",
      name: invoiceInput.invoiceId,
      bytes: recordBytes(record),
      contentType: "application/json",
      epochs: 7,
    });
  });

  it("throws when Walrus answers without a blob id", async () => {
    const factory = async () => ({ addEntry: async () => ({ blobId: "", blobObjectId: PUBLICATION, entryId: 0, digest: DIGEST }) });
    await expect(
      storeRecordOnWalrus(settings, { collection: "receipts", name: "p", record: payoutReceiptOf(receiptInput) }, factory)
    ).rejects.toThrow(/blob id/);
  });

  it("keeps a failure's kind and message, never the key", () => {
    const error = new TypeError(`Insufficient WAL balance for ${KEY}`);
    expect(walrusErrorText(error, settings)).toBe("TypeError: Insufficient WAL balance for [key]");
    expect(walrusErrorText("x".repeat(900), settings)).toHaveLength(500);
  });
});
