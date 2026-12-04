import { randomUUID } from "node:crypto";
import { Handshake } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { AutoRefresh } from "@/components/AutoRefresh";
import InboxEmails from "@/components/InboxEmails";
import CapturedDrafts from "@/components/CapturedDrafts";
import { capturedCountLabel, capturedTitle } from "@/lib/invoice-drafts/model";
import { capturedDraftsToReview } from "@/lib/invoice-drafts/store";
import { AccountingBillsReview } from "@/components/AccountingBillsReview";
import { AccountingBookings } from "@/components/AccountingBookings";
import AgentControls from "@/components/AgentControls";
import { AllocationLines } from "@/components/AllocationLines";
import { ApplyPayments } from "@/components/ApplyPayments";
import { BillsScreen } from "@/components/bills/BillsScreen";
import type { PanelContent } from "@/components/bills/BillsPanels";
import type { WaitingItem } from "@/components/bills/BillsSummary";
import { billRowItem, countBills, countReceivables, homeOf, JUST_ADDED_MS, listData, listRowOf as rowOf, summaryData, viewHref } from "@/components/bills/build";
import { NewMenu } from "@/components/bills/NewMenu";
import type { BillRowItem, ListData } from "@/components/bills/types";
import { PayLinkControl } from "@/components/PayLinkControl";
import { ReceiptControl } from "@/components/ReceiptControl";
import { WalrusRecordLinks } from "@/components/WalrusRecordLinks";
import VerdictControl from "@/components/VerdictControl";
import { WaitingPayableAction } from "@/components/WaitingPayableAction";
import { Callout } from "@/components/ui/Callout";
import { DecisionCard } from "@/components/vx/DecisionCard";
import { IntakeFold } from "@/components/vx/IntakeFold";
import { invoiceDecision } from "@/components/vx/map";
import { RecurringSummary } from "@/components/vx/RecurringSummary";
import { PaymentPlanSection } from "@/components/vx/PaymentPlan";
import { Button } from "@/components/ui/Button";
import { PageHead, ProductShell } from "@/components/vx/Shell";
import { sectionTitle } from "@/components/vx/nav";
import type { Decision } from "@/components/vx/types";
import { addedSince, latestDecision, recordedFacts } from "@/lib/added-details";
import { readAllocationBook, stillOwed, toReceivableIn } from "@/lib/allocations/book";
import { toMicros, type PaymentIn } from "@/lib/allocations/model";
import { receivableLabel } from "@/lib/allocations/suggest";
import { applyPaymentsView, paymentsByReceivable, receivableViews, type ReceivableView } from "@/lib/allocations/view";
import {
  billFilterMatches,
  billsHref,
  PAGE_SIZE,
  pageOf,
  readBillsQuery,
  receivableFilterMatches,
  resolveBillsView,
  sortRows,
  WAITING_STATUSES,
  type BillFilter,
  type BillsView,
  type ListRow,
  type Page,
  type ReceivableFilter,
  type ReviewPanel,
} from "@/lib/bills-view";
import { invoiceMatch, parseSearch } from "@/lib/invoice-search";
import { CASH_SHORTFALL, SHADOW_VERDICT } from "@/lib/next-step";
import { hasRunningCycle } from "@/lib/agent/cycle-running";
import { isSoleApprover } from "@/lib/agent/sole-approver";
import { viewerCan } from "@/lib/auth/authorize";
import { requireMembership } from "@/lib/auth/membership";
import { orgHref } from "@/lib/auth/org-paths";
import { chainModes, shellModes } from "@/lib/circle";
import { db } from "@/lib/dal";
import { readDocumentRequests } from "@/lib/document-requests/read";
import { documentChecksMode, readDocumentChecksStatus } from "@/lib/document-requests/setting";
import type { DocumentRequestView } from "@/lib/document-requests/rules";
import { membersLeftOut } from "@/lib/new-payee";
import { firstPaymentFrom, loadNewPayeeFacts } from "@/lib/new-payee-facts";
import { readTwoApprovalsAbove } from "@/lib/approval-policy";
import { needsTwoApprovals } from "@/lib/two-approvals";
import { inOrg } from "@/lib/dal/scope";
import { inboxEmailsToDecide } from "@/lib/email-inbox/list";
import { inboxSettingsFromEnv } from "@/lib/email-inbox/settings";
import { reviewCountLabel, reviewListTitle } from "@/lib/email-inbox/words";
import { googleDriveCheckFor } from "@/lib/googledrive/panel";
import { googleDriveSettingsFromEnv } from "@/lib/googledrive/settings";
import { connectionFor, NotSetUpError, type Connection } from "@/lib/connectors/connections";
import { PROVIDER_LABELS, PROVIDERS, type ProviderId } from "@/lib/connectors/provider";
import { accountingReview, type ReviewView } from "@/lib/connectors/review";
import { accountingProvider, accountingProviderOn } from "@/lib/accounting-providers";
import { accountingBookings, type BookingsView } from "@/lib/connectors/bookings-view";
import { ledgerReadMayBeCut, listLedgerEntries, listLedgerEntriesForTargets } from "@/lib/ledger";
import { listCounterparties, listInvoices, stats, type InvoiceRow } from "@/lib/queries";
import { plural, utcDay } from "@/lib/copy";
import { CashPriorityOrder } from "@/components/vx/CashPriorityOrder";
import { readPriorityView } from "@/lib/agent/cash-priority-view";
import { payLinkStates, type PayLinkState } from "@/lib/platform/pay-links";
import { listRecurringPayables } from "@/lib/recurring-payables";
import { readPaymentPlan } from "@/lib/payment-plan-read";
import { planOutcomes } from "@/lib/payment-plan-outcomes";
import { billCurrencyOf } from "@/lib/shadow-currency";
import { verdictFacts } from "@/lib/verdicts";
import { receiptShareable } from "@/lib/receipts/facts";
import { sharedReceipts } from "@/lib/receipts/share";
import { settlementsByBill } from "@/lib/settlement-facts";
import { readFxVarianceState } from "@/lib/fx/variances";
import { readInvoicePayments, type PaymentRecord } from "@/lib/settlement-read";
import { workspaceNetwork } from "@/lib/workspace-network";
import { shellStatus } from "@/lib/shell-status";
import { DealForm } from "@/components/deals/DealForm";
import { CommissionsLink } from "@/components/commissions/CommissionViews";
import { DealsSection } from "@/components/deals/DealsSection";
import { crmPlanState } from "@/components/deals/crm-plan";
import { PlanFromCrmForm, PlannedFromCrm } from "@/components/deals/PlannedFromCrm";
import { CrmDeals, type CrmListProvider } from "@/components/CrmDeals";
import { crmPrefillFor, crmReady, crmReview, type CrmPrefillRead, type CrmReviewView } from "@/lib/connectors/crm-review";
import { readDealCosts } from "@/lib/deals/costs-read";
import { exceptionFacts } from "@/lib/exceptions";
import { invoiceLateFee } from "@/lib/agent/late-fee";
import { invoiceDiscount } from "@/lib/agent/payment-timing";
import { readDealCollections } from "@/lib/deals/collection-read";
import { dealLinksOf, plannedLinesOf, readDeals, type DealLink, type DealRecord } from "@/lib/deals/read";
import { hubspotSettingsFromEnv } from "@/lib/hubspot/settings";
import { pipedriveSettingsFromEnv } from "@/lib/pipedrive/settings";
import { pipedriveReady } from "@/lib/pipedrive/store";
import { zohoCrmSettingsFromEnv } from "@/lib/zohocrm/settings";
import { zohoCrmReady } from "@/lib/zohocrm/store";
import { FromCustomers } from "@/components/portal/FromCustomers";
import { StatementLinks } from "@/components/portal/StatementLinks";
import { listPortalLinks, type PortalLink } from "@/lib/customer-portal/links";
import { todayOf, type CustomerRequest } from "@/lib/customer-portal/model";
import { readCustomerRequests } from "@/lib/customer-portal/requests";
import { customerNote, fromCustomerItems, statementLinkRows } from "@/lib/customer-portal/view";
import { listMembers, type Member } from "@/lib/platform/members";
import { CollectionsPanel } from "@/components/collections/CollectionsPanel";
import { NextAction } from "@/components/collections/NextAction";
import { readCollections, type CollectionsView } from "@/lib/collection-context/page";
import { publicOrigin } from "@/lib/public-origin";
import { readProjectOptions } from "@/lib/projects/read";
import { EarlyPaymentOffers } from "@/components/bills/EarlyPaymentOffers";
import { offersView } from "@/lib/early-pay/offers";
import { CustomerDiscounts } from "@/components/customer-offers/CustomerDiscounts";
import { customerOffersView } from "@/lib/customer-offers/store";
import { TermRequests } from "@/components/bills/TermRequests";
import { SupplierStatusLinks } from "@/components/supplier/SupplierStatusLinks";
import { listSupplierLinks } from "@/lib/supplier-status/links";
import { supplierLinkRows } from "@/lib/supplier-status/model";
import { termRequestsView } from "@/lib/terms/requests";
import { walrusRecordsOf } from "@/lib/walrus/read";

export const dynamic = "force-dynamic";

/** An imported list of up to 200 bills is added one bill at a time, each with its signed entry (import design B12). */
export const maxDuration = 300;

export const metadata: Metadata = { title: sectionTitle("invoices") };

type InvoicePageProps = {
  params: Promise<{ slug: string }>;
  /**
   * The view (docs/superpowers/specs/2026-10-12-bills-tabs-design.md B3, B4): `tab`, `filter`, `q` (a search by id, invoice
   * number, purchase order, counterparty, amount or a payment's reference, I09), `sort`, `page`, `open` (a bill's
   * detail), `review` (a review list over the page), `new` and the palette's `add` (a New form), `hubspot` (a HubSpot
   * deal to plan, H11), `pipedrive` (a Pipedrive deal to plan, Pipedrive connector P9) and `zohocrm` (a Zoho CRM deal to
   * plan, Zoho CRM connector C10); and, from before the tabs, `history=all` and `status`, read by `readBillsQuery`.
   */
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/**
 * The bills an accounting tool brought in, waiting for a person (Xero connector X11, X19; QuickBooks connector Q19), on
 * a deployment where the tool is set up: hidden before migration 0101, without a connection, and when it cannot be read.
 * The connection is the page's one read of it, which the tool's payments to book share.
 */
function broughtIn(provider: ProviderId, connectionOf: (provider: ProviderId) => Promise<Connection | null>): Promise<ReviewView> {
  if (!accountingProviderOn(provider)) return Promise.resolve({ state: "hidden" });
  return connectionOf(provider)
    .then(accountingReview)
    .catch((error: unknown): ReviewView => {
      if (!(error instanceof NotSetUpError)) console.error(`invoices: bills from ${PROVIDER_LABELS[provider]} not loaded`, error instanceof Error ? error.message : error);
      return { state: "hidden" };
    });
}

/**
 * The payments made on Arc to book in an accounting tool, each for a person to review (accounting write-back W6, W10),
 * for a tool that books: hidden before migration 0106, without a connection, and when it cannot be read.
 */
function toBookIn(provider: ProviderId, connectionOf: (provider: ProviderId) => Promise<Connection | null>): Promise<BookingsView> {
  if (!accountingProviderOn(provider)) return Promise.resolve({ state: "hidden" });
  return connectionOf(provider)
    .then((connection) => accountingBookings(connection, accountingProvider(provider)))
    .catch((error: unknown): BookingsView => {
      if (!(error instanceof NotSetUpError)) console.error(`invoices: bookings in ${PROVIDER_LABELS[provider]} not loaded`, error instanceof Error ? error.message : error);
      return { state: "hidden" };
    });
}

type TabContent = Pick<Parameters<typeof BillsScreen>[0], "bills" | "plan" | "receivables">;

/** What the tab shown reads and builds beside the cards (B5): all of it but its list, which the cards make. */
type TabParts = {
  bills?: Omit<NonNullable<TabContent["bills"]>, "list">;
  plan?: TabContent["plan"];
  receivables?: Omit<NonNullable<TabContent["receivables"]>, "list">;
};

export default async function InvoicesPage({ params, searchParams }: InvoicePageProps) {
  const { slug } = await params;
  const access = await requireMembership(slug);
  return inOrg(access, async () => {
    const network = workspaceNetwork().id;
    const raw = await searchParams;
    const query = readBillsQuery(raw);
    const asOf = Date.now();
    const today = new Date(asOf).toISOString().slice(0, 10);
    const inAWeek = new Date(asOf + 7 * 86_400_000).toISOString().slice(0, 10);
    // Read once for the page, however many of its parts ask (bills page parallel reads R5): the members, who name the
    // bills waiting, the drafts captured, the collections, the links and the plan's order; and each accounting tool's
    // connection, which its bills brought in and its payments to book share.
    let membersOnce: Promise<Member[]> | undefined;
    const memberList = () => (membersOnce ??= listMembers(access.membership.orgId));
    const connections = new Map<ProviderId, Promise<Connection | null>>();
    const connectionOf = (provider: ProviderId): Promise<Connection | null> => {
      const read = connections.get(provider) ?? connectionFor(provider);
      connections.set(provider, read);
      return read;
    };

    // Every read that waits on nothing but the workspace and the address starts at once, and a read that waits on one of
    // them starts the moment that one answers, not when they all have (bills page parallel reads R1, R2). These four are
    // named first for the reads that wait on them.
    const invoicesRead = listInvoices();
    const canWriteRead = viewerCan(slug, "records.write");
    const canDecideRead = viewerCan(slug, "approval.decide");
    // The workspace's deals and their schedules (deal schedule). Best effort: before migration 0104 runs the section
    // says deals are not set up, and a read that fails hides only the section.
    const dealsRead = readDeals().catch((error: unknown) => {
      console.error("invoices: deals not loaded", error instanceof Error ? error.message : error);
      return "unread" as const;
    });
    const dealsShown = dealsRead.then((read): DealRecord[] | "unread" | "not_ready" => (read === "unread" ? "unread" : read.available ? read.deals : "not_ready"));
    // One read of the entries about every invoice, as before: Needs you counts the bills code refused, which only the
    // entries say, and the cards' verdicts come from them.
    const entriesRead = invoicesRead.then((invoices) => listLedgerEntriesForTargets({ invoiceIds: invoices.map((invoice) => invoice.id) }));
    const [
      [invoices, counterparties, headEntries, dashboardStats, canWrite, canDecide, canReconcile, schedules, deciding, emailed, fromXero, fromQuickBooks, fromZohoBooks, deals, fromHubSpot, fromPipedrive, fromZohoCrm],
      [entries, verdicts, dealCosts, dealsCollected, customerSaid, toBook, canBook, captured, book, projectOptions, driveCheck, status],
    ] = await Promise.all([
      // Every tab: what the figures, the strip and the New forms need (B5).
      Promise.all([
        invoicesRead,
        listCounterparties(),
        listLedgerEntries(1),
        stats(),
        canWriteRead,
        canDecideRead,
        // Applying received money and answering customers: an accountant does these too (accountant console A1).
        viewerCan(slug, "receivables.reconcile"),
        // Best effort: a list that cannot be read hides its section, nothing else.
        listRecurringPayables().catch((error: unknown) => {
          console.error("invoices: recurring payments not loaded", error instanceof Error ? error.message : error);
          return [];
        }),
        // A cycle running now is deciding the payables not yet decided: they say so (decision trail R1). Best effort.
        hasRunningCycle().catch(() => false),
        // The invoices that arrived by email and wait for a person, on a deployment that receives them (email invoices E7),
        // and the files found in the workspace's Google Drive folder, on one where Google Drive is set up: one list
        // (Google Drive intake GD8).
        inboxSettingsFromEnv() || googleDriveSettingsFromEnv()
          ? inboxEmailsToDecide().catch((error: unknown) => {
              console.error("invoices: invoices to review not loaded", error instanceof Error ? error.message : error);
              return [];
            })
          : [],
        // The bills Xero and QuickBooks brought in, waiting for a person (Xero connector X11, X19; QuickBooks connector
        // Q19), each on a deployment where it is set up; hidden before migration 0101, without a connection, and when it
        // cannot be read.
        broughtIn("xero", connectionOf),
        broughtIn("quickbooks", connectionOf),
        // And Zoho Books' (Zoho Books connector Z1), hidden before migration 0122 the same way.
        broughtIn("zohobooks", connectionOf),
        dealsShown,
        // HubSpot's won deals, to plan collections from (HubSpot connector H20), on a deployment where HubSpot is set up;
        // hidden before migration 0105, without a connection, and when they cannot be read.
        hubspotSettingsFromEnv()
          ? connectionFor("hubspot")
              .then(async (connection) => {
                await crmReady();
                return crmReview(connection);
              })
              .catch((error: unknown): CrmReviewView => {
                if (!(error instanceof NotSetUpError)) console.error("invoices: deals from HubSpot not loaded", error instanceof Error ? error.message : error);
                return { state: "hidden" };
              })
          : ({ state: "hidden" } as CrmReviewView),
        // Pipedrive's won deals the same way (Pipedrive connector P20): hidden before migration 0116 and without a connection.
        pipedriveSettingsFromEnv()
          ? connectionFor("pipedrive")
              .then(async (connection) => {
                await pipedriveReady();
                return crmReview(connection);
              })
              .catch((error: unknown): CrmReviewView => {
                if (!(error instanceof NotSetUpError)) console.error("invoices: deals from Pipedrive not loaded", error instanceof Error ? error.message : error);
                return { state: "hidden" };
              })
          : ({ state: "hidden" } as CrmReviewView),
        // And Zoho CRM's (Zoho CRM connector C16): hidden before migration 0123 and without a connection.
        zohoCrmSettingsFromEnv()
          ? connectionFor("zohocrm")
              .then(async (connection) => {
                await zohoCrmReady();
                return crmReview(connection);
              })
              .catch((error: unknown): CrmReviewView => {
                if (!(error instanceof NotSetUpError)) console.error("invoices: deals from Zoho CRM not loaded", error instanceof Error ? error.message : error);
                return { state: "hidden" };
              })
          : ({ state: "hidden" } as CrmReviewView),
      ]),
      // And what every tab reads besides, each the moment what it needs is in.
      Promise.all([
        entriesRead,
        // In shadow mode, each card carries a person's verdict on the agent's decision, given or to give (shadow mode S3).
        Promise.all([entriesRead, canDecideRead]).then(([read, can]) => verdictFacts(db(), read, can)),
        // Each deal's costs, for its cash badge (deal cash readiness K8). Best effort: before migration 0108, or when they
        // cannot be read, no badge is shown.
        dealsShown.then((read) =>
          Array.isArray(read) && read.length > 0
            ? readDealCosts(read)
                .then((costs) => (costs.available ? costs.byDeal : null))
                .catch((error: unknown) => {
                  console.error("invoices: deal costs not loaded", error instanceof Error ? error.message : error);
                  return null;
                })
            : null
        ),
        // What each deal collected: its Paid and Outstanding, the same figures its own page shows (CRM receipts R1). Best
        // effort: a read that fails leaves those two out of the list, nothing else.
        dealsShown.then((read) =>
          Array.isArray(read)
            ? readDealCollections(read, today)
                .then((collected) => new Map([...collected].map(([dealId, { collection }]) => [dealId, collection])))
                .catch((error: unknown) => {
                  console.error("invoices: what the deals collected was not read", error instanceof Error ? error.message : error);
                  return null;
                })
            : null
        ),
        // What customers said on their statement links and wait for an answer (customer portal P8). Best effort: before
        // migration 0109 runs, or when it cannot be read, nothing waits and the Receivables tab says statements are not set up.
        readCustomerRequests(db(), { openOnly: true }).catch((error: unknown) => {
          console.error("invoices: customer requests not read", error instanceof Error ? error.message : error);
          return { available: false as const };
        }),
        // The payments made on Arc to book in each accounting tool, for a person to review (accounting write-back W6, W10).
        Promise.all(PROVIDERS.map((provider) => toBookIn(provider, connectionOf))),
        viewerCan(slug, "accounting.book"),
        // And the invoices captured with the Chrome extension and sent for review (invoice capture C5). Best effort: before
        // migration 0121, or when they cannot be read, nothing is shown.
        capturedDraftsToReview().catch((error: unknown) => {
          console.error("invoices: captured drafts not loaded", error instanceof Error ? error.message : error);
          return { available: false as const };
        }),
        // The payments applied to receivables (allocations L11). Best effort: a read that fails shows receivables as before.
        readAllocationBook(db()).catch((error: unknown) => {
          console.error("invoices: payments applied not read", error instanceof Error ? error.message : error);
          return null;
        }),
        // The projects a new bill may go in (project budgets P3): for New ▾'s Bill to pay. Best effort: none on failure.
        canWriteRead.then((can) => (can ? readProjectOptions() : null)),
        // The Google Drive folder the review list offers to check now (Google Drive intake GD7, GD16): null where Google
        // Drive is off, not connected or has no folder chosen. Best effort: a read that fails offers nothing.
        googleDriveCheckFor(),
        // What the header says beside the chain modes, read in the workspace's scope as on every page (workspace shell S5).
        shellStatus(),
      ]),
    ]);
    const openRequests: CustomerRequest[] = customerSaid.available ? customerSaid.requests : [];
    const saidBy = new Map<string, CustomerRequest[]>();
    for (const request of openRequests) saidBy.set(request.invoiceId, [...(saidBy.get(request.invoiceId) ?? []), request]);
    // Each receivable a deal line became names its deal (deal schedule).
    const dealLinks = Array.isArray(deals) ? dealLinksOf(deals) : new Map<string, DealLink>();
    const search = parseSearch(query.q ?? undefined);
    const receivablesIn = invoices.filter((invoice) => invoice.direction === "receivable").map(toReceivableIn);
    const allocations = book ? receivableViews(book, receivablesIn) : new Map<string, ReceivableView>();
    const appliedPayments = book ? paymentsByReceivable(book) : new Map<string, PaymentIn[]>();
    const counterpartiesById = new Map(counterparties.map((counterparty) => [counterparty.id, counterparty]));
    const invoicesById = new Map(invoices.map((invoice) => [invoice.id, invoice]));

    // Every invoice's decision, without its payment's track: what the filters, counts and rows read. The rows shown get
    // their track below, from the payments read for them alone.
    const decided = new Map(invoices.map((invoice) => [invoice.id, invoiceDecision(invoice, counterpartiesById.get(invoice.counterparty_id), entries, { network, deciding, verdicts, asOf, allocations })]));
    const listRowOf = (invoice: InvoiceRow): ListRow => rowOf(invoice, decided.get(invoice.id) as Decision);
    // A search keeps what it finds (I09): by id, invoice number, purchase order, counterparty, amount or a payment applied.
    const matches = (invoice: InvoiceRow) => {
      if (!search) return true;
      const owed = allocations.get(invoice.id);
      return invoiceMatch(search, invoice, { outstanding: owed ? toMicros(owed.outstanding) : undefined, payments: appliedPayments.get(invoice.id) }) !== null;
    };
    const payableRows = invoices.filter((invoice) => invoice.direction === "payable").map(listRowOf);
    const receivableRows = invoices.filter((invoice) => invoice.direction === "receivable").map(listRowOf);
    const foundPayables = search ? payableRows.filter((row) => matches(invoicesById.get(row.id) as InvoiceRow)) : payableRows;
    const foundReceivables = search ? receivableRows.filter((row) => matches(invoicesById.get(row.id) as InvoiceRow)) : receivableRows;
    // Money received on Arc not applied in full, with suggestions; a search keeps the payments it finds.
    const toApply = book?.available ? applyPaymentsView(book, receivablesIn, counterparties.map(({ id, name, address }) => ({ id, name, address })), { query: search }) : [];

    const billCounts = countBills(foundPayables, today, inAWeek);
    const receivableCounts = countReceivables(foundReceivables, today);
    const view: BillsView = resolveBillsView(query, {
      directionOf: (id) => {
        const direction = invoicesById.get(id)?.direction;
        return direction === "payable" || direction === "receivable" ? direction : null;
      },
      homeOf: (id) => {
        const invoice = invoicesById.get(id);
        return invoice ? homeOf(invoice, listRowOf(invoice), today, inAWeek) : null;
      },
      billCounts,
      receivableCounts,
      searchHits: { payables: foundPayables.length, receivables: foundReceivables.length + toApply.length },
    });

    // The list the tab shows: its filter, its order, and the page holding an open bill when no page was asked.
    const listed: ListRow[] =
      view.tab === "bills"
        ? sortRows(foundPayables.filter((row) => billFilterMatches(view.filter as BillFilter, row, today, inAWeek)), view.sort)
        : view.tab === "receivables"
          ? sortRows(foundReceivables.filter((row) => receivableFilterMatches(view.filter as ReceivableFilter, row, today)), view.sort)
          : [];
    const openAt = view.open && raw.page === undefined ? listed.findIndex((row) => row.id === view.open) : -1;
    const page = pageOf(listed, openAt >= 0 ? Math.floor(openAt / PAGE_SIZE) + 1 : view.page);
    // The cards opened from here: the rows on the page, and a bill the address opens wherever it is.
    const detailIds = [...new Set([...page.rows.map((row) => row.id), ...(view.open ? [view.open] : [])])];
    const detailInvoices = detailIds.map((id) => invoicesById.get(id)).filter((invoice): invoice is InvoiceRow => invoice !== undefined);

    // A payable waiting for a person: the purchase order and goods receipt on file, and what a person added since
    // the agent's decision. Its row says what it needs; its card lets an owner or admin add it, and opens it in
    // Approvals (complete held invoice).
    const waiting = new Map(
      invoices
        .filter((invoice) => invoice.direction === "payable" && WAITING_STATUSES.has(invoice.status))
        .map((invoice) => {
          const onFile = {
            poReference: invoice.po_reference ?? null,
            goodsReceived: invoice.goods_received === true,
            // A counterparty paid without purchase orders is never asked for one (three-way match design M2).
            purchaseOrderRequired: counterpartiesById.get(invoice.counterparty_id)?.purchase_order_required !== false,
          };
          return [invoice.id, { onFile, added: addedSince(recordedFacts(latestDecision(entries, invoice.id)), onFile) }] as const;
        })
    );
    // What the agent asked each waiting bill's vendor for, or would in shadow, and what the vendor sent (document requests
    // ER3, ER4, ER6), for the cards opened from here. Best effort: unread, the cards show none, as before migration 0142.
    const documentRequestsRead = readDocumentRequests(detailInvoices.filter((invoice) => waiting.has(invoice.id)).map((invoice) => invoice.id)).catch((error: unknown) => {
      console.error("invoices: document requests not read", error instanceof Error ? error.message : error);
      return new Map<string, DocumentRequestView>();
    });
    // Whether an owner or admin may attach the vendor's document, and how it is checked (document checks DK11). Best
    // effort, read once: unread, no card offers it.
    const documentChecksRead =
      waiting.size > 0
        ? readDocumentChecksStatus(db())
            .then(documentChecksMode)
            .catch((error: unknown) => {
              console.error("invoices: document checks not read", error instanceof Error ? error.message : error);
              return null;
            })
        : Promise.resolve(null);
    const sortAsked = query.sort;
    const slugHref = (path: string) => orgHref(slug, path);
    const here = viewHref(slugHref, view, sortAsked);
    // The customers, as the New deal form offers them; and the currencies a deal may be in.
    const customers = counterparties
      .filter((counterparty) => counterparty.role === "client")
      .map(({ id, name }) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
    const dealCurrencies = ["USDC", "EURC", ...(billCurrencyOf(verdicts.shadow) ? [billCurrencyOf(verdicts.shadow) as string] : [])];

    // The cards shown, what the bills waiting need, and the tab shown are read from here, at once. Only the receipts wait
    // on another of these reads: the payments, which say whether a card offers one (bills page parallel reads R3).
    // Where each payable shown is in its payment, from its payment intent, the entries about it and the bill (settlement
    // lifecycle L7, L8). Read only with a payable to show. Best effort: a read that fails is logged and the cards show no track.
    const paymentsRead = detailInvoices.some((invoice) => invoice.direction === "payable")
      ? readInvoicePayments(db()).catch((error: unknown) => {
          console.error("invoices: payment intents not read", error instanceof Error ? error.message : error);
          return new Map<string, PaymentRecord>();
        })
      : Promise.resolve(new Map<string, PaymentRecord>());
    // The FX variance of each paid bill shown that was converted at a rate (currency provenance M6, M9), as the hourly
    // rates job recorded it, or unknown with why. Reads only: nothing is written while the page renders. Best effort: a
    // read that fails shows the cards without it.
    const convertedPaid = detailInvoices
      .filter((invoice) => invoice.direction === "payable" && invoice.status === "paid" && invoice.original_currency && invoice.original_currency !== "USD")
      .map((invoice) => invoice.id);
    const variancesRead =
      convertedPaid.length > 0
        ? readFxVarianceState(db(), { invoiceIds: convertedPaid })
            .then((read) =>
              read.available
                ? { recorded: new Map(read.recorded.map((row) => [row.invoiceId, row])), unknown: new Map(read.unknown.map((row) => [row.invoiceId, row])) }
                : undefined
            )
            .catch((error: unknown) => {
              console.error("invoices: FX variances not read", error instanceof Error ? error.message : error);
              return undefined;
            })
        : Promise.resolve(undefined);
    // An open receivable in a live workspace offers a pay link for its client (receivables on Arc §2);
    // a sandbox has no real wallet to be paid into (R4).
    const payLinkable = new Set(
      canWrite && access.membership.mode === "live"
        ? detailInvoices.filter((invoice) => invoice.direction === "receivable" && (invoice.status === "pending" || invoice.status === "matched")).map((invoice) => invoice.id)
        : []
    );
    // Its link, kept so it can be copied again, and the agent's reminders to the client (collections R1, R2). Best effort.
    const linkStatesRead = payLinkStates([...payLinkable]).catch((error: unknown) => {
      console.error("invoices: pay links not read", error instanceof Error ? error.message : error);
      return new Map<string, PayLinkState>();
    });
    // Each receivable's next step from its customer's context, and the tab's Collections panel (collections context C8):
    // on the Receivables tab, and for a receivable opened on any tab. Best effort: a read that fails leaves both out.
    const receivableDetails = detailInvoices.filter((invoice) => invoice.direction === "receivable").map((invoice) => invoice.id);
    const collectionsRead: Promise<CollectionsView | null> =
      view.tab === "receivables" || receivableDetails.length > 0
        ? readCollections({
            orgName: access.membership.name,
            network,
            origin: publicOrigin(),
            now: asOf,
            invoices,
            billingEmails: new Map(counterparties.map((counterparty) => [counterparty.id, counterparty.notice_email ?? null])),
            owed: (invoice) => {
              const allocation = allocations.get(invoice.id);
              return { owed: stillOwed(invoice as InvoiceRow, book?.rows ?? []), received: allocation ? allocation.paid : 0 };
            },
            members: memberList().catch(() => null),
            focus: receivableDetails,
            href: (invoiceId) => viewHref((path) => orgHref(slug, path), view, query.sort)({ open: invoiceId }),
            linkStates: (ids) => (access.membership.mode === "live" ? payLinkStates(ids) : Promise.resolve(new Map<string, PayLinkState>())),
          }).catch((error: unknown) => {
            console.error("invoices: collections not read", error instanceof Error ? error.message : error);
            return null;
          })
        : Promise.resolve(null);
    // Each bill waiting for a person: its priority, the day it must be decided by, and who can act (deal cash readiness
    // E1-E3). The members are read once, only while a bill waits, and best effort: a list that fails leaves the rows as before.
    const waitingMembersRead =
      waiting.size > 0
        ? memberList().catch((error: unknown) => {
            console.error("invoices: members not read", error instanceof Error ? error.message : error);
            return null;
          })
        : Promise.resolve(null);
    // Whoever a first payment's address leaves out of approving it, where payments are real and one approval pays it
    // (new payee check N4), as the Approvals card names them: read once, best effort, only while a bill waits. Above the
    // figure for two approvals, two different people approve it, whoever they are.
    const firstPaymentsRead = waitingMembersRead.then((members) =>
      members && chainModes().mode === "live"
        ? Promise.all([
            readTwoApprovalsAbove(db()),
            loadNewPayeeFacts(db(), [...new Set(invoices.filter((invoice) => waiting.has(invoice.id)).map((invoice) => invoice.counterparty_id))]),
          ]).catch((error: unknown) => {
            console.error("invoices: first payments not read", error instanceof Error ? error.message : error);
            return null;
          })
        : null
    );
    // Who captured each draft sent for review, by email (invoice capture C5): read only with a draft to show.
    const capturersRead = captured.available && captured.drafts.length > 0 ? memberList().catch(() => []) : Promise.resolve([]);
    // Each card's decision with its payment's track, and the receipts the cards offer: a paid payable with a transaction on
    // chain offers its receipt to an owner or admin (payment receipts P6). Started last, with the tab below, so nothing
    // that may throw runs between them and the wait for them all.
    const cardsRead = Promise.all([paymentsRead, variancesRead]).then(async ([payments, variances]) => {
      // The entries answer in one request, newest first: one cut at its limit may hold no entry for an older payable.
      const settlements = settlementsByBill({ payments: payments.values(), invoices: detailInvoices.filter((invoice) => invoice.direction === "payable"), entries, entriesComplete: !ledgerReadMayBeCut(entries), now: asOf });
      const decisionOf = (invoice: InvoiceRow) =>
        invoiceDecision(invoice, counterpartiesById.get(invoice.counterparty_id), entries, { network, deciding, verdicts, settlements, asOf, allocations, variances });
      const shownDecisions = new Map(detailInvoices.map((invoice) => [invoice.id, decisionOf(invoice)]));
      const shareable = canWrite
        ? new Set(
            detailInvoices
              .filter((invoice) => invoice.direction === "payable" && receiptShareable(invoice, shownDecisions.get(invoice.id) as Decision))
              .map((invoice) => invoice.id)
          )
        : new Set<string>();
      return { shownDecisions, shareable, shared: await sharedReceipts([...shareable]) };
    });
    // The tab shown, and only it, is read and built (B5), beside the cards: all of it but its list, which the cards make.
    const tabRead = (async (): Promise<TabParts> => {
      if (view.tab === "bills") {
        // Read at once, each best effort: the bills worth paying early for a discount (early-payment offers E1, E2; none
        // before 0125), requests for more time on bills held for cash (term requests X1; none before 0128), and vendors'
        // payment status links not stopped (supplier status V1, V6; none before 0131), with who made each. A read that
        // fails hides only its part.
        const supplierLinksRead = listSupplierLinks(db(), asOf).catch((error: unknown) => {
          console.error("invoices: supplier status links not read", error instanceof Error ? error.message : error);
          return null;
        });
        const [offers, terms, supplierLinks, linkMakers] = await Promise.all([
          offersView().catch((error: unknown) => {
            console.error("invoices: early-payment offers not read", error instanceof Error ? error.message : error);
            return null;
          }),
          termRequestsView().catch((error: unknown) => {
            console.error("invoices: term requests not read", error instanceof Error ? error.message : error);
            return null;
          }),
          supplierLinksRead,
          supplierLinksRead.then((links) =>
            links?.available && links.links.length > 0
              ? memberList()
                  .then((list) => new Map(list.map((member) => [member.userId, member.email])))
                  .catch(() => null)
              : null
          ),
        ]);
        const supplierLinkList = supplierLinks?.available ? supplierLinks.links : [];
        const suppliers = counterparties
          .filter((counterparty) => counterparty.role === "vendor")
          .map(({ id, name }) => ({ id, name }))
          .sort((a, b) => a.name.localeCompare(b.name));
        const supplierStatus = supplierLinks ? (
          <SupplierStatusLinks
            orgSlug={slug}
            suppliers={suppliers}
            links={supplierLinkRows(supplierLinkList, new Map(counterparties.map((counterparty) => [counterparty.id, counterparty.name])), linkMakers)}
            canWrite={canWrite}
            available={supplierLinks.available}
          />
        ) : null;
        return {
          bills: {
            above:
              offers || terms ? (
                <>
                  {offers && <EarlyPaymentOffers orgSlug={slug} view={offers} canOffer={canWrite} />}
                  {terms && <TermRequests orgSlug={slug} view={terms} canWrite={canWrite} />}
                </>
              ) : undefined,
            below:
              schedules.length > 0 || supplierStatus ? (
                <>
                  {schedules.length > 0 && <RecurringSummary schedules={schedules} orgSlug={slug} canWrite={canWrite} />}
                  {supplierStatus}
                </>
              ) : undefined,
          },
        };
      } else if (view.tab === "plan") {
        // Which bill first, when the cash cannot cover every bill due soon (order design O1), and who set that order: read
        // beside the plan, best effort, as the plan is.
        const priorityRead = readPriorityView(db(), new Date(asOf)).catch((error: unknown) => {
          console.error("invoices: cash priority not read", error instanceof Error ? error.message : error);
          return null;
        });
        const setByRead = priorityRead.then((priority) =>
          priority?.setBy !== null && priority?.setBy !== undefined
            ? memberList()
                .then((list) => list.find((member) => member.userId === priority.setBy)?.email ?? "a member")
                .catch(() => "a member")
            : null
        );
        // The next 14 days of payments, in the order the cash allows (payment plan design P1), from the invoices and
        // counterparties read above, over every open bill. Best effort: a plan that cannot be read says so, and nothing else changes.
        const paymentPlan = await readPaymentPlan({
          invoices,
          counterparties,
          // Deal lines not invoiced yet, listed apart from the plan's balances (deal schedule D14).
          planned: Array.isArray(deals) ? plannedLinesOf(deals) : deals === "not_ready" ? [] : null,
          // A part-paid receivable, a released deal line among them, is expected for what is still owed (allocations L11).
          owed: new Map(invoices.filter((invoice) => invoice.direction === "receivable").map((invoice) => [invoice.id, stillOwed(invoice, book?.rows ?? [])] as const)),
        }).catch((error: unknown) => {
          console.error("invoices: payment plan not read", error instanceof Error ? error.message : error);
          return null;
        });
        const paymentOutcomes = planOutcomes({ now: asOf, invoices, entries });
        // Whoever entered a bill approves its day only as the workspace's only approver (payment plan P10); asked only then.
        const soleApprover =
          canDecide && paymentPlan?.lines.some((line) => line.move !== null && line.createdBy === access.user.id) ? await isSoleApprover(access.user.id) : false;
        const [priority, setByEmail] = await Promise.all([priorityRead, setByRead]);
        return {
          plan: (
            <>
              {priority && (
                <CashPriorityOrder
                  key={`${priority.fingerprint}:${priority.setAt}`}
                  orgSlug={slug}
                  fingerprint={priority.fingerprint}
                  basedOn={priority.setAt}
                  available={priority.available}
                  bills={priority.bills.map((bill) => ({
                    id: bill.id,
                    payee: bill.payee,
                    amount: bill.amount,
                    due: utcDay(`${bill.dueOn}T12:00:00Z`),
                    // Under a person's order the agent's reasons are its earlier notes, which may not match the order now.
                    reason: bill.reason && priority.setBy ? `The agent's earlier note: ${bill.reason}` : bill.reason,
                  }))}
                  setLabel={`Set by ${setByEmail ?? "the agent"} on ${utcDay(priority.setAt)}`}
                  policyFirst={priority.policyFirst}
                  canSet={canDecide}
                />
              )}
              <PaymentPlanSection plan={paymentPlan} outcomes={paymentOutcomes} orgSlug={slug} canDecide={canDecide} viewerId={access.user.id} soleApprover={soleApprover} />
            </>
          ),
        };
      } else {
        // Customer statements (customer portal P8, P9): the links not stopped, and what customers said, each with its next
        // step, with the members who made a link or answered; the pay links the requests ask for; and the agent's discounts
        // for customers who pay early (customer discounts C1; none before 0129). Read beside the CRMs' deals below, each
        // best effort: a read that fails hides only its part.
        const portalLinksRead = listPortalLinks(db(), asOf).catch((error: unknown) => {
          console.error("invoices: statement links not read", error instanceof Error ? error.message : error);
          return null;
        });
        const membersRead = portalLinksRead.then((portalLinks) => {
          const needMembers = (portalLinks?.available ? portalLinks.links : []).length > 0 || openRequests.some((request) => request.messages.some((message) => message.author === "business"));
          return needMembers
            ? memberList()
                .then((list) => new Map(list.map((member) => [member.userId, member.email])))
                .catch(() => null)
            : null;
        });
        // The pay links the statements show, for the requests asking for one.
        const askedPayLink = openRequests.filter((request) => request.kind === "pay_link").map((request) => request.invoiceId);
        const askedLinksRead =
          askedPayLink.length > 0 && access.membership.mode === "live"
            ? payLinkStates([...new Set(askedPayLink)]).catch(() => new Map<string, PayLinkState>())
            : Promise.resolve(new Map<string, PayLinkState>());
        const discountsRead = customerOffersView().catch((error: unknown) => {
          console.error("invoices: customer discounts not read", error instanceof Error ? error.message : error);
          return null;
        });
        // A CRM's deal picked to plan: the New deal form filled in from it (HubSpot connector H11, Pipedrive connector P9).
        // Read again on confirm. One planned already, right after its Plan collections or from an old link, shows the deal
        // it became instead.
        const crmPlans = await Promise.all(
          (
            [
              ["hubspot", fromHubSpot, view.hubspot],
              ["pipedrive", fromPipedrive, view.pipedrive ?? null],
              ["zohocrm", fromZohoCrm, view.zohocrm ?? null],
            ] as const
          ).map(async ([provider, from, asked]) => {
            const plan = from.state === "list" ? crmPlanState(asked, from.won) : null;
            const prefill: CrmPrefillRead | null =
              plan?.kind === "form" && canWrite && Array.isArray(deals)
                ? await crmPrefillFor({ rowId: plan.rowId, customers, workspace: { shadowOn: verdicts.shadow !== null }, today }).catch((error: unknown): CrmPrefillRead => {
                    console.error("invoices: a CRM deal was not read to plan", provider, error instanceof Error ? error.message : error);
                    return { ok: false, message: "That deal could not be read. Reload the page in a moment." };
                  })
                : null;
            return { provider, from, plan, prefill };
          })
        );
        /** A CRM's part of Deals: its deal being planned, or planned already, and its list. */
        const crmSection = ({ provider, from, plan, prefill }: (typeof crmPlans)[number]) =>
          from.state === "list" ? (
            <Fragment key={provider}>
              {plan?.kind === "planned" && (
                <div id={`plan-from-${provider}`} className="scroll-mt-6">
                  <PlannedFromCrm rowId={plan.rowId} title={plan.title} cancelled={plan.cancelled} dealHref={orgHref(slug, `/invoices/deals/${plan.dealId}`)} />
                </div>
              )}
              {prefill && (
                <div id={`plan-from-${provider}`} className="scroll-mt-6">
                  {prefill.ok ? (
                    <IntakeFold label={`Plan collections: ${prefill.name}`} meta={`from ${prefill.label}: pick how it is billed, check the rest, and confirm`} defaultOpen>
                      <PlanFromCrmForm rowId={prefill.rowId}>
                        <DealForm
                          orgSlug={slug}
                          customers={customers}
                          currencies={dealCurrencies.includes(prefill.prefill.currency) ? dealCurrencies : [...dealCurrencies, prefill.prefill.currency]}
                          idempotencyKey={randomUUID()}
                          today={today}
                          prefill={{ crmRowId: prefill.rowId, label: prefill.label, ...prefill.prefill }}
                        />
                      </PlanFromCrmForm>
                    </IntakeFold>
                  ) : (
                    <Callout tone="held" className="mb-6">
                      {prefill.message}
                    </Callout>
                  )}
                </div>
              )}
              <CrmDeals
                provider={provider satisfies CrmListProvider}
                orgSlug={slug}
                organisation={from.organisation}
                won={from.won}
                open={from.open}
                emails={from.emails}
                canWrite={canWrite}
              />
            </Fragment>
          ) : null;
        const crmSections = crmPlans.filter((part) => part.from.state === "list");
        const [portalLinks, members, askedLinks, discounts, collections] = await Promise.all([portalLinksRead, membersRead, askedLinksRead, discountsRead, collectionsRead]);
        const linkList: PortalLink[] = portalLinks?.available ? portalLinks.links : [];
        const customerItems = fromCustomerItems({
          requests: openRequests,
          invoices: new Map(
            invoices
              .filter((invoice) => invoice.direction === "receivable")
              .map((invoice) => [
                invoice.id,
                { id: invoice.id, counterpartyName: invoice.counterparty_name, amount: Number(invoice.amount), currency: invoice.currency ?? "USDC", status: invoice.status, dueDate: invoice.due_date, memo: invoice.memo },
              ])
          ),
          owedOf: (invoiceId) => {
            const invoice = invoicesById.get(invoiceId);
            return invoice ? stillOwed(invoice, book?.rows ?? []) : 0;
          },
          payLinked: new Set([...askedLinks.entries()].filter(([, state]) => state.url !== null).map(([invoiceId]) => invoiceId)),
          sandbox: access.membership.mode !== "live",
          today: todayOf(asOf),
          members,
          invoiceHref: (invoiceId) => here({ open: invoiceId }),
        });
        const statementLinks = statementLinkRows(linkList, new Map(counterparties.map((counterparty) => [counterparty.id, counterparty.name])), members);
        return {
          receivables: {
            above: (
              <>
                {collections && <CollectionsPanel panel={collections.panel} available={collections.available} />}
                {discounts && <CustomerDiscounts orgSlug={slug} view={discounts} canWrite={canWrite} />}
                <FromCustomers orgSlug={slug} items={customerItems} canWrite={canReconcile} />
                {/* Before migration 0103 runs, receivables show as before, and say applying payments waits for it (allocations L11). */}
                {book && !book.available && receivableRows.length > 0 && <p className="text-xs text-ink-3">Applying payments is not set up on this deployment yet.</p>}
                {toApply.length > 0 && receivableRows.length > 0 && <ApplyPayments orgSlug={slug} network={network} payments={toApply} canWrite={canReconcile} />}
              </>
            ),
            below: (
              <div className="space-y-10 pt-6">
                <StatementLinks orgSlug={slug} customers={customers} links={statementLinks} canWrite={canWrite} available={portalLinks?.available ?? false} />
                <DealsSection
                  deals={deals}
                  costs={dealCosts}
                  orgSlug={slug}
                  today={today}
                  collected={dealsCollected}
                  fromCrm={crmSections.length > 0 ? <>{crmSections.map(crmSection)}</> : undefined}
                />
                {/* What partners earn on the money these deals bring in (commissions C10). */}
                <CommissionsLink href={orgHref(slug, "/invoices/commissions")} />
              </div>
            ),
          },
        };
      }
    })();
    const [{ shownDecisions, shareable, shared }, linkStates, collections, members, firstPayments, capturers, tabParts, documentRequests, documentChecks, walrusRecords] = await Promise.all([
      cardsRead,
      linkStatesRead,
      collectionsRead,
      waitingMembersRead,
      firstPaymentsRead,
      capturersRead,
      tabRead,
      documentRequestsRead,
      documentChecksRead,
      // The bills' records on Walrus, where the workspace stores them (Walrus records WR7); best effort, none before 0151.
      walrusRecordsOf(detailInvoices.filter((invoice) => invoice.direction === "payable").map((invoice) => invoice.id)),
    ]);
    // A footer with the bill's records on Walrus under it, once one is stored: a waiting bill's invoice record shows too.
    const withWalrus = (decision: Decision, footer: ReactNode) => {
      const onWalrus = walrusRecords.get(decision.id);
      if (!onWalrus) return footer ?? undefined;
      return (
        <div className="flex w-full min-w-0 flex-col gap-2">
          {footer}
          <WalrusRecordLinks records={onWalrus} />
        </div>
      );
    };
    const receiptFor = (decision: Decision) =>
      withWalrus(decision, shareable.has(decision.id) ? <ReceiptControl orgSlug={slug} invoiceId={decision.id} shared={shared.has(decision.id)} /> : null);
    const dealContext = (decision: Decision) => {
      const link = dealLinks.get(decision.id);
      return link ? `Deal · ${link.title} · ${link.line}` : undefined;
    };
    const payLinkFor = (decision: Decision) => {
      const invoice = invoicesById.get(decision.id);
      if (!payLinkable.has(decision.id) || !invoice) return undefined;
      const client = counterpartiesById.get(invoice.counterparty_id);
      return (
        <PayLinkControl
          network={network}
          orgSlug={slug}
          invoiceId={decision.id}
          view={linkStates.get(decision.id) ?? null}
          dueDate={invoice.due_date}
          client={{ id: invoice.counterparty_id, name: invoice.counterparty_name, hasEmail: Boolean(client?.notice_email) }}
        />
      );
    };

    // A receivable's payments applied, above its pay link (allocations L11): what was received, what is owed, and Reverse.
    const appliedAndPayLink = (decision: Decision) => {
      const allocation = allocations.get(decision.id);
      const invoice = invoicesById.get(decision.id);
      const link = payLinkFor(decision);
      if (!allocation || allocation.lines.length === 0 || !invoice) return link;
      const lines = (
        <AllocationLines orgSlug={slug} network={network} view={allocation} label={receivableLabel({ memo: invoice.memo, dueDate: invoice.due_date })} canWrite={canReconcile} />
      );
      return link ? (
        <div className="space-y-4">
          {lines}
          <div className="border-t border-line pt-4">{link}</div>
        </div>
      ) : (
        lines
      );
    };
    // A receivable made from a deal line opens its deal, above its payments applied and its pay link.
    const receivableFooter = (decision: Decision) => {
      const next = collections?.views.get(decision.id);
      const rest = dealAndPayments(decision);
      if (!next) return rest;
      return (
        <div className="space-y-4">
          <NextAction orgSlug={slug} view={next} canWrite={canWrite} rulesAvailable={collections?.available ?? false} />
          {rest && <div className="border-t border-line pt-4">{rest}</div>}
        </div>
      );
    };
    const dealAndPayments = (decision: Decision) => {
      const link = dealLinks.get(decision.id);
      const below = appliedAndPayLink(decision);
      if (!link) return below;
      return (
        <div className="space-y-3">
          <p className="flex flex-wrap items-center gap-x-2 text-[0.8125rem] text-ink-2">
            <Handshake aria-hidden className="size-4 text-agent" />
            <span>
              {link.line} of the deal {link.title}
              {link.index > 0 ? `, line ${link.index} of ${link.count}` : ""}.
            </span>
            <Button asChild variant="link" className="text-[0.8125rem]">
              <Link href={orgHref(slug, `/invoices/deals/${link.dealId}`)}>Open the deal</Link>
            </Button>
          </p>
          {below}
        </div>
      );
    };
    // What the customer said on its statement, as its word: never as a payment (customer portal P8).
    const owedNote = (decision: Decision): string | null => {
      const allocation = allocations.get(decision.id);
      const said = customerNote(saidBy.get(decision.id) ?? []);
      if (!allocation || allocation.state !== "part_paid") return said;
      const money = (value: number) => `${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 })} ${allocation.currency}`;
      return [`Part paid · ${money(allocation.outstanding)} still owed`, said].filter(Boolean).join(" · ");
    };

    const leftOutOf = (invoice: InvoiceRow) => {
      if (!firstPayments) return [];
      const [above, facts] = firstPayments;
      if (needsTwoApprovals({ amount: Number(invoice.amount), currency: invoice.currency === "EURC" ? "EURC" : "USDC", usdcValue: null }, above)) return [];
      return membersLeftOut(firstPaymentFrom(facts, { id: invoice.counterparty_id, address: counterpartiesById.get(invoice.counterparty_id)?.address ?? null }));
    };
    const exceptionOf = (invoice: InvoiceRow) =>
      members && waiting.has(invoice.id)
        ? exceptionFacts(
            {
              dueDate: invoice.due_date,
              discount: invoiceDiscount(invoice),
              lateFee: invoiceLateFee(invoice),
              currency: invoice.currency ?? "USDC",
              createdBy: invoice.created_by ?? null,
              leftOut: leftOutOf(invoice),
            },
            members,
            today
          )
        : null;
    const ruleOf = (decision: Decision) => decision.guardrail?.rule ?? (decision.heldForCash ? CASH_SHORTFALL : decision.heldForVerdict ? SHADOW_VERDICT : null);
    const needsYouFor = (decision: Decision) => {
      const invoice = invoicesById.get(decision.id);
      const facts = waiting.get(decision.id);
      if (!invoice || !facts) return receiptFor(decision);
      return withWalrus(
        decision,
        <WaitingPayableAction
          orgSlug={slug}
          invoice={{ id: invoice.id, counterpartyName: invoice.counterparty_name, counterpartyId: invoice.counterparty_id, status: invoice.status, ...facts.onFile }}
          added={facts.added}
          // A transfer recorded against it is approved in Approvals, never completed here (R3).
          canAddDetails={canWrite && invoice.tx_ref === null}
          canDecide={canDecide}
          rule={ruleOf(decision)}
          canFix={canWrite}
          documentRequest={documentRequests.get(invoice.id)}
          documentChecks={documentChecks}
        />
      );
    };
    // The verdict first: a payment held for it asks for nothing else; any other card keeps its own footer below it.
    const withVerdict =
      (footerFor?: (decision: Decision) => ReactNode) =>
      function verdictFirst(decision: Decision): ReactNode {
        const footer = footerFor?.(decision);
        if (!decision.verdict) return footer;
        const verdict = <VerdictControl orgSlug={slug} view={decision.verdict} />;
        if (decision.verdict.heldForVerdict && decision.verdict.open) return verdict;
        return footer ? (
          <div className="space-y-3">
            {verdict}
            {footer}
          </div>
        ) : (
          verdict
        );
      };
    // A payable's card keeps the footer it always had: its verdict, then what a waiting bill needs or its receipt.
    const payableFooter = withVerdict(needsYouFor);

    // Each card shown, in the detail panel (B7): the decision card, with its footer, as it always was.
    const details: Record<string, PanelContent> = Object.fromEntries(
      detailInvoices.map((invoice) => {
        const decision = shownDecisions.get(invoice.id) as Decision;
        const footer = invoice.direction === "payable" ? payableFooter(decision) : receivableFooter(decision);
        return [invoice.id, { title: `${decision.action} ${decision.subject}`, node: <DecisionCard decision={decision} orgSlug={slug} footerAction={footer} /> }];
      })
    );

    const pageItems: Page<BillRowItem> = {
      ...page,
      rows: page.rows.map((row) => {
        const invoice = invoicesById.get(row.id) as InvoiceRow;
        const decision = shownDecisions.get(row.id) as Decision;
        return billRowItem({
          invoice,
          decision,
          row,
          today,
          inAWeek,
          waiting: waiting.get(row.id),
          rule: ruleOf(decision),
          canWrite: canWrite && invoice.tx_ref === null,
          canDecide,
          owedNote: owedNote(decision),
          dealContext: dealContext(decision),
          link: linkStates.get(row.id),
          justAdded: view.sort === "added" && Boolean(invoice.created_at) && asOf - Date.parse(invoice.created_at as string) < JUST_ADDED_MS,
          exception: exceptionOf(invoice),
          href: here({ open: row.id }),
        });
      }),
    };
    const listOf = (tab: "bills" | "receivables"): ListData =>
      listData({
        tab,
        view,
        sortAsked,
        filterAsked: query.filter !== null,
        page: pageItems,
        counts: tab === "bills" ? billCounts : receivableCounts,
        slugHref,
        canWrite,
        totals: { payables: payableRows.length, receivables: receivableRows.length },
        otherMatches: tab === "bills" ? foundReceivables.length : foundPayables.length,
      });

    // The figures above the tabs count every bill and receivable, whatever the tab, filter or search shows (B10).
    const summary = summaryData({ payableRows, receivableRows, invoicesById, today, inAWeek, owedOf: (invoice) => stillOwed(invoice, book?.rows ?? []), slugHref });

    // What waits for a person to review, each opening its existing review (B11).
    const waitingItems: WaitingItem[] = [];
    const reviews: Partial<Record<ReviewPanel, PanelContent>> = {};
    for (const [provider, review] of [
      ["xero", fromXero],
      ["quickbooks", fromQuickBooks],
      ["zohobooks", fromZohoBooks],
    ] as const) {
      if (review.state !== "list") continue;
      const changed = review.closed.length + review.partlyPaid.length;
      if (review.items.length === 0 && changed === 0) continue;
      const label = PROVIDER_LABELS[provider];
      waitingItems.push({ key: provider, review: provider, label: review.items.length > 0 ? `${review.items.length} from ${label}` : `${changed} changed in ${label}` });
      reviews[provider] = {
        title: `From ${label}`,
        node: (
          <AccountingBillsReview
            provider={provider}
            orgSlug={slug}
            connectionId={review.connectionId}
            organisation={review.organisation}
            items={review.items}
            closed={review.closed}
            partlyPaidSince={review.partlyPaid}
            canAdd={canWrite}
          />
        ),
      };
    }
    for (const booking of toBook) {
      if (booking.state !== "list" || (booking.toReview.length === 0 && booking.done.length === 0)) continue;
      const key = `book-${booking.provider}` as ReviewPanel;
      if (booking.toReview.length > 0) waitingItems.push({ key, review: key, label: `${booking.toReview.length} to book in ${PROVIDER_LABELS[booking.provider]}` });
      reviews[key] = {
        title: `To book in ${PROVIDER_LABELS[booking.provider]}`,
        node: (
          <AccountingBookings
            provider={booking.provider}
            orgSlug={slug}
            connectionId={booking.connectionId}
            organisation={booking.organisation}
            scopeMissing={booking.scopeMissing}
            accountChosen={booking.accountChosen}
            toReview={booking.toReview}
            done={booking.done}
            canBook={canBook}
          />
        ),
      };
    }
    // The review list (email invoices E7; Google Drive intake GD8): named in Waiting for review when something waits.
    // With a Google Drive folder to check, its panel is there for whoever adds invoices even when nothing waits, so the
    // link in Slack's message (`review=email`) still opens it, with Check Google Drive now (GD7, GD16); and the line
    // offers it quietly ("Check Google Drive"), so a person who just dropped a file in finds the button on this page.
    const folderToCheck = canWrite ? driveCheck : null;
    if (emailed.length > 0 || folderToCheck) {
      const sources = emailed.map((email) => email.source);
      if (emailed.length > 0) waitingItems.push({ key: "email", review: "email", label: reviewCountLabel(sources) });
      else waitingItems.push({ key: "email", review: "email", label: "Check Google Drive", quiet: true });
      reviews.email = {
        title: reviewListTitle(sources, folderToCheck !== null),
        node: (
          <InboxEmails
            orgSlug={slug}
            emails={emailed}
            canAdd={canWrite}
            counterparties={counterparties.map(({ id, name, role }) => ({ id, name, role }))}
            driveCheck={folderToCheck}
          />
        ),
      };
    }
    if (captured.available && captured.drafts.length > 0) {
      // A payee's invoice is named by its payee (payee invoice link P5).
      const payees = captured.drafts.filter((draft) => draft.source === "payee_link").map((draft) => draft.counterpartyName ?? draft.fields.supplierName ?? "a payee");
      waitingItems.push({ key: "captured", review: "captured", label: capturedCountLabel(captured.drafts.length, captured.more, payees) });
      reviews.captured = {
        title: capturedTitle(captured.drafts.map((draft) => draft.source)),
        node: (
          <CapturedDrafts
            orgSlug={slug}
            drafts={captured.drafts}
            canAdd={canWrite}
            counterparties={counterparties.map(({ id, name, role }) => ({ id, name, role }))}
            members={Object.fromEntries(capturers.map((member) => [member.userId, member.email]))}
          />
        ),
      };
    }
    for (const [key, from] of [["hubspot", fromHubSpot], ["pipedrive", fromPipedrive], ["zohocrm", fromZohoCrm]] as const) {
      if (from.state !== "list") continue;
      const toPlan = from.won.filter((row) => row.linkedDeal === null && row.plan.ok).length;
      const changed = from.won.filter((row) => row.changes.length > 0).length;
      const href = orgHref(slug, `${billsHref({ tab: "receivables" })}#from-${key}`);
      if (toPlan > 0) waitingItems.push({ key, href, label: `${toPlan} won ${plural(toPlan, "deal", "deals")} in ${from.label}` });
      else if (changed > 0) waitingItems.push({ key, href, label: `${changed} changed in ${from.label}` });
    }

    if (openRequests.length > 0) {
      waitingItems.push({
        key: "customers",
        href: orgHref(slug, `${billsHref({ tab: "receivables" })}#from-customers`),
        label: `${openRequests.length} from ${plural(openRequests.length, "a customer", "customers")}`,
      });
    }

    // The tab's list is the cards' (B5), with what the tab read and built beside them.
    const tabContent: TabContent = tabParts.bills
      ? { bills: { list: listOf("bills"), ...tabParts.bills } }
      : tabParts.receivables
        ? { receivables: { list: listOf("receivables"), ...tabParts.receivables } }
        : { plan: tabParts.plan };

    const needsYouCount = summary.needsYou.count;
    return (
      <ProductShell network={access.membership.network} day={dashboardStats.day} clockMode={dashboardStats.clockMode} lastCycleAt={dashboardStats.lastCycleAt} chainModes={shellModes()} status={status}>
        <PageHead
          title={sectionTitle("invoices")}
          sub="Your bills, what the agent decided on each, and why."
          right={
            <AgentControls
              orgSlug={slug}
              nextDay={dashboardStats.day + 1}
              headSeq={headEntries[0]?.seq ?? 0}
              clockMode={dashboardStats.clockMode}
              leading={
                canWrite ? (
                  // New ▾: every way to add something, each the form it always was (B13).
                  <NewMenu
                    orgSlug={slug}
                    counterparties={counterparties.map(({ id, name, role }) => ({ id, name, role }))}
                    billCurrency={billCurrencyOf(verdicts.shadow)}
                    importWorkspace={{ shadowOn: verdicts.shadow !== null, shadowCurrency: billCurrencyOf(verdicts.shadow) ?? null, network }}
                    deal={Array.isArray(deals) ? { customers, currencies: dealCurrencies, idempotencyKey: randomUUID(), today } : null}
                    projects={projectOptions}
                  />
                ) : (
                  <p className="max-w-56 text-xs text-ink-3">Only an owner or admin of this workspace can add or import invoices.</p>
                )
              }
            />
          }
        />
        {/* The agent decides within a minute of an event (an invoice added, a payable returned): the page
            re-reads its data every 20 s, and at once on return to the tab, so the decision appears without a reload. */}
        <AutoRefresh intervalMs={20_000} />

        <BillsScreen
          slugHref={slugHref}
          tab={view.tab}
          tabs={[
            { key: "bills", label: "Bills", href: orgHref(slug, billsHref({ tab: "bills" })), count: needsYouCount },
            { key: "plan", label: "Payment plan", href: orgHref(slug, billsHref({ tab: "plan" })) },
            { key: "receivables", label: "Receivables", href: orgHref(slug, billsHref({ tab: "receivables" })) },
          ]}
          summary={summary}
          waiting={waitingItems}
          reviews={reviews}
          details={details}
          {...tabContent}
        />
      </ProductShell>
    );
  });
}
