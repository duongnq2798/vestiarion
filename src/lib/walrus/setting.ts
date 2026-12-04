import { currentOrgId } from "../context";
import { db, type OrgDb } from "../dal";
import { appendLedgerEntryBestEffort } from "../ledger-best-effort";
import { payeeLockColumnsMissing } from "../payee-lock";

/**
 * The workspace's switch for bill records on Walrus (docs/superpowers/specs/2026-12-04-walrus-records-design.md WR4):
 * `approval_policies.walrus_records`, off by default, and `walrus_records_since`, when it was last turned on. Only bills
 * added and payouts confirmed after it are written. Everything written is public, so an owner turns it on, knowingly.
 */

export interface WalrusRecordsSetting {
  on: boolean;
  /** When it was last turned on; null while it never was. */
  since: string | null;
  /** Whether the database has the setting at all (migration 0151). */
  ready: boolean;
}

export const WALRUS_RECORDS_OFF: WalrusRecordsSetting = { on: false, since: null, ready: false };

export class WalrusRecordsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WalrusRecordsError";
  }
}

/** The workspace's setting. With no row it reads off; before migration 0151, off and not ready. Any other failure throws. */
export async function readWalrusRecordsSetting(orgDb: OrgDb): Promise<WalrusRecordsSetting> {
  const result = await orgDb.from("approval_policies").select("walrus_records, walrus_records_since").limit(1);
  if (result.error) {
    if (payeeLockColumnsMissing(result.error)) return WALRUS_RECORDS_OFF;
    throw new Error(`approval_policies not read: ${result.error.message}`);
  }
  const row = ((result.data ?? []) as Array<{ walrus_records: boolean | null; walrus_records_since: string | null }>)[0];
  const on = row?.walrus_records === true;
  return { on, since: on ? (row?.walrus_records_since ?? null) : null, ready: true };
}

/**
 * Turns records on or off: an owner's. Turning it on starts a new `since`, so bills from while it was off are never
 * written later. Signed as `walrus_records_changed`.
 */
export async function changeWalrusRecords(input: { actorId: string; on: boolean; now?: Date }): Promise<{ from: boolean; to: boolean }> {
  const current = await readWalrusRecordsSetting(db());
  if (!current.ready) throw new WalrusRecordsError("Records on Walrus are not available in this workspace yet.");
  if (current.on === input.on) throw new WalrusRecordsError(input.on ? "Records on Walrus are already on." : "Records on Walrus are already off.");
  const at = (input.now ?? new Date()).toISOString();
  const write = await db()
    .from("approval_policies")
    .upsert(
      { walrus_records: input.on, ...(input.on ? { walrus_records_since: at } : {}), updated_by: input.actorId, updated_at: at },
      { onConflict: "org_id" }
    );
  if (write.error) throw new Error(write.error.message);
  await appendLedgerEntryBestEffort(currentOrgId(), {
    actor: "human",
    domain: "system",
    action: "walrus_records_changed",
    summary: input.on
      ? "Bills added from now on get an invoice record and a payout receipt stored on Walrus, publicly"
      : "No more bill records are stored on Walrus; those stored stay there until they expire",
    detail: { by: input.actorId, from: current.on, to: input.on },
  });
  return { from: current.on, to: input.on };
}
