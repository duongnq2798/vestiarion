import type { Metadata } from "next";
import { CloudOff, Unlink } from "lucide-react";
import { ReceiptView } from "@/components/receipt/ReceiptView";
import { PublicMain } from "@/components/public/PublicMain";
import { EmptyState } from "@/components/ui/EmptyState";
import { SiteFooter, SiteHeader } from "@/components/vx/SiteChrome";
import { homeChain, networkOfChain } from "@/lib/payee-chains";
import { readReceipt, type ReceiptView as ReceiptViewData } from "@/lib/platform/receipts";
import { linkSocialMetadata } from "@/lib/link-previews";
import { receiptTokenHash } from "@/lib/receipts/token";
import { walrusRecordsByReceiptToken } from "@/lib/walrus/read";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Payment receipt",
  robots: { index: false, follow: false },
  // This page's own card, rendered at build time and naming nothing of the link (mainnet polish E1).
  ...linkSocialMetadata("receipt"),
};

type ReceiptPageProps = {
  params: Promise<{ token: string }>;
};

/**
 * Where a receipt link opens (docs/superpowers/specs/2026-10-01-payment-receipts-design.md P5). No session:
 * the link is the credential. A live link shows the receipt and its checks; every dead link — revoked,
 * replaced or unknown — shows the same sentence and names no one.
 */
export default async function ReceiptPage({ params }: ReceiptPageProps) {
  const { token } = await params;
  let view: ReceiptViewData | null = null;
  let failed = false;
  try {
    view = await readReceipt(token);
  } catch {
    console.error("receipt read failed");
    failed = true;
  }
  // Its bill's records on Walrus, when its workspace stores them (Walrus records WR7); best effort.
  const tokenHash = view ? receiptTokenHash(token) : null;
  const walrus = tokenHash ? await walrusRecordsByReceiptToken(tokenHash) : null;

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Saved as a PDF, a receipt is the receipt alone (receipts v2 RV5). */}
      <div className="print:hidden">
        <SiteHeader />
      </div>
      <PublicMain width="record">
          {failed ? (
            <EmptyState icon={<CloudOff />} titleAs="h1" title="This receipt could not load. Try again in a moment." />
          ) : !view ? (
            <EmptyState icon={<Unlink />} titleAs="h1" title="This receipt link is no longer valid." />
          ) : (
            <ReceiptView view={view} walrus={walrus} />
          )}
      </PublicMain>
      <div className="print:hidden">
        <SiteFooter compact loop="receipt" networkLabel={view ? homeChain(networkOfChain(view.facts.chain)).label : undefined} />
      </div>
    </div>
  );
}
