import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyMigrations, asServiceRole, asTenant, createDatabase, createOrg, migrationFiles } from "./support/pglite";

/**
 * Migration 0151 (docs/superpowers/specs/2026-12-04-walrus-records-design.md WR4, WR5, WR7): the workspace's switch,
 * one row per record with its claim, and the two functions the public pages read the stored records through.
 */

let db: PGlite;

beforeAll(async () => {
  db = await createDatabase();
  await applyMigrations(db);
}, 60_000);

afterAll(async () => {
  await db.close();
});

const BLOB = "M4hsZGQ1oCktdzegB6HnI6Mi28S2nqOPHxK-W7_4BUk";
const OBJECT = `0x${"ab".repeat(32)}`;
const DIGEST = "8xTq1d3P7kSxZbM5eYQhW2RtNv4uJcLmA9gHfKpE6oD";
const TX = `0x${"1f".repeat(32)}`;

async function bill(orgId: string, tag: string, txRef: string | null = null): Promise<{ invoiceId: string; counterpartyId: string }> {
  const counterpartyId = (
    await db.query<{ id: string }>("insert into public.counterparties (org_id, name, role, chain) values ($1, $2, 'vendor', 'ARC-TESTNET') returning id", [orgId, `cp-${tag}`])
  ).rows[0].id;
  const invoiceId = (
    await db.query<{ id: string }>(
      "insert into public.invoices (org_id, direction, counterparty_id, amount, due_date, status, tx_ref) values ($1, 'payable', $2, 25, now(), $3, $4) returning id",
      [orgId, counterpartyId, txRef ? "paid" : "pending", txRef]
    )
  ).rows[0].id;
  return { invoiceId, counterpartyId };
}

const stored = (blob = BLOB) => ({ status: "stored", blob_id: blob, blob_object_id: OBJECT, entry_id: 0, sui_digest: DIGEST, stored_at: new Date().toISOString() });

async function record(orgId: string, invoiceId: string, fields: Record<string, unknown>): Promise<string> {
  const columns = ["org_id", "invoice_id", ...Object.keys(fields)];
  const values = [orgId, invoiceId, ...Object.values(fields)];
  const placeholders = values.map((_, index) => `$${index + 1}`).join(", ");
  return (await db.query<{ id: string }>(`insert into public.walrus_records (${columns.join(", ")}) values (${placeholders}) returning id`, values)).rows[0].id;
}

describe("Walrus records (0151)", () => {
  it("adds the workspace's switch, off by default", async () => {
    const orgId = await createOrg(db, "walrus-switch");
    await db.query("insert into public.approval_policies (org_id) values ($1)", [orgId]);
    const row = (await db.query<{ walrus_records: boolean; walrus_records_since: string | null }>("select walrus_records, walrus_records_since from public.approval_policies where org_id = $1", [orgId])).rows[0];
    expect(row).toEqual({ walrus_records: false, walrus_records_since: null });
  });

  it("claims one invoice record per bill and one receipt per payment", async () => {
    const orgId = await createOrg(db, "walrus-claims");
    const { invoiceId } = await bill(orgId, "claims");
    await record(orgId, invoiceId, { kind: "invoice" });
    await expect(record(orgId, invoiceId, { kind: "invoice" })).rejects.toThrow(/walrus_records_invoice_key/);
    const payment = crypto.randomUUID();
    await record(orgId, invoiceId, { kind: "receipt", payment_intent_id: payment, tx_hash: TX });
    await expect(record(orgId, invoiceId, { kind: "receipt", payment_intent_id: payment, tx_hash: TX })).rejects.toThrow(/walrus_records_receipt_key/);
    const rows = (await db.query<{ status: string; attempts: number }>("select status, attempts from public.walrus_records where org_id = $1", [orgId])).rows;
    expect(rows).toEqual([
      { status: "pending", attempts: 1 },
      { status: "pending", attempts: 1 },
    ]);
  });

  it("refuses a receipt without its payment and transaction, and an invoice record with them", async () => {
    const orgId = await createOrg(db, "walrus-shape");
    const { invoiceId } = await bill(orgId, "shape");
    await expect(record(orgId, invoiceId, { kind: "receipt" })).rejects.toThrow(/walrus_records_kind_shape_check/);
    await expect(record(orgId, invoiceId, { kind: "invoice", tx_hash: TX })).rejects.toThrow(/walrus_records_kind_shape_check/);
    await expect(record(orgId, invoiceId, { kind: "receipt", payment_intent_id: crypto.randomUUID(), tx_hash: "0x12" })).rejects.toThrow(/walrus_records_tx_hash_check/);
  });

  it("keeps where a stored record is, all of it or none, in the shapes Walrus and Sui write", async () => {
    const orgId = await createOrg(db, "walrus-stored");
    const { invoiceId } = await bill(orgId, "stored");
    await expect(record(orgId, invoiceId, { kind: "invoice", status: "stored" })).rejects.toThrow(/walrus_records_stored_check/);
    await expect(record(orgId, invoiceId, { kind: "invoice", blob_id: BLOB })).rejects.toThrow(/walrus_records_stored_check/);
    await expect(record(orgId, invoiceId, { kind: "invoice", ...stored("not a blob") })).rejects.toThrow(/walrus_records_blob_id_check/);
    await expect(record(orgId, invoiceId, { kind: "invoice", ...stored(), sui_digest: "0OIl" })).rejects.toThrow(/walrus_records_sui_digest_check/);
    await expect(record(orgId, invoiceId, { kind: "invoice", attempts: 4 })).rejects.toThrow(/walrus_records_attempts_check/);
    await expect(record(orgId, invoiceId, { kind: "invoice", network: "devnet" })).rejects.toThrow(/walrus_records_network_check/);
    await record(orgId, invoiceId, { kind: "invoice", ...stored() });
  });

  it("is read and written by its own workspace's tenant requests only, and never deleted by them", async () => {
    const mine = await createOrg(db, "walrus-tenant-a");
    const theirs = await createOrg(db, "walrus-tenant-b");
    const { invoiceId } = await bill(theirs, "tenant");
    const id = await record(theirs, invoiceId, { kind: "invoice" });
    const seen = await asTenant(db, mine, async (tx) => (await tx.query("select id from public.walrus_records")).rows);
    expect(seen).toHaveLength(0);
    const changed = await asTenant(db, mine, async (tx) => (await tx.query("update public.walrus_records set last_error = 'x' where id = $1 returning id", [id])).rows);
    expect(changed).toHaveLength(0);
    await expect(asTenant(db, mine, (tx) => tx.query("insert into public.walrus_records (org_id, invoice_id, kind) values ($1, $2, 'invoice')", [theirs, invoiceId]))).rejects.toThrow();
    const own = await asTenant(db, theirs, async (tx) => (await tx.query("update public.walrus_records set last_error = 'timeout' where id = $1 returning id", [id])).rows);
    expect(own).toHaveLength(1);
    await expect(asTenant(db, theirs, (tx) => tx.query("delete from public.walrus_records where id = $1", [id]))).rejects.toThrow(/permission denied/);
  });

  it("shows a shared receipt's stored records, and nothing once it is revoked", async () => {
    const orgId = await createOrg(db, "walrus-receipt");
    const { invoiceId } = await bill(orgId, "receipt", TX);
    await record(orgId, invoiceId, { kind: "invoice", ...stored() });
    await record(orgId, invoiceId, { kind: "receipt", payment_intent_id: crypto.randomUUID(), tx_hash: TX, ...stored("R4hsZGQ1oCktdzegB6HnI6Mi28S2nqOPHxK-W7_4BUk") });
    const hash = "e".repeat(64);
    await db.query("insert into public.payment_receipts (org_id, invoice_id, entry_seq, public_keys, token_hash) values ($1, $2, 1, '{}'::jsonb, $3)", [orgId, invoiceId, hash]);

    const read = async () =>
      asServiceRole(db, async (tx) => (await tx.query<{ found: unknown }>("select public.walrus_records_by_receipt_token($1) as found", [hash])).rows[0].found);
    expect(await read()).toMatchObject({
      network: "testnet",
      invoice: { blobId: BLOB, suiDigest: DIGEST },
      receipt: { blobId: "R4hsZGQ1oCktdzegB6HnI6Mi28S2nqOPHxK-W7_4BUk", suiDigest: DIGEST, txHash: TX },
    });
    await db.query("update public.payment_receipts set revoked_at = now() where token_hash = $1", [hash]);
    expect(await read()).toBeNull();
  });

  it("shows a payee's paid bills with a stored record while the link answers, never a pending one", async () => {
    const orgId = await createOrg(db, "walrus-payee");
    const { invoiceId, counterpartyId } = await bill(orgId, "payee", TX);
    await record(orgId, invoiceId, { kind: "invoice", ...stored() });
    const pendingBill = await db.query<{ id: string }>(
      "insert into public.invoices (org_id, direction, counterparty_id, amount, due_date, status, tx_ref) values ($1, 'payable', $2, 5, now(), 'paid', $3) returning id",
      [orgId, counterpartyId, `0x${"2e".repeat(32)}`]
    );
    await record(orgId, pendingBill.rows[0].id, { kind: "invoice" });
    const hash = "f".repeat(64);
    await db.query("insert into public.payee_links (org_id, counterparty_id, token_hash, expires_at) values ($1, $2, $3, now() + interval '1 day')", [orgId, counterpartyId, hash]);

    const read = async () =>
      asServiceRole(db, async (tx) => (await tx.query<{ found: unknown }>("select public.walrus_records_by_payee_link($1) as found", [hash])).rows[0].found);
    expect(await read()).toEqual([{ txRef: TX, records: { network: "testnet", invoice: expect.objectContaining({ blobId: BLOB }), receipt: null } }]);
    await db.query("update public.payee_links set revoked_at = now() where token_hash = $1", [hash]);
    expect(await read()).toEqual([]);
  });

  it("takes mainnet as well as testnet, and names each record's network for a bill that spans both (0152)", async () => {
    const orgId = await createOrg(db, "walrus-mainnet");
    const { invoiceId } = await bill(orgId, "mainnet", TX);
    await record(orgId, invoiceId, { kind: "invoice", ...stored() });
    await record(orgId, invoiceId, {
      kind: "receipt",
      payment_intent_id: crypto.randomUUID(),
      tx_hash: TX,
      network: "mainnet",
      ...stored("R4hsZGQ1oCktdzegB6HnI6Mi28S2nqOPHxK-W7_4BUk"),
    });
    const found = await asServiceRole(
      db,
      async (tx) => (await tx.query<{ found: unknown }>("select public.walrus_records_of_invoice($1, $2) as found", [orgId, invoiceId])).rows[0].found
    );
    expect(found).toMatchObject({ network: "testnet", invoice: { blobId: BLOB, network: "testnet" }, receipt: { txHash: TX, network: "mainnet" } });
  });

  it("keeps the functions from anyone but the service role", async () => {
    for (const fn of ["walrus_records_by_receipt_token(text)", "walrus_records_by_payee_link(text)", "walrus_records_of_invoice(uuid, uuid)"]) {
      for (const role of ["anon", "authenticated", "vestiarion_tenant"]) {
        const allowed = (await db.query<{ ok: boolean }>("select has_function_privilege($1, $2, 'execute') as ok", [role, `public.${fn}`])).rows[0].ok;
        expect(allowed, `${role} ${fn}`).toBe(false);
      }
    }
  });

  it("runs again without harm, as db:migrate runs every file", async () => {
    const file = migrationFiles().find((name) => name.startsWith("0151_"));
    expect(file).toBeDefined();
    await applyMigrations(db, (name) => name === file);
    await applyMigrations(db, (name) => name === file);
  });
});
