import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { configFromEnv } from "@/lib/config";
import { runWith } from "@/lib/context";
import { withOrg } from "@/lib/dal/scope";
import { encryptSecret, parseMasterKeys } from "@/lib/secrets";
import type { MorseWriter } from "@/lib/walrus/morse";
import { INVOICE_RECORD_SCHEMA, PAYOUT_RECEIPT_SCHEMA } from "@/lib/walrus/records";
import type { WalrusSettings } from "@/lib/walrus/settings";
import { claimable, STALE_CLAIM_MS, storeWalrusRecords, walrusRecordLines } from "@/lib/walrus/sweep";
import { fakeSupabase, type FakeReply, type RecordedRequest } from "./support/fake-supabase";

/**
 * The sweep that writes a workspace's Walrus records (docs/superpowers/specs/2026-12-04-walrus-records-design.md WR5,
 * WR6): only with the deployment's publication, in a live workspace that turned records on; each record claimed before
 * it is written, a receipt after its bill's invoice record and naming it, a failure kept for a later run, and a few
 * writes a run at most. The database is supabase-js against a recorder; the Morse writer is a fake.
 */

const ORG = "5d0f3a2e-8c1b-4f7a-9e6d-00000000a0de";
const BILL = "018f8ce0-1557-7b54-a931-4d777f6bca01";
const OLDER_BILL = "018f8ce0-1557-7b54-a931-4d777f6bca05";
const VENDOR = "018f8ce0-1557-7b54-a931-4d777f6bca03";
const PAYMENT = "018f8ce0-1557-7b54-a931-4d777f6bca07";
const TX = `0x${"79".repeat(32)}`;
const PAYEE = "0x7a3c9e2b41d05f8a6c1e3b9d2f4a8c6e0b5d1f93";
const SINCE = "2026-12-01T00:00:00.000Z";
const NOW = Date.parse("2026-12-05T10:00:00Z");
const KEY = `suiprivkey1${"q".repeat(58)}`;
const SETTINGS: WalrusSettings = {
  privateKey: KEY,
  publicationId: `0x${"ab".repeat(32)}`,
  publisherCapId: `0x${"cd".repeat(32)}`,
  network: "testnet",
  epochs: 53,
};
const DIGEST = "8xTq1d3P7kSxZbM5eYQhW2RtNv4uJcLmA9gHfKpE6oD";
const blobOf = (n: number) => `${String(n).padStart(2, "0")}hsZGQ1oCktdzegB6HnI6Mi28S2nqOPHxK-W7_4BUk`.slice(0, 43);

const config = configFromEnv({
  NEXT_PUBLIC_SUPABASE_URL: "https://tests.supabase.invalid",
  SUPABASE_SERVICE_ROLE_KEY: "k",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon-key",
  SUPABASE_JWT_SECRET: "test-request-token-secret-at-least-32-characters",
});
const MASTER_KEYS = `t1:${crypto.randomBytes(32).toString("base64")}`;
const LEDGER_PEM = crypto.generateKeyPairSync("ed25519").privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const savedMasterKeys = process.env.VESTIARION_MASTER_KEYS;
beforeEach(() => {
  process.env.VESTIARION_MASTER_KEYS = MASTER_KEYS;
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  if (savedMasterKeys === undefined) delete process.env.VESTIARION_MASTER_KEYS;
  else process.env.VESTIARION_MASTER_KEYS = savedMasterKeys;
  vi.restoreAllMocks();
});

interface Row {
  id: string;
  invoice_id: string;
  payment_intent_id: string | null;
  kind: "invoice" | "receipt";
  status: "pending" | "stored" | "failed";
  attempts: number;
  claimed_at: string;
  blob_id: string | null;
  [column: string]: unknown;
}

const bill = (id = BILL, created = "2026-12-04T09:00:00Z") => ({
  id,
  counterparty_id: VENDOR,
  amount: "125.500000",
  currency: "USDC",
  due_date: "2026-12-20",
  created_at: created,
});

const intent = (overrides: Record<string, unknown> = {}) => ({
  id: PAYMENT,
  source_id: BILL,
  amount: "125.500000",
  token: "USDC",
  tx_hash: TX,
  chain: "ARC-TESTNET",
  network: "arc-testnet",
  destination: PAYEE,
  payout_route: null,
  confirmed_at: "2026-12-05T09:59:00Z",
  ...overrides,
});

function fake(options: {
  mode?: "live" | "sandbox";
  on?: boolean;
  bills?: Array<Record<string, unknown>>;
  intents?: Array<Record<string, unknown>>;
  rows?: Row[];
  insert?: (request: RecordedRequest) => FakeReply | undefined;
} = {}) {
  const rows: Row[] = options.rows ?? [];
  const client = fakeSupabase((request) => {
    if (request.path === "/rest/v1/orgs") {
      return {
        body: {
          id: ORG,
          slug: "pinecrest",
          name: "Pinecrest Studio",
          mode: options.mode ?? "live",
          network: "arc-testnet",
          ledger_signing_key_enc: encryptSecret(LEDGER_PEM, { orgId: ORG, column: "ledger_signing_key_enc" }, parseMasterKeys(MASTER_KEYS)),
          circle_api_key_enc: null,
          circle_entity_secret_enc: null,
        },
      };
    }
    if (request.path === "/rest/v1/approval_policies") {
      return { body: options.on === false ? [{ walrus_records: false, walrus_records_since: SINCE }] : [{ walrus_records: true, walrus_records_since: SINCE }] };
    }
    if (request.path === "/rest/v1/invoices") {
      const all = options.bills ?? [bill()];
      const ids = request.params.get("id");
      if (ids) return { body: all.filter((row) => ids.includes(String(row.id))) };
      return { body: all };
    }
    if (request.path === "/rest/v1/payment_intents") return { body: options.intents ?? [] };
    if (request.path === "/rest/v1/counterparties") return { body: [{ id: VENDOR, name: "Lumen Print Co." }] };
    if (request.path === "/rest/v1/ledger_entries" && request.params.get("action") === "eq.create_invoice") {
      return { body: [{ detail: { invoiceId: BILL, invoiceNumber: "INV-1042", document: { kind: "pdf", sha256: "a".repeat(64) } } }] };
    }
    if (request.path === "/rest/v1/walrus_records") {
      if (request.method === "GET") return { body: rows };
      if (request.method === "POST") {
        const custom = options.insert?.(request);
        if (custom) return custom;
        const body = request.body as Record<string, unknown>;
        const row = { id: `row-${rows.length + 1}`, blob_id: null, payment_intent_id: null, ...body } as Row;
        rows.push(row);
        return { status: 201, body: [{ id: row.id }] };
      }
      if (request.method === "PATCH") {
        const id = request.params.get("id")?.replace(/^eq\./, "");
        const row = rows.find((candidate) => candidate.id === id);
        const attempts = request.params.get("attempts");
        if (!row || (attempts && `eq.${row.attempts}` !== attempts)) return { body: [] };
        Object.assign(row, request.body as Record<string, unknown>);
        // As PostgREST answers: rows only to an update that asks for them; supabase-js reads no body as null data.
        return { body: request.params.has("select") ? [{ id: row.id }] : null };
      }
    }
    if (request.path === "/rest/v1/rpc/append_ledger_entry") {
      return { body: { seq: 1, id: "e1", ts: "2026-12-05T10:00:00Z", actor: "agent", domain: "ap", action: "x", summary: "", detail: {}, body_hash: "00", signature: "00", prev_hash: null, hash: "00", signing_key_id: null } };
    }
    return { body: [] };
  });
  return { ...client, rows };
}

function writer(fail?: (call: number) => Error | null) {
  const calls: Array<Parameters<MorseWriter["addEntry"]>[0]> = [];
  const factory = vi.fn(async () => ({
    addEntry: async (args: Parameters<MorseWriter["addEntry"]>[0]) => {
      calls.push(args);
      const error = fail?.(calls.length);
      if (error) throw error;
      return { blobId: blobOf(calls.length), blobObjectId: `0x${"EF".repeat(32)}`, entryId: calls.length - 1, digest: DIGEST };
    },
  }));
  return { factory, calls };
}

const run = <T>(client: ReturnType<typeof fakeSupabase>, fn: () => Promise<T>) => runWith({ config, db: client.client, fetch: client.fetch }, () => withOrg(ORG, fn));
const appends = (client: ReturnType<typeof fakeSupabase>) =>
  client.requests.filter((r) => r.path === "/rest/v1/rpc/append_ledger_entry").map((r) => r.body as Record<string, unknown>);
const decoded = (bytes: Uint8Array) => JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;

describe("storeWalrusRecords (WR6)", () => {
  it("writes nothing without the deployment's publication, in a sandbox, or with records off", async () => {
    const { factory, calls } = writer();
    expect(await run(fake(), () => storeWalrusRecords({ now: NOW, settings: null, writer: factory }))).toEqual([]);
    expect(await run(fake({ mode: "sandbox" }), () => storeWalrusRecords({ now: NOW, settings: SETTINGS, writer: factory }))).toEqual([]);
    const off = fake({ on: false });
    expect(await run(off, () => storeWalrusRecords({ now: NOW, settings: SETTINGS, writer: factory }))).toEqual([]);
    expect(off.requests.some((r) => r.path === "/rest/v1/invoices")).toBe(false);
    expect(calls).toEqual([]);
  });

  it("stores a new bill's invoice record with the document's hash, claimed first, and signs where it is", async () => {
    const client = fake();
    const { factory, calls } = writer();

    const lines = await run(client, () => storeWalrusRecords({ now: NOW, settings: SETTINGS, writer: factory }));

    expect(lines).toEqual([{ kind: "invoice", invoiceId: BILL, outcome: "stored", blobId: blobOf(1) }]);
    // Only bills added since records were turned on, newest first.
    const read = client.requests.find((r) => r.path === "/rest/v1/invoices")!;
    expect(read.params.get("created_at")).toBe(`gte.${SINCE}`);
    expect(read.params.get("direction")).toBe("eq.payable");
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ collectionName: "invoices", name: BILL, contentType: "application/json", epochs: 53 });
    expect(decoded(calls[0].bytes)).toEqual({
      schema: INVOICE_RECORD_SCHEMA,
      invoiceId: BILL,
      workspace: "Pinecrest Studio",
      payee: "Lumen Print Co.",
      invoiceNumber: "INV-1042",
      amount: "125.5",
      currency: "USDC",
      dueDate: "2026-12-20",
      document: { kind: "pdf", sha256: "a".repeat(64) },
      network: "arc-testnet",
      recordedAt: new Date(NOW).toISOString(),
    });
    expect(client.rows).toEqual([
      expect.objectContaining({ kind: "invoice", invoice_id: BILL, status: "stored", network: "testnet", attempts: 1, blob_id: blobOf(1), sui_digest: DIGEST, entry_id: 0, blob_object_id: `0x${"ef".repeat(32)}` }),
    ]);
    expect(appends(client)).toEqual([
      expect.objectContaining({
        p_action: "walrus_record_stored",
        p_detail: { invoiceId: BILL, kind: "invoice", blobId: blobOf(1), suiDigest: DIGEST, entryId: 0 },
      }),
    ]);
  });

  it("writes a paid bill's invoice record, then its receipt naming it and the Arc transaction", async () => {
    const client = fake({ intents: [intent()] });
    const { factory, calls } = writer();

    const lines = await run(client, () => storeWalrusRecords({ now: NOW, settings: SETTINGS, writer: factory }));

    expect(lines.map((line) => `${line.kind}:${line.outcome}`)).toEqual(["invoice:stored", "receipt:stored"]);
    expect(calls.map((call) => call.collectionName)).toEqual(["invoices", "receipts"]);
    expect(calls[1].name).toBe(PAYMENT);
    expect(decoded(calls[1].bytes)).toEqual({
      schema: PAYOUT_RECEIPT_SCHEMA,
      invoiceId: BILL,
      paymentId: PAYMENT,
      invoiceRecord: { blobId: blobOf(1) },
      amount: "125.5",
      token: "USDC",
      payee: { name: "Lumen Print Co.", address: PAYEE },
      chain: "ARC-TESTNET",
      txHash: TX,
      explorerUrl: `https://explorer.testnet.arc.io/tx/${TX}`,
      paidAt: "2026-12-05T09:59:00.000Z",
      recordedAt: new Date(NOW).toISOString(),
    });
    expect(client.rows.find((row) => row.kind === "receipt")).toMatchObject({ payment_intent_id: PAYMENT, tx_hash: TX, status: "stored", blob_id: blobOf(2) });
    // Confirmed, live, since records were turned on.
    const due = client.requests.find((r) => r.path === "/rest/v1/payment_intents")!;
    expect(due.params.get("status")).toBe("eq.confirmed");
    expect(due.params.get("provider_mode")).toBe("eq.live");
    expect(due.params.get("confirmed_at")).toBe(`gte.${SINCE}`);
  });

  it("writes a receipt only once its bill's invoice record is stored, and none for a payout to another chain", async () => {
    const stored: Row = { id: "row-1", invoice_id: BILL, payment_intent_id: null, kind: "invoice", status: "stored", attempts: 1, claimed_at: SINCE, blob_id: blobOf(9) };
    const client = fake({ rows: [stored], intents: [intent(), intent({ id: "other", chain: "BASE-SEPOLIA", payout_route: "cctp" })] });
    const { factory, calls } = writer();

    await run(client, () => storeWalrusRecords({ now: NOW, settings: SETTINGS, writer: factory }));

    expect(calls.map((call) => `${call.collectionName}:${call.name}`)).toEqual([`receipts:${PAYMENT}`]);
    expect((decoded(calls[0].bytes).invoiceRecord as { blobId: string }).blobId).toBe(blobOf(9));
  });

  it("writes nothing another run has claimed", async () => {
    const client = fake({ insert: () => ({ status: 409, body: { code: "23505", message: "duplicate key value violates unique constraint", details: null, hint: null } }) });
    const { factory, calls } = writer();

    expect(await run(client, () => storeWalrusRecords({ now: NOW, settings: SETTINGS, writer: factory }))).toEqual([]);
    expect(calls).toEqual([]);
  });

  it("keeps a failed write's error without the key, and a later run takes it again by its attempts", async () => {
    const client = fake();
    const failing = writer(() => new Error(`Insufficient WAL balance for ${KEY}`));

    const lines = await run(client, () => storeWalrusRecords({ now: NOW, settings: SETTINGS, writer: failing.factory }));

    expect(lines).toEqual([{ kind: "invoice", invoiceId: BILL, outcome: "failed", error: "Error: Insufficient WAL balance for [key]" }]);
    expect(client.rows[0]).toMatchObject({ status: "failed", attempts: 1, last_error: "Error: Insufficient WAL balance for [key]" });
    expect(appends(client)).toEqual([]);

    const { factory } = writer();
    await run(client, () => storeWalrusRecords({ now: NOW + 60_000, settings: SETTINGS, writer: factory }));
    const retake = client.requests.filter((r) => r.path === "/rest/v1/walrus_records" && r.method === "PATCH" && r.params.get("attempts"));
    expect(retake.at(-1)?.params.get("attempts")).toBe("eq.1");
    expect(retake.at(-1)?.params.get("status")).toBe("eq.failed");
    expect(client.rows[0]).toMatchObject({ status: "stored", attempts: 2, last_error: null });
  });

  it("writes at most its limit a run, newest bills first", async () => {
    const bills = [bill(BILL, "2026-12-04T09:00:00Z"), bill(OLDER_BILL, "2026-12-02T09:00:00Z")];
    const client = fake({ bills });
    const { factory, calls } = writer();

    await run(client, () => storeWalrusRecords({ now: NOW, settings: SETTINGS, writer: factory, limit: 1 }));

    expect(calls.map((call) => call.name)).toEqual([BILL]);
  });
});

describe("claimable (WR5)", () => {
  it("takes a failed row with attempts left, or a pending one left by a run that stopped", () => {
    const at = new Date(NOW).toISOString();
    expect(claimable({ status: "failed", attempts: 2, claimed_at: at }, NOW)).toBe(true);
    expect(claimable({ status: "failed", attempts: 3, claimed_at: at }, NOW)).toBe(false);
    expect(claimable({ status: "stored", attempts: 1, claimed_at: at }, NOW)).toBe(false);
    expect(claimable({ status: "pending", attempts: 1, claimed_at: at }, NOW + STALE_CLAIM_MS)).toBe(false);
    expect(claimable({ status: "pending", attempts: 1, claimed_at: at }, NOW + STALE_CLAIM_MS + 1)).toBe(true);
  });

  it("logs each record a run stored or could not store", () => {
    expect(walrusRecordLines([{ kind: "receipt", invoiceId: BILL, outcome: "failed", error: "TransportError: timeout" }])).toEqual([
      { domain: "ap", message: `Could not store the payout receipt of bill ${BILL} on Walrus: TransportError: timeout` },
    ]);
  });
});
