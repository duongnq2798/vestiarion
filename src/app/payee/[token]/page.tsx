import type { Metadata } from "next";
import { CloudOff, Unlink } from "lucide-react";
import { PayeeJourney } from "@/components/payee/PayeeJourney";
import { PublicMain } from "@/components/public/PublicMain";
import { EmptyState } from "@/components/ui/EmptyState";
import { SiteFooter, SiteHeader } from "@/components/vx/SiteChrome";
import { homeChain, networkOfChain } from "@/lib/payee-chains";
import { payeeLinkHash, payeeLinkSimulates, payeeLinkStatus } from "@/lib/platform/payee-links";
import { payeeView, type PayeeLinkStatus } from "@/lib/payee-journey";
import { linkSocialMetadata } from "@/lib/link-previews";
import { walrusRecordsByPayeeLink } from "@/lib/walrus/read";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your payment",
  robots: { index: false, follow: false },
  // This page's own card, rendered at build time and naming nothing of the link (mainnet polish E1).
  ...linkSocialMetadata("payee"),
};

type PayeePageProps = {
  params: Promise<{ token: string }>;
};

/**
 * Where a payee link opens (spec 2026-09-30-payee-links-design.md §2, and the freelancer journey,
 * 2026-10-02-freelancer-journey-design.md). No session: the link is the credential. A usable link
 * asks for the payee's address; a link used within 30 days shows that payee's status, step by step,
 * up to the payment (R1). A revoked, expired or unknown link shows one sentence and names no one.
 * Opening it changes nothing; only the submitted form uses the link. A payment from a workspace that simulates its
 * payments is said to be simulated, as the workspace's own pages say it (capability and reasons R5). The journey is a
 * client component, so it is given the link's status as `payeeView` projects it: the address masked, no hold's reason
 * (2026-10-20-payee-step-advance-design.md S6).
 */
export default async function PayeePage({ params }: PayeePageProps) {
  const { token } = await params;
  let status: PayeeLinkStatus | null = null;
  let failed = false;
  try {
    status = await payeeLinkStatus(token);
  } catch {
    console.error("payee link status failed");
    failed = true;
  }
  // Best effort: a chain mode that cannot be read leaves the page as it was.
  const simulated = status ? await payeeLinkSimulates(token) : false;
  // The paid bills' records on Walrus, where the business stores them (Walrus records WR7); best effort.
  const linkHash = status ? payeeLinkHash(token) : null;
  const walrus = linkHash ? Object.fromEntries(await walrusRecordsByPayeeLink(linkHash)) : {};

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <PublicMain>
        {failed ? (
          <EmptyState icon={<CloudOff />} titleAs="h1" title="This page could not load. Try again in a moment." />
        ) : !status ? (
          <EmptyState icon={<Unlink />} titleAs="h1" title="This link is no longer valid. Ask the business that sent it for a new one." />
        ) : (
          <PayeeJourney token={token} status={payeeView(status)} simulated={simulated} today={new Date().toISOString().slice(0, 10)} walrus={walrus} />
        )}
      </PublicMain>
      <SiteFooter compact loop="payee_link" networkLabel={status ? homeChain(networkOfChain(status.chain)).label : undefined} />
    </div>
  );
}
