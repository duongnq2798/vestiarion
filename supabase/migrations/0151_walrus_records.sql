-- Bill records on Walrus (docs/superpowers/specs/2026-12-04-walrus-records-design.md WR4-WR7): a workspace that turns
-- records on gets each payable bill's invoice record, and its payout receipt once paid, stored as public JSON on Walrus
-- through the deployment's Morse publication. The records hold what the bill and the payment already hold, and the
-- document's SHA-256, never the document. Nothing here moves money or changes a bill.
--
-- 1. approval_policies (0076), one row per workspace, gains `walrus_records` (off by default) and `walrus_records_since`,
--    when it was last turned on: only bills added and payouts confirmed after it are written (WR4). The table's grants
--    and tenant policies are 0076's and stay as they are.
-- 2. walrus_records: one row per record. A unique key on the bill (invoice records) or the payment (receipts) is the
--    claim: a run inserts the row `pending` before it uploads, so two runs never write one record twice (WR5).
--      pending  claimed by a run, being written; one older than ten minutes may be taken again.
--      stored   on Walrus: its blob id, the blob's Sui object id, the Morse entry id and the Sui digest are kept.
--      failed   the write failed; tried again by a later run, three attempts in all.
--    The workspace's tenant requests read and write their own rows, as the server's sweep runs in the workspace's scope.
-- 3. Two functions the public pages read through, run by the service role alone (WR7):
--      walrus_records_by_receipt_token(p_token_hash): the stored records of a shared receipt's bill, while the receipt
--        is not revoked.
--      walrus_records_by_payee_link(p_token_hash): the stored records of the payee's payable bills, while the link
--        answers, as payee_link_status decides (0133).
--
-- Additive and idempotent throughout: scripts/migrate.ts re-runs every migration each time. No function or view of
-- another migration is redefined.

alter table public.approval_policies add column if not exists walrus_records boolean not null default false;
alter table public.approval_policies add column if not exists walrus_records_since timestamptz;

create table if not exists public.walrus_records (
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid not null references public.orgs(id) on delete cascade,
  invoice_id         uuid not null,
  -- The payment a receipt records, and its Arc transaction; an invoice record has neither.
  payment_intent_id  uuid,
  tx_hash            text constraint walrus_records_tx_hash_check check (tx_hash is null or tx_hash ~ '^0x[0-9a-fA-F]{64}$'),
  kind               text not null constraint walrus_records_kind_check check (kind in ('invoice', 'receipt')),
  status             text not null default 'pending' constraint walrus_records_status_check check (status in ('pending', 'stored', 'failed')),
  network            text not null default 'testnet' constraint walrus_records_network_check check (network in ('testnet')),
  blob_id            text constraint walrus_records_blob_id_check check (blob_id is null or blob_id ~ '^[A-Za-z0-9_-]{43}$'),
  blob_object_id     text constraint walrus_records_blob_object_id_check check (blob_object_id is null or blob_object_id ~ '^0x[0-9a-f]{64}$'),
  entry_id           bigint constraint walrus_records_entry_id_check check (entry_id is null or entry_id >= 0),
  sui_digest         text constraint walrus_records_sui_digest_check check (sui_digest is null or sui_digest ~ '^[1-9A-HJ-NP-Za-km-z]{43,44}$'),
  attempts           integer not null default 1 constraint walrus_records_attempts_check check (attempts between 1 and 3),
  last_error         text constraint walrus_records_last_error_check check (last_error is null or char_length(last_error) between 1 and 500),
  claimed_at         timestamptz not null default now(),
  stored_at          timestamptz,
  created_at         timestamptz not null default now(),
  constraint walrus_records_invoice_fkey foreign key (org_id, invoice_id) references public.invoices (org_id, id) on delete cascade,
  -- A receipt names its payment and its transaction; an invoice record names neither.
  constraint walrus_records_kind_shape_check check (
    (kind = 'receipt') = (payment_intent_id is not null)
    and (kind = 'receipt') = (tx_hash is not null)),
  -- A stored record has everything that says where it is, and only a stored one has any of it.
  constraint walrus_records_stored_check check (
    (status = 'stored') = (blob_id is not null)
    and (blob_id is null) = (blob_object_id is null)
    and (blob_id is null) = (entry_id is null)
    and (blob_id is null) = (sui_digest is null)
    and (blob_id is null) = (stored_at is null))
);

create unique index if not exists walrus_records_invoice_key on public.walrus_records (org_id, invoice_id) where kind = 'invoice';
create unique index if not exists walrus_records_receipt_key on public.walrus_records (org_id, payment_intent_id) where kind = 'receipt';
create index if not exists walrus_records_invoice_idx on public.walrus_records (org_id, invoice_id);

alter table public.walrus_records enable row level security;
revoke all privileges on table public.walrus_records from anon, authenticated, vestiarion_tenant;
grant select, insert, update on table public.walrus_records to vestiarion_tenant;
grant all privileges on table public.walrus_records to service_role;

drop policy if exists tenant_isolation on public.walrus_records;
create policy tenant_isolation on public.walrus_records for all to vestiarion_tenant
  using (org_id = (select public.request_org_id())) with check (org_id = (select public.request_org_id()));
drop policy if exists tenant_isolation_guard on public.walrus_records;
create policy tenant_isolation_guard on public.walrus_records as restrictive for all to vestiarion_tenant
  using (org_id = (select public.request_org_id())) with check (org_id = (select public.request_org_id()));

-- One bill's stored records, as the public pages show them: its invoice record and its newest receipt, each with where
-- it is. Null when neither is stored.
create or replace function public.walrus_records_of_invoice(p_org_id uuid, p_invoice_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when inv.blob_id is null and rec.blob_id is null then null else jsonb_build_object(
           'network', coalesce(inv.network, rec.network),
           'invoice', case when inv.blob_id is null then null else jsonb_build_object(
             'blobId', inv.blob_id, 'suiDigest', inv.sui_digest, 'storedAt', inv.stored_at) end,
           'receipt', case when rec.blob_id is null then null else jsonb_build_object(
             'blobId', rec.blob_id, 'suiDigest', rec.sui_digest, 'storedAt', rec.stored_at, 'txHash', rec.tx_hash) end)
         end
    from (select 1) one
    left join lateral (
      select w.blob_id, w.sui_digest, w.stored_at, w.network
        from public.walrus_records w
       where w.org_id = p_org_id and w.invoice_id = p_invoice_id and w.kind = 'invoice' and w.status = 'stored'
    ) inv on true
    left join lateral (
      select w.blob_id, w.sui_digest, w.stored_at, w.network, w.tx_hash
        from public.walrus_records w
       where w.org_id = p_org_id and w.invoice_id = p_invoice_id and w.kind = 'receipt' and w.status = 'stored'
       order by w.stored_at desc
       limit 1
    ) rec on true
$$;

revoke execute on function public.walrus_records_of_invoice(uuid, uuid) from public, anon, authenticated, vestiarion_tenant;
grant execute on function public.walrus_records_of_invoice(uuid, uuid) to service_role;

create or replace function public.walrus_records_by_receipt_token(p_token_hash text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select public.walrus_records_of_invoice(r.org_id, r.invoice_id)
    from public.payment_receipts r
   where r.token_hash = p_token_hash
     and r.revoked_at is null
$$;

revoke execute on function public.walrus_records_by_receipt_token(text) from public, anon, authenticated, vestiarion_tenant;
grant execute on function public.walrus_records_by_receipt_token(text) to service_role;

-- The payee's paid bills with a stored record, keyed by the bill's transaction as the payee's page lists it (txRef),
-- for a link that answers by payee_link_status's rule (0133): not revoked, and unused and unexpired, or used within 30
-- days. At most the ten newest, as the page lists ten.
create or replace function public.walrus_records_by_payee_link(p_token_hash text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('txRef', b.tx_ref, 'records', b.records) order by b.created_at desc), '[]'::jsonb)
    from public.payee_links l
    cross join lateral (
      select i.tx_ref, i.created_at, public.walrus_records_of_invoice(i.org_id, i.id) as records
        from public.invoices i
       where i.org_id = l.org_id and i.counterparty_id = l.counterparty_id and i.direction = 'payable' and i.tx_ref is not null
         and exists (select 1 from public.walrus_records w where w.org_id = i.org_id and w.invoice_id = i.id and w.status = 'stored')
       order by i.created_at desc
       limit 10
    ) b
   where l.token_hash = p_token_hash
     and l.revoked_at is null
     and ((l.used_at is null and l.expires_at > now())
          or (l.used_at is not null and l.used_at > now() - interval '30 days'))
     and b.records is not null
$$;

revoke execute on function public.walrus_records_by_payee_link(text) from public, anon, authenticated, vestiarion_tenant;
grant execute on function public.walrus_records_by_payee_link(text) to service_role;

notify pgrst, 'reload schema';

-- Down (by hand, never by migrate.ts):
-- drop function if exists public.walrus_records_by_payee_link(text);
-- drop function if exists public.walrus_records_by_receipt_token(text);
-- drop function if exists public.walrus_records_of_invoice(uuid, uuid);
-- drop table if exists public.walrus_records;
-- alter table public.approval_policies drop column if exists walrus_records_since;
-- alter table public.approval_policies drop column if exists walrus_records;
