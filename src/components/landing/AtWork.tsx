import { ArrowUpRight, ShieldCheck } from "lucide-react";
import Image from "next/image";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/components/ui/cn";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Section } from "@/components/ui/Section";
import { FEATURED_PAYMENT, featuredTxUrl } from "./featured-proof";

/**
 * The owner at work, with what the agent did meanwhile laid over the photo. The photo is a Pexels stock photo
 * (pexels.com/photo/8279058, free to use under the Pexels license); it shows the kind of person the product is for and
 * is never presented as a customer. The cards carry the page's own facts: the example bills are the first three use
 * cases' decisions (UseCases.tsx is a client module, so they are written here and a test holds them equal), and the two
 * small cards are the featured Arc mainnet payment's real trail (featured-proof.ts), linked to the explorer. The cards
 * are HTML, not part of the image, so they stay sharp and readable at every size.
 */

type Tone = "proof" | "held" | "neutral";
export const AT_WORK_BILLS: ReadonlyArray<{ payee: string; what: string; amount: string; tone: Tone; label: string }> = [
  { payee: "Northwind Dev", what: "Milestone 2 of 3 · checkout flow", amount: "2,400.00", tone: "proof", label: "Paid" },
  { payee: "Kestrel Design", what: "Campaign assets · October", amount: "6,500.00", tone: "held", label: "Held for you" },
  { payee: "Halcyon Hosting", what: "Servers · October", amount: "1,180.00", tone: "neutral", label: "Scheduled" },
];

const paidOn = new Date(FEATURED_PAYMENT.confirmedAt).toLocaleDateString("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const CARD = "rounded-2xl border border-line bg-surface/95 shadow-overlay backdrop-blur-sm";

function BillsCard({ className }: { className?: string }) {
  return (
    <div className={cn(CARD, "p-4 sm:p-5", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-lg font-semibold tracking-[-0.02em] text-ink">This week&apos;s bills</p>
        <span className="font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-ink-3">Example</span>
      </div>
      <table className="mt-3 w-full border-t border-line text-sm">
        <thead>
          <tr className="font-mono text-[0.625rem] uppercase tracking-[0.1em] text-ink-3">
            <th scope="col" className="py-2 text-left font-medium">
              Payee
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              USDC
            </th>
            <th scope="col" className="py-2 pl-3 text-right font-medium">
              Decision
            </th>
          </tr>
        </thead>
        <tbody>
          {AT_WORK_BILLS.map((bill) => (
            <tr key={bill.payee} className="border-t border-line/70">
              <th scope="row" title={bill.what} className="py-2.5 pr-2 text-left font-medium text-ink">
                {bill.payee}
              </th>
              <td className="py-2.5 text-right font-mono tabular-nums text-ink">{bill.amount}</td>
              <td className="py-2.5 pl-3 text-right">
                <Badge tone={bill.tone} size="sm" dot>
                  {bill.label}
                </Badge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function HeldCard({ className }: { className?: string }) {
  return (
    <div className={cn(CARD, "flex items-start gap-3 p-4", className)}>
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-held-soft text-held">
        <ShieldCheck className="size-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="font-semibold text-ink">Code held it for a second person</p>
        <p className="mt-0.5 text-sm text-ink-2">A first payment to a new address. The model cannot override it.</p>
      </div>
    </div>
  );
}

function PaidCard({ className }: { className?: string }) {
  return (
    <a
      href={featuredTxUrl}
      target="_blank"
      rel="noreferrer"
      className={cn(CARD, "group flex items-start gap-3 p-4 transition-colors hover:border-proof-line", className)}
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-proof-soft font-mono text-xs font-semibold text-proof">tx</span>
      <div className="min-w-0">
        <p className="font-semibold text-ink">
          Paid on {FEATURED_PAYMENT.network.label}: {FEATURED_PAYMENT.amount} USDC
        </p>
        <p className="mt-0.5 text-sm text-ink-2 group-hover:text-proof">
          After the approval, {paidOn}. See it on the explorer
          <ArrowUpRight className="ml-0.5 inline size-3.5 align-[-2px]" aria-hidden />
        </p>
      </div>
    </a>
  );
}

export function AtWork() {
  return (
    <Section id="while-you-work" tone="ground" aria-labelledby="while-you-work-title" className="scroll-mt-16 overflow-hidden border-b border-line">
      <div className="grid gap-6 lg:grid-cols-2 lg:items-end lg:gap-16">
        <div>
          <Eyebrow className="text-agent">While you work</Eyebrow>
          <Heading id="while-you-work-title" className="mt-3 text-balance">
            Your bills get paid while you get on with the work.
          </Heading>
        </div>
        <p className="max-w-xl text-pretty text-[0.9375rem] leading-relaxed text-ink-2 sm:text-base">
          The agent reads each bill, checks it against the limits you set and pays the ones that pass in USDC on Arc. Anything outside them waits for
          you, with the reason. Every decision lands in a record both you and the person you pay can check.
        </p>
      </div>

      <figure className="relative mx-auto mt-12 max-w-5xl lg:mt-16 lg:px-12 lg:py-14">
        <div className="relative aspect-[3/2] overflow-hidden rounded-3xl bg-raised lg:aspect-[16/9]">
          <Image
            src="/landing/people/studio-owner.jpg"
            alt="A studio owner at her desk, with samples and a laptop"
            fill
            sizes="(min-width: 1024px) 64rem, 100vw"
            className="object-cover object-[50%_35%]"
          />
        </div>
        <BillsCard className="mt-4 lg:absolute lg:bottom-0 lg:left-0 lg:mt-0 lg:w-[22rem]" />
        <div className="mt-3 grid gap-3 lg:absolute lg:right-0 lg:top-0 lg:mt-0 lg:w-[19rem]">
          <HeldCard />
          <PaidCard />
        </div>
      </figure>
    </Section>
  );
}
