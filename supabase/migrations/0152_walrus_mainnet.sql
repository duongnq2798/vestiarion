-- Bill records on Walrus mainnet (docs/superpowers/specs/2026-12-04-walrus-records-design.md WR3, WR7): a deployment
-- can store its records on Walrus mainnet as well as testnet, chosen by MORSE_NETWORK. Nothing here moves money,
-- changes a bill, or touches a record already stored.
--
-- 1. walrus_records.network (0151) takes 'mainnet' as well as 'testnet'. The sweep writes the network a record is
--    stored on, so a record keeps its links after the deployment moves to another network.
-- 2. walrus_records_of_invoice (0151) names the network of each record, not only the bill's: a bill added before the
--    move keeps its invoice record on testnet while its receipt is stored on mainnet. Its top-level `network` stays,
--    so a page served before this migration reads the answer as it did. This redefines 0151's function and must run
--    after it, as migrate.ts does.
--
-- Additive and idempotent throughout: scripts/migrate.ts re-runs every migration each time.

alter table public.walrus_records drop constraint if exists walrus_records_network_check;
alter table public.walrus_records add constraint walrus_records_network_check check (network in ('testnet', 'mainnet'));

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
             'blobId', inv.blob_id, 'suiDigest', inv.sui_digest, 'storedAt', inv.stored_at, 'network', inv.network) end,
           'receipt', case when rec.blob_id is null then null else jsonb_build_object(
             'blobId', rec.blob_id, 'suiDigest', rec.sui_digest, 'storedAt', rec.stored_at, 'txHash', rec.tx_hash,
             'network', rec.network) end)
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

notify pgrst, 'reload schema';

-- Down (by hand, never by migrate.ts): only once no row is on mainnet.
-- alter table public.walrus_records drop constraint if exists walrus_records_network_check;
-- alter table public.walrus_records add constraint walrus_records_network_check check (network in ('testnet'));
-- Then re-run 0151's walrus_records_of_invoice definition.
