import { Database } from "lucide-react";
import { networkOfStored, suiTxUrl, walrusBlobUrl } from "@/lib/walrus/links";
import type { WalrusRecordsView } from "@/lib/walrus/read";

/**
 * "Stored on Walrus" (docs/superpowers/specs/2026-12-04-walrus-records-design.md WR7): a bill's invoice record and payout
 * receipt, each a link to its bytes on the public Walrus aggregator, with the Sui transaction that stored it. The same
 * line on the bill's card, the shared receipt and the payee's page, so both sides open the same records.
 */
export function WalrusRecordLinks({ records, className = "" }: { records: WalrusRecordsView; className?: string }) {
  const items = [
    records.invoice ? { label: "Invoice record", stored: records.invoice } : null,
    records.receipt ? { label: "Payout receipt", stored: records.receipt } : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null);
  if (items.length === 0) return null;
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-3 ${className}`}>
      <span className="inline-flex items-center gap-1.5">
        <Database className="size-3.5" aria-hidden />
        Stored on Walrus
      </span>
      {items.map(({ label, stored }) => {
        const network = networkOfStored(records, stored);
        const blob = walrusBlobUrl(network, stored.blobId);
        const tx = suiTxUrl(network, stored.suiDigest);
        return (
          <span key={label} className="inline-flex items-center gap-1.5">
            {blob ? (
              <a href={blob} target="_blank" rel="noopener noreferrer" className="font-medium text-ink underline decoration-line underline-offset-2 hover:decoration-ink">
                {label}
              </a>
            ) : (
              <span className="text-ink">{label}</span>
            )}
            {tx && (
              <a href={tx} target="_blank" rel="noopener noreferrer" className="underline decoration-line underline-offset-2 hover:text-ink" aria-label={`Sui transaction that stored the ${label.toLowerCase()}`}>
                Sui tx
              </a>
            )}
          </span>
        );
      })}
    </div>
  );
}
