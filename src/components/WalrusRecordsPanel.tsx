"use client";

import { setWalrusRecordsAction, type WalrusRecordsActionResult } from "@/app/actions/walrus-records";
import { DocsLink } from "@/components/DocsLink";
import { Card } from "@/components/ui/Card";
import { FormMessage } from "@/components/ui/FormMessage";
import { RadioGroup } from "@/components/ui/RadioGroup";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { useActionForm } from "@/components/ui/useActionForm";
import { withSuccessToast } from "@/components/withSuccessToast";

/**
 * The "Bill records on Walrus" section of Settings (docs/superpowers/specs/2026-12-04-walrus-records-design.md WR4): off
 * or on. Everyone sees it; an owner (`canChange`) changes it. It says plainly what becomes public before anyone turns
 * it on. Before the database has it (`ready`), or without the deployment's publication (`available`), it offers nothing.
 */
export interface WalrusRecordsPanelProps {
  orgSlug: string;
  status: { on: boolean; since: string | null; ready: boolean };
  available: boolean;
  canChange: boolean;
}

const INITIAL: WalrusRecordsActionResult = { ok: false, message: "" };
const save = withSuccessToast(setWalrusRecordsAction);

const EXPLAINER =
  "When a bill is added, Vestiarion stores an invoice record on Walrus: the payee, the amount, the due date, the invoice number and the document's fingerprint (SHA-256), never the document itself. Once the bill is paid on Arc, a receipt follows with the transaction and a link to the invoice record. You and your payee can both open the same record, without Vestiarion.";
const PUBLIC =
  "Anything stored on Walrus is public to anyone who has its link, for as long as Walrus keeps it (up to about two years on Walrus mainnet, 53 days on Walrus testnet), and cannot be changed. Turn it on only if your payees' names, addresses and amounts may be public.";

/** What the setting does now, in one sentence. */
export function walrusRecordsSentence(on: boolean, since: string | null): string {
  if (!on) return "Off: no bill records are stored on Walrus.";
  const day = since ? new Date(since).toISOString().slice(0, 10) : null;
  return `On${day ? ` since ${day}` : ""}: each bill added gets an invoice record on Walrus, and a receipt once it is paid.`;
}

function ChangeForm({ orgSlug, on }: { orgSlug: string; on: boolean }) {
  const { state, formProps } = useActionForm(save, INITIAL);
  return (
    <form {...formProps} className="grid gap-4">
      <input type="hidden" name="orgSlug" value={orgSlug} />
      <RadioGroup
        name="on"
        legend="Records on Walrus"
        defaultValue={on ? "true" : "false"}
        options={[
          { value: "false", label: "Off", description: "Nothing is stored on Walrus. Bills and receipts stay in Vestiarion only." },
          { value: "true", label: "On", description: "Each new bill and each payout is stored on Walrus as public JSON." },
        ]}
      />
      <div className="flex items-center gap-3">
        <SubmitButton pendingLabel="Saving…">Save</SubmitButton>
      </div>
      <FormMessage tone={state.message && !state.ok ? "error" : "neutral"}>{state.ok ? null : state.message}</FormMessage>
    </form>
  );
}

export default function WalrusRecordsPanel({ orgSlug, status, available, canChange }: WalrusRecordsPanelProps) {
  const usable = status.ready && (available || status.on);
  return (
    <section aria-labelledby="walrus-records-title">
      <SectionHeader
        id="walrus-records-title"
        title="Bill records on Walrus"
        action={<DocsLink href="/docs/guides/walrus-records" topic="bill records on Walrus" />}
      />
      <Card className="space-y-4 p-5">
        <div className="space-y-1">
          <p className="text-sm font-medium text-ink">
            {!status.ready
              ? "Not available in this workspace yet."
              : !available && !status.on
                ? "Not set up on this deployment."
                : walrusRecordsSentence(status.on, status.since)}
          </p>
          <p className="text-sm text-ink-2">{EXPLAINER}</p>
          <p className="text-sm text-ink-2">{PUBLIC}</p>
        </div>
        {usable && (
          <div className="border-t border-line pt-4">
            {canChange ? <ChangeForm orgSlug={orgSlug} on={status.on} /> : <p className="text-sm text-ink-2">An owner of this workspace can change it.</p>}
          </div>
        )}
      </Card>
    </section>
  );
}
