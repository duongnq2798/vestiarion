import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { readSource } from "@/lib/docs/content";
import { syncErrorWords } from "@/lib/connectors/status";
import { ATTACHMENTS_READ, COMMENTS_READ, REMOTE_LINKS_READ } from "@/lib/jira/map";
import { SURFACE_COMMANDS } from "@/lib/commands/policy";
import { GoLiveError, type GoLiveErrorCode } from "@/lib/platform/go-live";
import { txUrl } from "@/lib/payee-chains";

/**
 * The user guides quote the app: every button, field, heading and message
 * they name is the app's own text (getting-started design G3). Each quoted
 * string is listed here with the source file it comes from, and must appear,
 * character for character, in both the guide and that file, so renaming a
 * button in the app fails this test until the guide says the new name.
 */

type GuideSlug =
  | "guides/try-it"
  | "guides/workspace"
  | "guides/go-live"
  | "guides/shadow-mode"
  | "guides/report"
  | "guides/cash-scenarios"
  | "guides/currencies"
  | "guides/first-payment"
  | "guides/try-a-rule"
  | "guides/where-a-payment-is"
  | "guides/payment-exceptions"
  | "guides/import-bills"
  | "guides/payment-plan"
  | "guides/deals"
  | "guides/projects"
  | "guides/commissions"
  | "guides/pay-a-contractor"
  | "guides/bank-payouts"
  | "guides/early-payment-offers"
  | "guides/customer-discounts"
  | "guides/more-time"
  | "guides/vendor-documents"
  | "guides/walrus-records"
  | "guides/get-paid"
  | "guides/telegram"
  | "guides/slack"
  | "guides/discord"
  | "guides/email-invoices"
  | "guides/invoice-capture"
  | "guides/api-invoices"
  | "guides/api-milestones"
  | "guides/github"
  | "guides/xero"
  | "guides/quickbooks"
  | "guides/zohobooks"
  | "guides/hubspot"
  | "guides/pipedrive"
  | "guides/zohocrm"
  | "guides/asana"
  | "guides/linear"
  | "guides/jira"
  | "guides/google-drive"
  | "guides/audit-export"
  | "guides/evidence"
  | "guides/evidence-and-receipts"
  | "guides/controls"
  | "guides/apply-payments"
  | "guides/customer-portal"
  | "guides/collections"
  | "guides/accountants";

const PANEL = "src/components/GoLivePanel.tsx";
const WALLET_STEPS = "src/components/treasury/WalletTreasurySteps.tsx";
const WALLET_CHOICE = "src/components/treasury/WalletTreasuryChoice.tsx";
const PASSKEY_STEPS = "src/components/treasury/PasskeyTreasurySteps.tsx";
const PASSKEY_LIB = "src/lib/passkey-treasury.ts";
const WALLET_ACTIONS = "src/app/actions/wallet-treasury.ts";
const WALLET_TREASURY = "src/lib/treasury/wallet-treasury.ts";
const WALLET_VERIFY = "src/lib/treasury/verify.ts";
const BROWSER_WALLET = "src/lib/browser-wallet.ts";
const PERSON_PAYMENT = "src/lib/treasury/person-payment.ts";
const GO_LIVE_ACTIONS = "src/app/actions/go-live.ts";
const SAMPLE_PANEL = "src/components/SampleDataPanel.tsx";
const GO_LIVE_LIBRARY = "src/lib/platform/go-live.ts";
const APP_NAV = "src/components/vx/nav.ts";
const PAUSE = "src/components/AgentPauseControl.tsx";
const RUN = "src/components/AgentControlsClient.tsx";
const COUNTERPARTY_FORM = "src/components/intake/CounterpartyIntake.tsx";
const COUNTERPARTIES_PAGE = "src/app/o/[slug]/counterparties/page.tsx";
/** A Counterparties row's profile, address and payout, which the counterparty's page shows too (counterparty page CL1). */
const COUNTERPARTY_DETAILS = "src/components/CounterpartyDetails.tsx";
const INVOICE_FORM = "src/components/intake/InvoiceIntake.tsx";
const INVOICES_PAGE = "src/app/o/[slug]/invoices/page.tsx";
const DOCUMENT_TAB = "src/components/intake/InvoiceDocumentIntake.tsx";
const DOCUMENT_READ = "src/lib/invoice-document/read.ts";
const DOCUMENT_DRAFT = "src/lib/invoice-document/draft.ts";
const DOCUMENT_ACTION = "src/app/actions/invoice-document.ts";
const DOCUMENT_NORMALIZE = "src/lib/invoice-document/normalize.ts";
const GATEWAY_PANEL = "src/components/GatewayPanel.tsx";
const ESCROW_PANEL = "src/components/EscrowPanel.tsx";
const MILESTONE_ESCROW = "src/components/MilestoneEscrow.tsx";
const RECEIPT_CONTROL = "src/components/ReceiptControl.tsx";
const RECEIPT_VIEW = "src/components/receipt/ReceiptView.tsx";
const SCREENING_MATCH = "src/components/intake/ScreeningMatch.tsx";
const PAY_LINK_CONTROL = "src/components/PayLinkControl.tsx";
const PAYMENT_CHECK = "src/components/PaymentCheck.tsx";
const PAY_FREELANCER_FORM = "src/components/intake/PayFreelancerForm.tsx";
const PAY_FREELANCER_LIBRARY = "src/lib/pay-freelancer.ts";
const INTAKE_ACTIONS = "src/app/actions/intake.ts";
const ORCHESTRATOR = "src/lib/agent/orchestrator.ts";
const CONSOLE_PAGE = "src/app/o/[slug]/console/page.tsx";
const DECISION_CARD = "src/components/vx/DecisionCard.tsx";
const PRIMITIVES = "src/components/vx/Primitives.tsx";
const APPROVAL_CARD = "src/components/ApprovalCard.tsx";
const APPROVALS_PAGE = "src/app/o/[slug]/approvals/page.tsx";
/** Approvals' selection, its bar and its one confirmation (docs/superpowers/specs/2026-10-30-approve-many-design.md). */
const APPROVAL_SELECTION = "src/components/approvals/ApprovalSelection.tsx";
const APPROVE_SELECTION_DIALOG = "src/components/approvals/ApproveSelectionDialog.tsx";
const VERIFY_BADGE = "src/components/VerifyLedgerBadge.tsx";
const AUDIT_PAGE = "src/app/o/[slug]/audit/page.tsx";
const CHECKLIST = "src/components/vx/GettingStarted.tsx";
const ADDRESS_CONTROLS = "src/components/intake/CounterpartyAddressEdit.tsx";
const ADDRESS_LIBRARY = "src/lib/counterparty-address.ts";
const EXPORT_MENU = "src/components/AuditExportMenu.tsx";
const VERIFIER = "public/tools/verify-ledger-export.mjs";
const LEDGER_KEY_PANEL = "src/components/LedgerKeyPanel.tsx";
const MAP = "src/components/vx/map.ts";
const SCHEDULED_PAYMENTS = "src/components/vx/ScheduledPayments.tsx";
const PAYEE_LINK = "src/components/intake/PayeeLinkControl.tsx";
const CONTRACTORS_PAGE = "src/app/o/[slug]/contractors/page.tsx";
const MILESTONE_FORM = "src/components/intake/MilestoneIntake.tsx";
const MILESTONE_ACTIONS = "src/app/actions/milestones.ts";
const GITHUB_PANEL = "src/components/GitHubPanel.tsx";
const GITHUB_INSTALLS = "src/lib/github/installs.ts";
const GITHUB_COMMENTS = "src/lib/github/payment-comments.ts";
const MILESTONE_COMMAND = "src/lib/commands/milestones.ts";
const MILESTONE_CREATE = "src/lib/milestones/create.ts";
const PAYEE_LINKS_LIBRARY = "src/lib/platform/payee-links.ts";
const API_ACTOR = "src/lib/commands/actor.ts";
const API_GUARD = "src/lib/api/guard.ts";
const TELEGRAM_CARD = "src/components/TelegramCard.tsx";
const TELEGRAM_MESSAGES = "src/lib/telegram/messages.ts";
const TELEGRAM_UPDATES = "src/lib/telegram/updates.ts";
const TELEGRAM_INTAKE = "src/lib/telegram/intake.ts";
const TELEGRAM_LINKS = "src/lib/telegram/links.ts";
const AGENT_ACTIVITY = "src/lib/agent-activity.ts";
const MILESTONE_CHECK = "src/components/MilestoneVerification.tsx";
const GITHUB_CHECK = "src/lib/milestone-verification.ts";
const LOGIN_PAGE = "src/app/login/page.tsx";
const LOGIN_FORM = "src/components/auth/LoginForm.tsx";
const WORKSPACE_FORM = "src/components/CreateWorkspaceForm.tsx";
const APPROVALS_LIST = "src/app/o/[slug]/approvals/page.tsx";
const API_KEYS_PANEL = "src/components/ApiKeysPanel.tsx";
const INVOICES_ROUTE = "src/app/api/v1/invoices/route.ts";
const INVOICE_CREATE = "src/lib/invoices/create.ts";
const IDEMPOTENCY = "src/lib/api/idempotency.ts";
const GUARDRAILS = "src/lib/agent/guardrails.ts";
const FOLLOW_UP = "src/lib/agent/follow-up.ts";
const PAYEE_FORM = "src/components/PayeeAddressForm.tsx";
const PAYEE_STEPS = "src/components/payee/PayeeSteps.tsx";
const PAYEE_JOURNEY = "src/components/payee/PayeeJourney.tsx";
const PAYEE_STATES = "src/lib/payee-journey.ts";
const PAYEE_PAGE = "src/app/payee/[token]/page.tsx";
const PAYEE_ACTIONS = "src/app/payee/[token]/actions.ts";
/** A payee's invoice through its payee link (docs/superpowers/specs/2026-10-19-payee-invoice-link-design.md P4). */
const PAYEE_INVOICE_FORM = "src/components/payee/PayeeInvoiceForm.tsx";
const PAYEE_INVOICE_RULES = "src/lib/payee-invoice.ts";
const PAYEE_EMAIL = "src/lib/email/payee-link.ts";
const HELD_ACTIONS = "src/components/HeldMilestoneActions.tsx";
/** A counterparty's own page and what it shows (docs/superpowers/specs/2026-11-09-counterparty-page-design.md). */
const COUNTERPARTY_PAGE = "src/app/o/[slug]/counterparties/[id]/page.tsx";
const COUNTERPARTY_PAGE_VIEW = "src/lib/counterparties/page-view.ts";
const COUNTERPARTY_ROW = "src/components/CounterpartyRow.tsx";
const PAYEE_LINK_HISTORY = "src/components/counterparty/PayeeLinkHistory.tsx";
const COUNTERPARTY_HISTORY = "src/components/counterparty/CounterpartyHistory.tsx";
const MILESTONE_DECISIONS = "src/lib/agent/milestone-decisions.ts";
const SLACK_PANEL = "src/components/SlackPanel.tsx";
const SLACK_CONNECT_PAGE = "src/app/integrations/slack/connect/page.tsx";
// Xero's, QuickBooks' and Zoho Books' cards, connect page and review list are one set of components, given the tool.
const ACCOUNTING_PANEL = "src/components/AccountingPanel.tsx";
const ACCOUNTING_PICKER = "src/components/AccountingAccountPicker.tsx";
const ACCOUNTING_REVIEW = "src/components/AccountingBillsReview.tsx";
const ACCOUNTING_CONNECT_PAGE = "src/app/integrations/_accounting/AccountingConnect.tsx";
const ACCOUNTING_CONSENT = "src/lib/connectors/consent.ts";
const ACCOUNTING_CONNECTIONS = "src/lib/connectors/connections.ts";
const ACCOUNTING_STATUS = "src/lib/connectors/status.ts";
const ACCOUNTING_WORDS = "src/lib/connectors/provider.ts";
// HubSpot's card, list and connect page are its own: a CRM's deals are planned, not added (HubSpot connector H20).
const HUBSPOT_PANEL = "src/components/HubSpotPanel.tsx";
const COLLECTIONS_PANEL = "src/components/collections/CollectionsPanel.tsx";
const COLLECTIONS_VIEW = "src/lib/collection-context/view.ts";
const COLLECTIONS_MODEL = "src/lib/collection-context/model.ts";
const NEXT_ACTION = "src/components/collections/NextAction.tsx";
const CRM_RECEIPT_CARD = "src/components/CrmReceiptCard.tsx";
const CRM_RECEIPTS = "src/lib/connectors/crm-receipts.ts";
const DEAL_COLLECTION = "src/lib/deals/collection.ts";
const CRM_RECEIPTS_VIEW = "src/lib/connectors/crm-receipts-view.ts";
const CRM_RECEIPTS_RUN = "src/lib/connectors/crm-receipts-run.ts";
// A CRM's won deals on Bills & receivables, HubSpot's and Pipedrive's alike (Pipedrive connector P20).
const HUBSPOT_DEALS = "src/components/CrmDeals.tsx";
const HUBSPOT_CONNECT_PAGE = "src/app/integrations/hubspot/connect/page.tsx";
// Asana's card, a milestone's Asana card, and the connect page (Asana acceptance A16).
const ASANA_PANEL = "src/components/AsanaPanel.tsx";
const ASANA_CARD = "src/components/AsanaTaskCard.tsx";
const ASANA_CONNECT_PAGE = "src/app/integrations/asana/connect/page.tsx";
const ASANA_ACCEPTANCE = "src/lib/asana/acceptance.ts";
const ASANA_COMMANDS = "src/lib/commands/asana.ts";
const ASANA_READS = "src/lib/asana/reads.ts";
// Linear's card, a milestone's Linear card, and the connect page, as Asana's (Linear acceptance LN16).
const LINEAR_PANEL = "src/components/LinearPanel.tsx";
const LINEAR_CARD = "src/components/LinearIssueCard.tsx";
const LINEAR_CONNECT_PAGE = "src/app/integrations/linear/connect/page.tsx";
const LINEAR_ACCEPTANCE = "src/lib/linear/acceptance.ts";
const LINEAR_COMMANDS = "src/lib/commands/linear.ts";
const LINEAR_READS = "src/lib/linear/reads.ts";
const LINEAR_VIEWS = "src/lib/linear/views.ts";
// Jira's card, a milestone's Jira card, and the connect page, as Linear's (Jira acceptance JR22).
const JIRA_PANEL = "src/components/JiraPanel.tsx";
const JIRA_CARD = "src/components/JiraIssueCard.tsx";
const JIRA_CONNECT_PAGE = "src/app/integrations/jira/connect/page.tsx";
const JIRA_ACCEPTANCE = "src/lib/jira/acceptance.ts";
const JIRA_COMMANDS = "src/lib/commands/jira.ts";
const JIRA_ACTIONS = "src/app/actions/jira.ts";
const JIRA_READS = "src/lib/jira/reads.ts";
const JIRA_VIEWS = "src/lib/jira/views.ts";
const JIRA_WEBHOOKS = "src/lib/jira/webhooks.ts";
const CRM_WORDS = "src/lib/connectors/crm.ts";
const CRM_CHANGES = "src/components/CrmDealChanges.tsx";
// Pipedrive's card and connect page are its own; its list is the CRM list HubSpot's uses, in Pipedrive's words (Pipedrive connector P20).
const PIPEDRIVE_PANEL = "src/components/PipedrivePanel.tsx";
const PIPEDRIVE_CONNECT_PAGE = "src/app/integrations/pipedrive/connect/page.tsx";
const PIPEDRIVE_ACTIONS = "src/app/actions/pipedrive.ts";
const PIPEDRIVE_RECEIPTS = "src/lib/pipedrive/receipts.ts";
const PIPEDRIVE_DEALS = "src/components/CrmDeals.tsx";
// Zoho CRM's card, connect page and actions are its own; its list is the same CRM list, in Zoho CRM's words (Zoho CRM connector C16).
const ZOHO_CRM_PANEL = "src/components/ZohoCrmPanel.tsx";
const ZOHO_CRM_CONNECT_PAGE = "src/app/integrations/zohocrm/connect/page.tsx";
const ZOHO_CRM_ACTIONS = "src/app/actions/zohocrm.ts";
const ZOHO_CRM_SETTINGS = "src/lib/zohocrm/settings.ts";
const BANK_PANEL = "src/components/BankPayoutsPanel.tsx";
const OFFERS_CARD = "src/components/bills/EarlyPaymentOffers.tsx";
const OFFERS_ACTIONS = "src/app/actions/early-payment-offers.ts";
const OFFERS_LIB = "src/lib/early-pay/offers.ts";
const OFFERS_WORDS = "src/lib/early-pay/offers-words.ts";
const OFFER_PAGE = "src/app/offer/[token]/page.tsx";
const OFFER_ACTIONS = "src/app/offer/[token]/actions.ts";
const OFFER_DECISION = "src/components/early-pay/OfferDecision.tsx";
const DISCOUNTS_CARD = "src/components/customer-offers/CustomerDiscounts.tsx";
const DISCOUNTS_ACTIONS = "src/app/actions/customer-offers.ts";
const DISCOUNTS_LIB = "src/lib/customer-offers/store.ts";
const DISCOUNTS_WORDS = "src/lib/customer-offers/words.ts";
const DISCOUNTS_STAGE = "src/lib/agent/customer-offers.ts";
const DISCOUNT_PAGE = "src/app/discount/[token]/page.tsx";
const DISCOUNT_ACTIONS = "src/app/discount/[token]/actions.ts";
const DISCOUNT_DECISION = "src/components/customer-offers/DiscountDecision.tsx";
const TERMS_CARD = "src/components/bills/TermRequests.tsx";
const TERMS_ACTIONS = "src/app/actions/term-requests.ts";
const TERMS_LIB = "src/lib/terms/requests.ts";
const TERMS_AGENT = "src/lib/agent/term-requests.ts";
const TERMS_WORDS = "src/lib/terms/words.ts";
const TERMS_EMAIL = "src/lib/email/term-request.ts";
const TERMS_PAGE = "src/app/more-time/[token]/page.tsx";
const TERMS_DECIDE = "src/app/more-time/[token]/actions.ts";
const TERMS_DECISION = "src/components/terms/TermDecision.tsx";
const BANK_ACCOUNT = "src/components/intake/CounterpartyBankAccount.tsx";
const BANK_ACTIONS = "src/app/actions/bank-payouts.ts";
const BANK_COMMANDS = "src/lib/bank-payouts/commands.ts";
const BANK_WORDS = "src/lib/bank-payouts/words.ts";
const BANK_PAYOUT = "src/lib/circle/bank-payout.ts";
const ZOHO_CRM_DEALS = "src/components/CrmDeals.tsx";
// Booking payments made on Arc in the tool (accounting write-back).
const BOOKINGS = "src/components/AccountingBookings.tsx";
const BOOKING_RUN = "src/lib/connectors/booking-run.ts";
const POSTING = "src/lib/connectors/posting.ts";
const SLACK_CONNECT_FORM = "src/components/SlackConnectForm.tsx";
const SLACK_ACTIONS = "src/app/actions/slack.ts";
const SLACK_BLOCKS = "src/lib/slack/blocks.ts";
const SLACK_INTERACTIONS = "src/lib/slack/interactions.ts";
const SLACK_INSTALLS = "src/lib/slack/installs.ts";
const SLACK_LINKS = "src/lib/slack/links.ts";
const SLACK_SETTINGS = "src/lib/slack/settings.ts";
const CHAT_DECISIONS = "src/lib/commands/chat-decisions.ts";
const DISCORD_PANEL = "src/components/DiscordPanel.tsx";
const DISCORD_ACTIONS = "src/app/actions/discord.ts";
const DISCORD_CONNECTIONS = "src/lib/discord/connections.ts";
const DISCORD_MESSAGES = "src/lib/discord/messages.ts";
const DISCORD_NOTIFY = "src/lib/discord/notify.ts";
const INBOX_PANEL = "src/components/EmailInboxPanel.tsx";
const INBOX_EMAILS = "src/components/InboxEmails.tsx";
const INBOX_LIBRARY = "src/lib/email-inbox/inboxes.ts";
const INBOX_RECEIVE = "src/lib/email-inbox/receive.ts";
const INBOX_COMMANDS = "src/lib/commands/inbox.ts";
const INBOX_SETTINGS = "src/lib/email-inbox/settings.ts";

const SHADOW_PANEL = "src/components/ShadowModePanel.tsx";
const EVIDENCE_PATHS = "src/lib/evidence-paths.ts";
const EVIDENCE_CHAIN = "src/lib/evidence-chain.ts";
const EVIDENCE_VIEW = "src/components/vx/EvidenceChain.tsx";
const EVIDENCE_PAGE = "src/app/o/[slug]/evidence/[kind]/[id]/page.tsx";
const EVIDENCE_CHECK = "src/components/EvidenceBrowserCheck.tsx";
const EVIDENCE_EXPORT = "src/lib/evidence-export.ts";
const LINK_CHECK = "src/lib/evidence-links/check.ts";
const ROLE_CHECKLISTS = "src/lib/onboarding/role-checklists.ts";
const SHADOW_LIBRARY = "src/lib/shadow-mode.ts";
const SHADOW_SUMMARY = "src/components/ShadowModeSummary.tsx";
/** The words every surface uses for what a payment does (capability and reasons R1). */
const CAPABILITY = "src/lib/capability.ts";
const TEST_USDC_CONTROL = "src/components/TestUsdcControl.tsx";
const TEST_USDC_ACTION = "src/app/actions/test-usdc.ts";
const TEST_USDC_LIBRARY = "src/lib/test-usdc.ts";
const VERDICT = "src/components/VerdictControl.tsx";
const REPORT = "src/components/vx/WorkspaceReport.tsx";
const RULE_TRIAL = "src/components/RuleTrial.tsx";
const RULE_TRIAL_COPY = "src/lib/rule-trial-copy.ts";
const LIMIT_EDIT = "src/components/intake/CounterpartyLimitEdit.tsx";
const TWO_APPROVALS_PANEL = "src/components/TwoApprovalsPanel.tsx";
const BUDGET_PANEL = "src/components/AgentBudgetPanel.tsx";
const REPLAY_READ = "src/lib/policy-replay-read.ts";
const VERDICTS = "src/lib/verdicts.ts";
const GETTING_STARTED = "src/lib/getting-started.ts";
const CREATE_FORM = "src/components/CreateWorkspaceForm.tsx";
const ACTUALS = "src/components/vx/ActualsComparison.tsx";
const ACTUAL_CONTROL = "src/components/ActualPaymentControl.tsx";
const ACTUALS_CSV = "src/components/ActualsCsvImport.tsx";
const ACTUALS_LIBRARY = "src/lib/actual-payments.ts";
const ACTUAL_FIELDS = "src/lib/actual-payment-fields.ts";
const PAYMENT_PLAN = "src/components/vx/PaymentPlan.tsx";
const PLAN_CONTROLS = "src/components/PaymentPlanControls.tsx";
const PLANNER = "src/lib/payment-plan.ts";
const DEAL_FORM = "src/components/deals/DealForm.tsx";
const DEAL_CONTROLS = "src/components/deals/DealControls.tsx";
const DEAL_CHANGE = "src/components/deals/DealChangeForm.tsx";
const DEAL_SCHEDULE = "src/components/deals/DealSchedule.tsx";
const DEALS_SECTION = "src/components/deals/DealsSection.tsx";
const DEAL_PAGE = "src/app/o/[slug]/invoices/deals/[id]/page.tsx";
const DEAL_COSTS = "src/components/deals/DealCosts.tsx";
const DEAL_COST_CONTROLS = "src/components/deals/DealCostControls.tsx";
const DEAL_CASH = "src/components/deals/DealCashReadiness.tsx";
const PLAN_COMMAND = "src/lib/commands/payment-plan.ts";
const PLAN_APPLY = "src/lib/payment-plan-apply.ts";
const DECISION_TRAIL = "src/lib/decision-trail.ts";
const SETTLEMENT_TRACK = "src/components/vx/SettlementTrack.tsx";
const IN_FLIGHT = "src/components/vx/PaymentsInFlight.tsx";
const PAYMENT_EXCEPTIONS = "src/lib/payment-exceptions.ts";
const STUCK_EMAIL = "src/lib/email/payment-stuck.ts";
const RECEIPT_STATUS = "src/lib/receipts/status.ts";
const REPORT_VALUE = "src/components/vx/ReportValue.tsx";
const BASELINE_CONTROL = "src/components/ReportBaselineControl.tsx";
const BASELINE_LIBRARY = "src/lib/report-baseline.ts";
const SHARE_CONTROL = "src/components/ReportShareControl.tsx";
const SHARES_LIBRARY = "src/lib/report-shares.ts";
const REPORT_COMMANDS = "src/lib/commands/report.ts";
const SHARED_VIEW = "src/components/vx/SharedReport.tsx";
const SHARED_PAGE = "src/app/report/[token]/page.tsx";
const SIGNATURE_CHECK = "src/components/landing/SignatureCheck.tsx";
const STATEMENT = "src/components/BankStatementImport.tsx";
const STATEMENT_COLUMNS = "src/lib/bank-statement/columns.ts";
const STATEMENT_LINES = "src/lib/bank-statement/lines.ts";
const STATEMENT_MATCH = "src/lib/bank-statement/match.ts";
const STATEMENT_LIBRARY = "src/lib/bank-statements.ts";
const STATEMENT_COMMAND = "src/lib/commands/statements.ts";
const SCENARIOS = "src/components/vx/CashScenarios.tsx";
const OUTLOOK = "src/components/vx/CashOutlook.tsx";

/** Each guide's quoted UI strings, as `[text, the file it must appear in]`. */
/**
 * Each guide's quotes of the app: the text as the guide shows it, the file that says it, and, when that file builds the
 * text from the workspace's network (mainnet copy C1), the text as the file writes it.
 */
const APPLY_PAYMENTS = "src/components/ApplyPayments.tsx";
const ALLOCATION_LINES = "src/components/AllocationLines.tsx";
const ALLOCATION_MODEL = "src/lib/allocations/model.ts";
const ALLOCATION_SUGGEST = "src/lib/allocations/suggest.ts";
const INVOICES_PAGE_SOURCE = "src/app/o/[slug]/invoices/page.tsx";
/** Bills & receivables' tabs (docs/superpowers/specs/2026-10-12-bills-tabs-design.md): the list, New ▾, the filters, a row's words. */
const BILLS_LIST = "src/components/bills/BillsList.tsx";
const NEW_MENU = "src/components/bills/new-items.ts";
const PROJECT_FORMS = "src/components/projects/ProjectForms.tsx";
const PROJECT_VIEWS = "src/components/projects/ProjectViews.tsx";
const PROJECT_PAGE = "src/app/o/[slug]/projects/[id]/page.tsx";
const PROJECTS_PAGE = "src/app/o/[slug]/projects/page.tsx";
const PROJECT_WRITE = "src/lib/projects/write.ts";
const COMMISSION_FORMS = "src/components/commissions/CommissionForms.tsx";
const COMMISSION_VIEWS = "src/components/commissions/CommissionViews.tsx";
const COMMISSION_SCREEN = "src/components/commissions/CommissionsScreen.tsx";
const COMMISSION_MODEL = "src/lib/commissions/model.ts";
const BILLS_VIEW = "src/lib/bills-view.ts";
const BILLS_SUMMARY = "src/components/bills/BillsSummary.tsx";
const BILL_NEXT_STEP = "src/components/vx/bill-next-step.ts";

/** Customer statements (docs/superpowers/specs/2026-10-13-customer-portal-design.md). */
const PORTAL_LINKS = "src/components/portal/StatementLinks.tsx";
const PORTAL_ACTIONS = "src/components/portal/StatementActions.tsx";
const PORTAL_VIEW = "src/components/portal/StatementView.tsx";
const PORTAL_MODEL = "src/lib/customer-portal/model.ts";
const PORTAL_PUBLIC = "src/lib/customer-portal/public.ts";

const ACCOUNTANT_PAGE = "src/app/accountant/page.tsx";
const ACCOUNTANT_CONSOLE = "src/components/accountant/AccountantConsole.tsx";
const TRIAGE = "src/lib/accountant/triage.ts";
const COSIGN_RULES = "src/lib/cosign-state-rules.ts";
const USAGE_MODEL = "src/lib/usage/model.ts";
const USAGE_PANEL = "src/components/UsagePanel.tsx";
const ROLES = "src/lib/auth/roles.ts";
/** An accountant's client invite links (docs/superpowers/specs/2026-10-23-accountant-client-links-design.md). */
const CLIENT_LINKS_CARD = "src/components/accountant/ClientLinks.tsx";
const CLIENT_LINKS_LIB = "src/lib/platform/client-links.ts";
const JOIN_PAGE = "src/app/join/[token]/page.tsx";
const JOIN_FORM = "src/components/JoinFromClientLinkForm.tsx";
/** The monthly close pack (docs/superpowers/specs/2026-10-25-monthly-close-pack-design.md). */
const CLOSE_PACK_PAGE = "src/app/o/[slug]/evidence/close-pack/page.tsx";
const CLOSE_PACK_VIEW = "src/components/ClosePackView.tsx";
const CLOSE_PACK_WORDS = "src/lib/close-pack/words.ts";
const CLOSE_PACK_ROUTE = "src/app/api/evidence/close-pack/route.ts";
const SHEETS_EXPORT = "src/components/close-pack/SheetsExport.tsx";
const SHEETS_PANEL = "src/components/GoogleSheetsPanel.tsx";
const SHEETS_ACTIONS = "src/app/actions/googlesheets.ts";
const SHEETS_TABLE = "src/lib/googlesheets/table.ts";

/** Bills dropped into a Google Drive folder (docs/superpowers/specs/2026-11-01-google-drive-intake-design.md). */
const DRIVE_PANEL = "src/components/GoogleDrivePanel.tsx";
const DRIVE_CHECK = "src/components/GoogleDriveCheck.tsx";
const DRIVE_CONNECT_PAGE = "src/app/integrations/googledrive/connect/page.tsx";
const DRIVE_ACTIONS = "src/app/actions/googledrive.ts";
const DRIVE_READ = "src/lib/googledrive/read.ts";
const DRIVE_FOLDER = "src/lib/googledrive/folder.ts";
const DRIVE_VIEWS = "src/lib/googledrive/views.ts";
const REVIEW_WORDS = "src/lib/email-inbox/words.ts";

/** Invoice capture for Chrome (docs/superpowers/specs/2026-10-15-invoice-capture-design.md): the extension, the consent, the review. */
const CAPTURE_POPUP = "extensions/chrome-invoice-capture/extension/popup.html";
const CAPTURE_BACKGROUND = "extensions/chrome-invoice-capture/extension/background.js";
const CAPTURE_AUTHORIZE = "src/app/extension/authorize/page.tsx";
const CAPTURE_CONSENT = "src/components/extension/ExtensionConsentForm.tsx";
const CAPTURE_MODEL = "src/lib/invoice-drafts/model.ts";
const CAPTURE_REVIEW = "src/components/CapturedDrafts.tsx";
const CAPTURE_SETTINGS = "src/app/o/[slug]/settings/page.tsx";
const CAPTURE_PANEL = "src/components/ChromeExtensionPanel.tsx";
const CAPTURE_COMMANDS = "src/lib/commands/invoice-drafts.ts";
const CAPTURE_TOKENS = "src/lib/extension/tokens.ts";
const CAPTURE_ENV = "src/lib/extension/settings.ts";
const CAPTURE_MANIFEST = "extensions/chrome-invoice-capture/extension/manifest.json";

/**
 * The payee lock's evidence pack (docs/superpowers/specs/2026-10-21-payee-lock-evidence-design.md) and shared receipts
 * (docs/superpowers/specs/2026-10-01-payment-receipts-design.md, 2026-10-22-receipt-v2-design.md).
 */
const SETTINGS_PAGE = "src/app/o/[slug]/settings/page.tsx";
const PAYEE_LOCK_PANEL = "src/components/PayeeLockPanel.tsx";
const PAYEE_LOCK_PAGE = "src/app/o/[slug]/evidence/payee-lock/page.tsx";
const PAYEE_LOCK_VIEW = "src/components/PayeeLockEvidenceView.tsx";
const PAYEE_LOCK_REPORT = "src/lib/payee-lock-evidence-report.ts";
const PAYEE_LOCK_EVIDENCE = "src/lib/payee-lock-evidence.ts";
const PAYEE_LOCK_ROUTE = "src/app/api/evidence/payee-lock/route.ts";
const PAYEE_LOCK_RULES = "src/lib/payee-lock-rules.ts";
const PRINT_BUTTON = "src/components/PrintButton.tsx";
const RECEIPT_ACTIONS = "src/app/actions/receipts.ts";
const RECEIPT_FACTS = "src/lib/receipts/facts.ts";
const RECEIPT_AMOUNTS = "src/lib/receipts/amounts.ts";
const RECEIPT_PAGE = "src/app/receipt/[token]/page.tsx";
const RECEIPT_BROWSER_CHECK = "src/components/receipt/BrowserCheck.tsx";
const RECEIPT_PDF = "src/components/receipt/SavePdfButton.tsx";
/** How often people agreed, by decision and by vendor (docs/superpowers/specs/2026-10-26-autonomy-ladder-design.md AL7, AL8). */
const AGREEMENT_LADDER = "src/components/vx/AgreementLadder.tsx";
const LADDER_LIBRARY = "src/lib/autonomy-ladder.ts";
const LIVE_SLICE_START = "src/components/vx/LiveSliceStart.tsx";
/** Earned vendors (docs/superpowers/specs/2026-10-28-earned-vendors-design.md AL11, AL15-AL19, AL21-AL28). */
const EARNED_PANEL = "src/components/EarnedVendorsPanel.tsx";
const EARNED_RULES = "src/lib/earned-vendors.ts";
const EARNED_STORE = "src/lib/earned-vendors-store.ts";
const EARNED_REPORT = "src/components/vx/EarnedVendors.tsx";

const QUOTED: Record<GuideSlug, Array<readonly [string, string, string?]>> = {
  "guides/collections": [
    ["Bills & receivables", APP_NAV],
    ["Receivables", INVOICES_PAGE_SOURCE],
    ["Collections", COLLECTIONS_PANEL],
    ["Waiting on you", COLLECTIONS_PANEL],
    ["Reminders sent", COLLECTIONS_PANEL],
    ["Promises", COLLECTIONS_PANEL],
    ["Remind", COLLECTIONS_VIEW],
    ["Wait", COLLECTIONS_VIEW],
    ["Ask the account owner", COLLECTIONS_VIEW],
    ["Escalate to finance", COLLECTIONS_VIEW],
    ["Nothing to do", COLLECTIONS_VIEW],
    ["Wait: the customer disputes it", COLLECTIONS_MODEL],
    ["Wait: a payment to verify", COLLECTIONS_MODEL],
    ["Escalate to finance: a promise was broken", COLLECTIONS_MODEL],
    ["Escalate to finance: a payment to verify", COLLECTIONS_MODEL],
    ["Check a payment the customer says it made", COLLECTIONS_MODEL],
    ["Not received: let reminders go again", COLLECTIONS_MODEL],
    ["Not received: hold reminders", COLLECTIONS_MODEL],
    ["From customers", "src/components/portal/FromCustomers.tsx"],
    ["Apply payments", "src/components/ApplyPayments.tsx"],
    ["Why", NEXT_ACTION],
    ["Preview the reminder", NEXT_ACTION],
    ["Approve a reminder", COLLECTIONS_MODEL],
    ["Send this reminder", COLLECTIONS_MODEL],
    ["Hold reminders", COLLECTIONS_MODEL],
    ["No reminders for this invoice", COLLECTIONS_MODEL],
    ["Ask the deal's owner", COLLECTIONS_MODEL],
    ["Open the deal in HubSpot", NEXT_ACTION],
    ["Review a broken promise", COLLECTIONS_MODEL],
    ["Let reminders go again", COLLECTIONS_MODEL],
    ["Find a billing contact", COLLECTIONS_MODEL],
    ["Follow up: reminders are done", COLLECTIONS_MODEL],
    ["Done", COLLECTIONS_MODEL],
    ["Rules for", NEXT_ACTION],
    ["Go on their own", NEXT_ACTION],
    ["Ask first", NEXT_ACTION],
    ["Strongest tone", NEXT_ACTION],
    ["Days between reminders", NEXT_ACTION],
    ["Account owner", NEXT_ACTION],
    ["Channel", NEXT_ACTION],
    ["Save rules", NEXT_ACTION],
    ["Email me when payments need a decision", "src/components/NotificationsPanel.tsx"],
    ["collection_policy_set", "src/lib/collection-context/write.ts"],
    ["collection_task_opened", "src/lib/collection-context/tasks.ts"],
    ["collection_task_resolved", "src/lib/collection-context/tasks.ts"],
  ],
  "guides/accountants": [
    ["Get started as an accountant", ROLE_CHECKLISTS],
    ["Open the accountant console", ROLE_CHECKLISTS],
    ["Open one workspace's queue", ROLE_CHECKLISTS],
    ["Book one payment or apply one receipt", ROLE_CHECKLISTS],
    ["Download the month's hand-off", ROLE_CHECKLISTS],
    ["Don't show again", CHECKLIST],
    ["Accountant console", ACCOUNTANT_PAGE],
    ["Members", APP_NAV],
    ["Approvals", APP_NAV],
    ["Bills & receivables", APP_NAV],
    ["Settings", APP_NAV],
    ["Reads everything, books payments in Xero, applies money received, checks vendors' statements and answers customers. Decides no payment, and changes no treasury, limit, integration or member.", ROLES],
    ["Everything an admin does, and connects Circle, sets the two-approval figure and can delete the workspace.", ROLES],
    ["Everything an approver and an accountant do, and adds bills and receivables, runs and resumes the agent, and manages members, API keys, webhooks, integrations and treasury.", ROLES],
    ["Decides the payments the agent held, and pauses the agent. Adds no records.", ROLES],
    ["Only an owner, admin or accountant of this workspace can apply payments.", "src/components/ApplyPayments.tsx"],
    ["From customers", "src/components/portal/FromCustomers.tsx"],
    ["Notifications", "src/components/NotificationsPanel.tsx"],
    ["Email me when a customer writes on its statement link", "src/components/NotificationsPanel.tsx"],
    ["Open items by age", ACCOUNTANT_CONSOLE],
    ["Open workspace", ACCOUNTANT_CONSOLE],
    ["Only this one", ACCOUNTANT_CONSOLE],
    ["What needs attention", ACCOUNTANT_CONSOLE],
    ["Yours to act on", ACCOUNTANT_CONSOLE],
    ["Nothing needs attention in any of your workspaces.", ACCOUNTANT_CONSOLE],
    ["Hand-off:", ACCOUNTANT_CONSOLE],
    ["This month so far", ACCOUNTANT_CONSOLE],
    ["Under a day", TRIAGE],
    ["1 to 3 days", TRIAGE],
    ["4 to 7 days", TRIAGE],
    ["8 to 30 days", TRIAGE],
    ["Over 30 days", TRIAGE],
    ["Past its decide-by day", TRIAGE],
    ["Payment waiting for a decision", TRIAGE],
    // A late fee named beside the decide-by day, which it never moves (late fees LF5).
    ["Its decide-by day was Oct 20, 2026; a late fee of 1.5% a month starts Oct 30, 2026", "src/lib/accountant/read.ts", "`; ${lateFeeDayWords(decideBy.lateFee)}`"],
    // Bills to co-sign and addresses to confirm (docs/superpowers/specs/2026-10-22-accountant-queue-design.md AQ8).
    ["Waiting for your co-sign", TRIAGE],
    ["Address to confirm", TRIAGE],
    ["Counterparties", APP_NAV],
    ["Co-sign", "src/components/ApprovalCard.tsx"],
    ["Waiting for a verdict in shadow mode", COSIGN_RULES],
    ["Someone disagreed with it in shadow mode", COSIGN_RULES],
    ["Being decided right now", COSIGN_RULES],
    ["Screened high risk", COSIGN_RULES],
    ["The payee has no payment address yet", COSIGN_RULES],
    ["The payee is frozen", COSIGN_RULES],
    ["Confirm the address first", COSIGN_RULES],
    ["Waiting for the payee lock's wait to end", COSIGN_RULES],
    ["Customer says paid", TRIAGE],
    ["Disputed by the customer", TRIAGE],
    ["Payment to book", TRIAGE],
    ["Receivable overdue", TRIAGE],
    ["Connector problem", TRIAGE],
    ["Limit reached", TRIAGE],
    // Verdicts, work to accept, invoices to review and the month to close (all waiting AW7, AW9).
    ["Waiting for a verdict", TRIAGE],
    ["Work to accept", TRIAGE],
    ["Invoice to review", TRIAGE],
    ["Month to close", TRIAGE],
    ["The agent decided to pay it, and shadow mode pays nothing until a person agrees. Agree and pay it, or disagree.", "src/lib/accountant/read.ts"],
    ["It also waits for a verdict in shadow mode.", "src/lib/accountant/read.ts"],
    // Work to accept from Jira says Done, its status category, as the card does (Jira acceptance JR9).
    ["Done in Jira (ENG-142). Accept it against its criteria.", "src/lib/accountant/read.ts", "`Done in Jira${link.identifier ? ` (${link.identifier})` : \"\"}.`"],
    ["Someone disagreed with the agent in shadow mode: return or reject it.", "src/lib/accountant/read.ts"],
    ["Accept it against its criteria.", "src/lib/accountant/read.ts"],
    ["The close pack has not been downloaded or exported yet.", "src/lib/accountant/read.ts"],
    ["Do you agree with the agent?", "src/components/VerdictControl.tsx"],
    ["Contractors", APP_NAV],
    ["Waiting for review", "src/components/bills/BillsSummary.tsx"],
    ["Too many hand-offs in the last 10 minutes. Try again later.", "src/app/api/accountant/handoff/route.ts"],
    ["handoff_exported", "src/app/api/accountant/handoff/route.ts"],
    ["vestiarion-handoff/1", "src/lib/accountant/handoff.ts"],
    ["Usage this month", USAGE_PANEL],
    ["This is a record, not a bill.", USAGE_PANEL],
    ["Limits", USAGE_PANEL],
    ["Within limit", USAGE_PANEL],
    ["Near the limit", USAGE_PANEL],
    ["Stopped", USAGE_PANEL],
    ["Who acts:", USAGE_PANEL],
    ["Model calls", USAGE_MODEL],
    ["Circle transfers", USAGE_MODEL],
    ["x402 purchases", USAGE_MODEL],
    ["Emails", USAGE_MODEL],
    ["Connector syncs", USAGE_MODEL],
    ["Agent cycles today", USAGE_MODEL],
    ["Agent spending limit", USAGE_MODEL],
    ["Payee history checks (x402)", USAGE_MODEL],
    ["Invitations", USAGE_MODEL],
    // Invite a client (accountant client links AC1-AC4, AC6).
    ["Invite a client", CLIENT_LINKS_CARD],
    ["Invite a client", ROLE_CHECKLISTS],
    ["Create link", CLIENT_LINKS_CARD],
    ["Copy link", CLIENT_LINKS_CARD],
    ["Revoke", CLIENT_LINKS_CARD],
    ["Used", CLIENT_LINKS_CARD],
    ["Expired", CLIENT_LINKS_CARD],
    ["Revoked", CLIENT_LINKS_CARD],
    ["invites you to keep your books in Vestiarion.", JOIN_PAGE],
    ["They will be your workspace's accountant:", JOIN_PAGE, "They will be your workspace&apos;s accountant:"],
    ["Workspace name", JOIN_FORM],
    ["into this workspace as its accountant. I can remove them from Members at any time.", JOIN_FORM],
    ["Open my workspace", JOIN_FORM],
    ["This link was made for a different email address. Sign in with that address to use it.", CLIENT_LINKS_LIB],
    ["This is your own client link. Send it to your client.", CLIENT_LINKS_LIB],
    ["Client invite links are not available yet.", CLIENT_LINKS_LIB],
    ["You are no longer an accountant in any workspace, so you cannot make a new link.", CLIENT_LINKS_CARD],
    ['via: "accountant_link"', "src/lib/platform/workspace.ts", 'via?: "accountant_link"'],
    ["member_joined", CLIENT_LINKS_LIB],
    ["Your accountant was not added.", CONSOLE_PAGE],
    ["Invite them on Members", CONSOLE_PAGE],
    // The monthly close pack (docs/superpowers/specs/2026-10-25-monthly-close-pack-design.md CP11-CP16).
    ["Monthly close pack", CLOSE_PACK_PAGE],
    ["Monthly close pack", "src/app/o/[slug]/audit/page.tsx"],
    ["Close pack:", ACCOUNTANT_CONSOLE],
    ["Show this month", CLOSE_PACK_VIEW],
    ["Last month", CLOSE_PACK_VIEW],
    ["This month so far", CLOSE_PACK_VIEW],
    ["Payments settled", CLOSE_PACK_VIEW],
    ["Route fees", CLOSE_PACK_VIEW],
    ["Signed entries verified", CLOSE_PACK_VIEW],
    ["Not settled in", CLOSE_PACK_VIEW],
    ["Escrow", CLOSE_PACK_VIEW],
    ["Guardrails", CLOSE_PACK_VIEW],
    ["OFAC address list", CLOSE_PACK_VIEW],
    ["Invoice's own address", CLOSE_PACK_VIEW],
    ["View on the explorer", CLOSE_PACK_VIEW],
    ["Open the payment's evidence", CLOSE_PACK_VIEW, "Open the payment&apos;s evidence"],
    ["Download CSV", CLOSE_PACK_VIEW],
    ["Download signed JSON", CLOSE_PACK_VIEW],
    ["Vestiarion monthly close pack", CLOSE_PACK_VIEW],
    ["Print or save as PDF", PRINT_BUTTON],
    ["Does not apply", CLOSE_PACK_WORDS],
    ["Co-signed by", CLOSE_PACK_WORDS],
    ["A second person stood behind it", CLOSE_PACK_WORDS],
    ["No person approved it: code checked it and the agent paid it.", CLOSE_PACK_WORDS],
    ["Checked by code", "src/lib/evidence-chain.ts"],
    ["Verified outside", "src/lib/evidence-chain.ts"],
    ["Does not match", "src/lib/evidence-chain.ts"],
    ["Marked paid, with no payment recorded.", "src/lib/evidence-chain.ts"],
    ["That month could not be read, so this shows last month. Choose a month with the Month field.", CLOSE_PACK_PAGE],
    ["The close pack was read many times in a row. Try again in a minute.", CLOSE_PACK_PAGE],
    ["Too many close pack downloads in the last 10 minutes. Try again later.", CLOSE_PACK_ROUTE],
    ["Too many close pack downloads in a row. Try again in a minute.", CLOSE_PACK_ROUTE],
    ["Sign in to download this close pack.", CLOSE_PACK_ROUTE],
    ["close_pack_exported", "src/lib/close-pack/record.ts"],
    ["vestiarion-close-pack/1", "src/lib/close-pack/types.ts"],
    ["-so-far", "src/lib/close-pack/export.ts"],
    // The close pack in Google Sheets (docs/superpowers/specs/2026-10-25-close-pack-google-sheets-design.md GS2-GS14).
    ["Connect Google Sheets", SHEETS_PANEL],
    ["Reconnect Google Sheets", SHEETS_PANEL],
    ["Disconnect Google Sheets", SHEETS_PANEL],
    ["Connected to the Google Drive of", SHEETS_PANEL],
    ["Disconnected from", SHEETS_PANEL],
    ["Google Sheets needs you to reconnect", SHEETS_PANEL],
    ["Google Sheets is not set up on this deployment yet.", SHEETS_PANEL],
    ["Continue to Google", "src/app/integrations/googlesheets/connect/page.tsx"],
    ["Export to Google Sheets", SHEETS_EXPORT],
    ["Open the spreadsheet", SHEETS_EXPORT],
    ["Exported 14 payments to Google Sheets.", SHEETS_ACTIONS, "return `Exported ${payments} ${payments === 1 ? \"payment\" : \"payments\"} to Google Sheets.`;"],
    ["Payments", SHEETS_TABLE, 'PAYMENTS_TAB = "Payments"'],
    ["Summary", SHEETS_TABLE, 'SUMMARY_TAB = "Summary"'],
    ["Payments tab SHA-256", SHEETS_TABLE],
    ["Too many close pack exports in the last 10 minutes. Try again later.", SHEETS_ACTIONS],
    ["Too many close pack exports in a row. Try again in a minute.", SHEETS_ACTIONS],
    ["Google asked Vestiarion to slow down. Try again in a minute.", SHEETS_ACTIONS],
    ["The spreadsheet did not read back as written, so the export is not recorded as done. Export again.", SHEETS_ACTIONS],
    ["close_pack_export_failed", "src/lib/close-pack/record.ts"],
  ],
  "guides/customer-portal": [
    ["Bills & receivables", APP_NAV],
    ["Receivables", INVOICES_PAGE_SOURCE],
    ["Customer statements", PORTAL_LINKS],
    ["Link works for", PORTAL_LINKS],
    ["Make a link", PORTAL_LINKS],
    ["Stop the link", PORTAL_LINKS],
    ["An owner or admin can share a statement with a customer.", PORTAL_LINKS],
    ["Add a counterparty with the role client to share a statement with it.", PORTAL_LINKS],
    ["Copy it now: it is shown only once.", "src/lib/commands/customer-portal.ts"],
    ["Statement links are for customers. This counterparty is not a client.", "src/lib/customer-portal/links.ts"],
    ["Customer statements are not set up on this deployment yet.", "src/lib/customer-portal/links.ts"],
    ["Open invoices", PORTAL_VIEW],
    ["Paid recently", PORTAL_VIEW],
    ["Nothing is owed. Thank you.", PORTAL_VIEW],
    ["Pay on Arc", PORTAL_ACTIONS],
    ["Ask for a pay link", PORTAL_ACTIONS],
    ["I paid", PORTAL_ACTIONS],
    ["Tell them you paid", PORTAL_ACTIONS],
    ["Day you paid", PORTAL_ACTIONS],
    ["Payment reference", PORTAL_ACTIONS],
    ["Promise to pay", PORTAL_ACTIONS],
    ["Day you will pay", PORTAL_ACTIONS],
    ["What is wrong with this invoice?", PORTAL_ACTIONS],
    ["Reminders about this invoice wait until then.", PORTAL_MODEL],
    ["From customers", "src/components/portal/FromCustomers.tsx"],
    ["Open the invoice", "src/components/portal/FromCustomers.tsx"],
    ["Customer says paid", PORTAL_MODEL],
    ["Asks for a pay link", PORTAL_MODEL],
    ["Find the payment", PORTAL_MODEL],
    ["Payment found", PORTAL_MODEL],
    ["Not received", PORTAL_MODEL],
    ["Reply, then resolve", PORTAL_MODEL],
    ["Review it: the promised day passed", PORTAL_MODEL],
    ["Make a pay link", PORTAL_MODEL],
    ["Resolve", PORTAL_MODEL],
    ["Customer promised by", "src/lib/customer-portal/view.ts"],
    ["Disputed by the customer", "src/lib/customer-portal/view.ts"],
    ["This link has expired.", "src/app/statement/[token]/page.tsx"],
    ["This link has sent all it can for today. Try again tomorrow, or contact the business directly.", PORTAL_PUBLIC],
    ["Email me when payments need a decision", "src/components/NotificationsPanel.tsx"],
    ["Notifications", "src/components/NotificationsPanel.tsx"],
    ["Open From customers", "src/lib/email/customer-wrote.ts"],
    ["140", "src/lib/email/customer-wrote.ts", "PREVIEW_MAX = 140"],
  ],
  "guides/apply-payments": [
    ["Apply payments", APPLY_PAYMENTS],
    ["Bills & receivables", APP_NAV],
    ["Receivables", INVOICES_PAGE_SOURCE],
    ["Only an owner, admin or accountant of this workspace can apply payments.", APPLY_PAYMENTS],
    ["as credit for", APPLY_PAYMENTS],
    ["Other money in, with no suggestion", APPLY_PAYMENTS],
    ["Apply by hand", APPLY_PAYMENTS],
    ["Record a difference as a fee", APPLY_PAYMENTS],
    ["Why the difference is a fee", APPLY_PAYMENTS],
    ["Apply and record the fee", APPLY_PAYMENTS],
    ["Apply, leave the rest owed", APPLY_PAYMENTS],
    ["Apply", APPLY_PAYMENTS],
    ["the only open invoice of that amount", ALLOCATION_SUGGEST],
    ["check who sent it", ALLOCATION_SUGGEST],
    ["exactly what is still owed", ALLOCATION_SUGGEST],
    ["Left from a payment applied to", ALLOCATION_SUGGEST],
    ["Part paid", "src/components/vx/map.ts"],
    ["Payments applied", ALLOCATION_LINES],
    ["Record a fee", ALLOCATION_LINES],
    ["Reverse", ALLOCATION_LINES],
    ["Nothing is deleted: a correction is added, and the audit log keeps both.", ALLOCATION_LINES],
    ["This is what is still owed.", "src/components/PayInvoice.tsx"],
    ["That is more than is still owed on the invoice.", ALLOCATION_MODEL],
    ["The payment and the invoice are in different currencies. Apply it to an invoice in the same currency.", ALLOCATION_MODEL],
    ["One payment is applied to one customer's invoices.", ALLOCATION_MODEL],
    ["Someone applied this payment a moment ago. Reload the page to see what is left of it.", ALLOCATION_MODEL],
    ["Showing what matches", BILLS_LIST],
    ["Clear search", BILLS_LIST],
    ["Applying payments is not set up on this deployment yet.", INVOICES_PAGE_SOURCE],
    ["How the agent decided", "src/components/vx/DecisionTrail.tsx"],
    ["ar_payment_applied", "src/lib/allocations/apply.ts"],
    ["ar_fee_recorded", "src/lib/allocations/apply.ts"],
    ["ar_allocation_reversed", "src/lib/allocations/apply.ts"],
  ],
  // The workspace frame (workspace shell design S1-S5, S9).
  "guides/workspace": [
    // Bring in a second person (invite nudge I1-I5).
    ["Bring in a second person", "src/components/vx/InviteNudge.tsx"],
    ["An approver", "src/components/vx/InviteNudge.tsx"],
    ["Your accountant", "src/components/vx/InviteNudge.tsx"],
    ["Once an approver joins, a first payment to an address you gave needs their approval, not yours alone.", "src/components/vx/InviteNudge.tsx"],
    ["Not now", "src/components/vx/InviteNudge.tsx"],
    ["member_invited", "src/lib/platform/members.ts"],
    // A reminder if you stop (activation nudge A1, A4, A6).
    ["Your agent has no bill to work on yet", "src/lib/email/activation-nudge.ts"],
    ["Bill to pay", "src/components/bills/new-items.ts"],
    ["Import a list", "src/components/bills/new-items.ts"],
    ["Load sample data", "src/components/SampleDataPanel.tsx"],
    ["activation_nudge_sent", "src/lib/activation-nudge.ts"],
    ["activation_nudge_failed", "src/lib/activation-nudge.ts"],
    ["Treasury", APP_NAV],
    ["Approvals", APP_NAV],
    ["Operations", APP_NAV],
    ["Bills & receivables", APP_NAV],
    ["Counterparties", APP_NAV],
    ["Contractors", APP_NAV],
    ["Controls", APP_NAV],
    ["Compliance", APP_NAV],
    ["Audit log", APP_NAV],
    ["Analytics", APP_NAV],
    ["Insights", APP_NAV],
    ["Report", APP_NAV],
    ["Members", APP_NAV],
    ["Settings", APP_NAV],
    // A page inside a section, named in the breadcrumb after its section.
    ["Commissions", APP_NAV],
    // A counterparty's page names them in the header, and its tab by its kind (counterparty page CL16).
    ["Counterparty", APP_NAV, 'label: "Counterparty"'],
    ["Counterparty", COUNTERPARTY_PAGE, 'export const metadata: Metadata = { title: "Counterparty" };'],
    ["Live", "src/components/vx/WorkspaceMeta.tsx"],
    ["Sandbox", "src/components/vx/WorkspaceMeta.tsx"],
    ["Not live yet", "src/components/vx/WorkspaceMeta.tsx"],
    ["Collapse sidebar", "src/components/vx/WorkspaceHeader.tsx"],
    ["Expand sidebar", "src/components/vx/WorkspaceHeader.tsx"],
    ["Workspace status", "src/components/vx/WorkspaceHeader.tsx"],
    ["Arc mainnet", "src/lib/network.ts"],
    ["Payments off", CAPABILITY],
    ["Payments held", CAPABILITY],
    ["Shadow mode", CAPABILITY],
    ["Payments simulated", CAPABILITY],
    ["Real payments live", CAPABILITY],
    ["Test payments live", CAPABILITY],
    ["Agent on", "src/components/vx/workspace-status.ts"],
    ["Agent paused", "src/components/vx/workspace-status.ts"],
    ["Agent stopped", "src/components/vx/workspace-status.ts"],
    // The newest live lookup failed (screening health SH4).
    ["Live, last lookup failed", "src/components/vx/workspace-status.ts"],
    ["Search…", "src/components/vx/AppNav.tsx"],
    ["Shortcuts", "src/components/vx/CommandPalette.tsx"],
    ["Add a bill", "src/components/vx/command-items.ts"],
    ["Add a counterparty", "src/components/vx/command-items.ts"],
    ["Agent spending limit", "src/components/vx/command-items.ts"],
    ["Go live", "src/components/vx/command-items.ts"],
  ],
  "guides/try-it": [
    ["Create the workspace", GETTING_STARTED],
    ["Set or confirm the limits", GETTING_STARTED],
    ["Continue with Google", LOGIN_PAGE],
    ["Work email", LOGIN_FORM],
    ["Email me a sign-in link", LOGIN_FORM],
    ["Workspace name", WORKSPACE_FORM],
    ["Run alongside how you pay today (shadow mode)", CREATE_FORM],
    ["Try it on your bills", "src/components/landing/cta.ts"],
    ["Test workspace", WORKSPACE_FORM],
    ["Production workspace", WORKSPACE_FORM],
    ["Create workspace", WORKSPACE_FORM],
    ["Treasury", APP_NAV],
    ["Get started in shadow mode", GETTING_STARTED],
    ["Add your suppliers", GETTING_STARTED],
    ["Add your real bills", GETTING_STARTED],
    ["Give your first verdict", GETTING_STARTED],
    ["To pay on Arc", GETTING_STARTED],
    ["Counterparties", APP_NAV],
    ["Add counterparty", COUNTERPARTIES_PAGE],
    ["Legal or trading name", COUNTERPARTY_FORM],
    ["Vendor", COUNTERPARTY_FORM],
    ["Contractor", COUNTERPARTY_FORM],
    ["Payment limit (USDC)", COUNTERPARTY_FORM],
    ["Payment address", COUNTERPARTY_FORM],
    ["Optional until payment setup", COUNTERPARTY_FORM],
    ["Does this supplier send you purchase orders?", COUNTERPARTY_FORM],
    ["Add and screen", COUNTERPARTY_FORM],
    ["added and screened: clear risk.", "src/app/actions/intake.ts", "added and screened: "],
    ["Bills & receivables", APP_NAV],
    ["Bill to pay", NEW_MENU],
    ["Add a bill", "src/components/bills/build.tsx"],
    ["Counterparty", INVOICE_FORM],
    ["Amount", INVOICE_FORM],
    ["Currency", INVOICE_FORM],
    ["Due date", INVOICE_FORM],
    ["PO reference", INVOICE_FORM],
    ["Goods or services received", INVOICE_FORM],
    ["Add invoice", INVOICE_FORM],
    ["The agent usually decides on a payable within a minute of adding it.", INVOICE_FORM],
    ["Run cycle now", RUN],
    ["Waiting for your verdict", "src/components/vx/map.ts"],
    ["Agent’s reasoning", DECISION_CARD],
    ["Blocked by code, not by the model", DECISION_CARD],
    ["How the agent decided", "src/components/vx/DecisionTrail.tsx"],
    ["Audit log", APP_NAV],
    ["Verify hash chain", VERIFY_BADGE],
    ["Chain intact", VERIFY_BADGE],
    ["Do you agree with the agent?", VERDICT],
    ["Agree and pay", VERDICT],
    ["You agree with the agent, and it is paid now, simulated: nothing is sent on chain", CAPABILITY],
    ["Disagree", VERDICT],
    ["Try it with sample data", SAMPLE_PANEL],
    ["Load sample data", SAMPLE_PANEL],
    ["Approvals", APP_NAV],
    ["Approve and pay", APPROVAL_CARD],
    ["Pay now", APPROVAL_CARD],
    ["Nothing is waiting for a decision.", APPROVALS_LIST],
    ["Remove sample data", SAMPLE_PANEL],
    ["Remove the sample data first. It exists only to try the agent with simulated payments.", GO_LIVE_LIBRARY],
  ],
  "guides/controls": [
    ["Blocked by code, not by the model", DECISION_CARD],
    ["Do you agree with the agent?", VERDICT],
    ["Agree and pay", VERDICT],
    ["Payment limit (USDC)", COUNTERPARTY_FORM],
    ["Agent spending limit", "src/components/AgentBudgetPanel.tsx"],
    ["Enforce on Arc", "src/components/AgentBudgetPanel.tsx"],
    ["Approvals", APP_NAV],
    ["Approve and pay", APPROVAL_CARD],
    ["You created this invoice", APPROVAL_CARD],
    ["You gave this payee's address", APPROVAL_CARD],
    // The payee lock, named where the landing's safety section leads (landing payee lock PLL8).
    ["Payee lock", PAYEE_LOCK_PANEL],
    ["Two approvals", "src/components/TwoApprovalsPanel.tsx"],
    ["Payments above (USDC)", "src/components/TwoApprovalsPanel.tsx"],
    ["Pause agent", PAUSE],
    ["Resume agent", PAUSE],
    ["Stop the agent's payments", "src/components/treasury/TreasuryWalletControls.tsx"],
    ["Payments are switched off for every workspace right now.", "src/lib/payments-switch.ts"],
    ["Audit log", APP_NAV],
    ["Verify hash chain", VERIFY_BADGE],
    ["Chain intact", VERIFY_BADGE],
    ["Why it was paid", EVIDENCE_PATHS],
    // A held bill as an exception someone owns (deal cash readiness E1-E5).
    ["Overdue", "src/lib/exceptions.ts"],
    ["Due today", "src/lib/exceptions.ts"],
    ["Due this week", "src/lib/exceptions.ts"],
    ["Who can act", "src/lib/exceptions.ts"],
    ["Decide by Oct 15, 2026 to keep the early-payment discount", "src/lib/exceptions.ts", " to keep the early-payment discount"],
    // A late fee named beside the decide-by day, and the escalation on its eve (late fees LF5).
    ["Decide by Oct 20, 2026; a late fee of 1.5% a month starts Oct 30, 2026", "src/lib/exceptions.ts", 'a late fee of ${fee.rate} ${fee.started ? "applies since" : "starts"}'],
    ["A late fee starts tomorrow on 1 payment", "src/lib/email/decision-escalation.ts", '"a late fee starts tomorrow"'],
    ["Email me when payments need a decision", "src/components/NotificationsPanel.tsx"],
  ],
  "guides/go-live": [
    ["Add a supplier", GETTING_STARTED],
    ["Add or import a first bill", GETTING_STARTED],
    ["Create the workspace", GETTING_STARTED],
    ["Set or confirm the limits", GETTING_STARTED],
    ["See the agent's decision", GETTING_STARTED],
    ["To pay on Arc", GETTING_STARTED],
    ["Circle shows it stuck.", "src/lib/agent-activity.ts"],
    ["boundedByCode", "src/lib/agent/orchestrator.ts"],
    ["USYC reserve", "src/components/UsycReservePanel.tsx"],
    ["Turn on", "src/components/UsycReservePanel.tsx"],
    ["Bring cash back", "src/components/UsycReservePanel.tsx"],
    ["Amount (USDC)", "src/components/UsycReservePanel.tsx"],
    ["cash_brought_back", "src/lib/agent/liquidity.ts"],
    [", so the agent sweeps nothing until ", "src/lib/agent/treasury.ts"],
    ["Pay now", "src/components/HeldMilestoneActions.tsx"],
    ["usyc_reserve_enabled", "src/lib/platform/usyc-reserve.ts"],
    ["Settings", APP_NAV],
    ["Get started", CHECKLIST],
    ["Read the guide", CHECKLIST],
    ["An owner can connect Circle and take this workspace live from here.", PANEL],
    ["Choose where the wallets live", PANEL],
    ["A testnet wallet, no Circle account needed", PANEL],
    ["Use a Vestiarion testnet wallet", PANEL],
    ["Hosted by Vestiarion · Arc testnet", PANEL],
    ["This workspace will use a Vestiarion testnet wallet; create its treasury wallets next.", GO_LIVE_ACTIONS],
    ["Connect your Circle account", PANEL],
    ["Connect your own Circle account", PANEL],
    ["API key", PANEL],
    ["Entity secret", PANEL],
    ["The one registered for developer-controlled wallets.", PANEL],
    ["Connect Circle", PANEL],
    ["Circle is connected.", GO_LIVE_ACTIONS],
    ["Replace Circle credentials", PANEL],
    ["Create treasury wallets", PANEL],
    ["Treasury wallets created:", GO_LIVE_ACTIONS],
    ["Every account already has a wallet.", GO_LIVE_ACTIONS],
    ["Counterparties are paid only at a real address.", PANEL],
    ["Fund the operating wallet, then go live", PANEL],
    ["Operating wallet", PANEL],
    ["select Arc Testnet, and paste this address", PANEL],
    ["USDC on chain:", PANEL],
    ["Refresh", PANEL],
    ["Going live cannot be undone from here; pausing the agent stops it paying.", PANEL],
    ["Take this workspace live?", PANEL],
    ["Real testnet USDC moves when the agent pays.", PANEL],
    ["Real USDC moves when the agent pays.", PANEL],
    ["The agent runs every 6 hours on its own.", PANEL],
    ["The workspace is no longer deleted when inactive.", PANEL],
    ["To stop it later, pause the agent from the console.", PANEL],
    ["This workspace is live.", GO_LIVE_ACTIONS],
    ["Live · paying on Arc testnet", PANEL],
    ["Live · paying on Arc mainnet", PANEL],
    ["Live · hosted testnet wallet on Arc", PANEL],
    ["Connect your own Circle account instead", PANEL],
    ["To use your own Circle account, start a new workspace.", PANEL],
    ["Go live", PANEL],
    ["Treasury", APP_NAV],
    ["Run cycle now", RUN],
    ["Approvals", APP_NAV],
    ["Pause agent", PAUSE],
    ["Resume agent", PAUSE],
    ["Could not read the balance from Circle; try again.", GO_LIVE_ACTIONS],
    ["Something went wrong; try again.", GO_LIVE_ACTIONS],
    // Path C, the owner's own wallet (wallet treasury W1, W3, W5-W11).
    ["Choose where the treasury lives", PANEL],
    ["Your own wallet", WALLET_CHOICE],
    ["Connect your wallet", WALLET_CHOICE],
    ["Your wallet is this workspace's treasury.", WALLET_ACTIONS],
    ["The agent's wallet was not created yet; create it below.", WALLET_ACTIONS],
    ["Set up your wallet as the treasury", WALLET_STEPS],
    ["Create the agent's wallet", WALLET_STEPS, "Create the agent&apos;s wallet"],
    ["Daily figure (USDC)", WALLET_STEPS],
    ["7-day figure (USDC)", WALLET_STEPS],
    ["Deploy from your wallet", WALLET_STEPS],
    ["Approve from your wallet", WALLET_STEPS],
    ["Cap (USDC)", WALLET_STEPS],
    ["Send 0.50 USDC for gas", WALLET_STEPS],
    ["Check your wallet, then go live", PANEL],
    ["Type mainnet to confirm", PANEL],
    ["Sent. Waiting for Arc mainnet to confirm it…", WALLET_STEPS, "Sent. Waiting for ${networkLabel} to confirm it…"],
    ["Your wallet", WALLET_STEPS],
    ["Approve and pay", APPROVAL_CARD],
    ["would pass the contract's daily limit of", PERSON_PAYMENT, "would pass the contract's ${which} limit of"],
    ["USDC paid so far.", PERSON_PAYMENT],
    ["can be paid from your wallet's contract.", PERSON_PAYMENT],
    ["Paying from your own wallet is not available for this workspace on this deployment.", WALLET_TREASURY],
    ["No wallet was found in this browser. Install a wallet such as MetaMask or Rabby, then reload the page.", WALLET_STEPS],
    ["You declined it in your wallet.", BROWSER_WALLET],
    ["The signature is too old; sign again.", WALLET_VERIFY],
    ["The message was signed by another wallet.", WALLET_VERIFY],
    ["That address is a contract, not a wallet in your browser. Use a wallet such as MetaMask or Rabby.", WALLET_TREASURY],
    ["first: it is this workspace's treasury.", WALLET_STEPS],
    ["Set a daily figure, a 7-day figure, or both, above 0 USDC. The 7-day figure cannot be below the daily one.", WALLET_TREASURY],
    ["That deployment was not sent from this workspace's wallet.", WALLET_VERIFY],
    ["The chain could not be read just now; nothing was recorded. Try again in a moment.", WALLET_TREASURY],
    ["Circle did not create the agent's wallet; nothing was recorded. Try again in a moment.", WALLET_TREASURY],
    // Path C with a passkey (passkey treasury K1-K10).
    ["Create a wallet with a passkey", PASSKEY_STEPS],
    ["Create with a passkey", PASSKEY_STEPS],
    ["Use a passkey you made before", PASSKEY_STEPS],
    ["Your passkey wallet is this workspace's treasury.", WALLET_ACTIONS],
    ["Set up your passkey wallet as the treasury", PASSKEY_STEPS],
    ["Add USDC to your wallet", PASSKEY_STEPS],
    ["Set up with one confirmation", PASSKEY_STEPS],
    ["Set up with your passkey", PASSKEY_STEPS],
    ["Create a recovery phrase", PASSKEY_STEPS],
    ["I wrote these twelve words down and keep them offline.", PASSKEY_STEPS],
    ["Your setup was sent", PASSKEY_STEPS],
    ["The wallet could not carry out the setup with what it holds. Add a little more USDC, then try again. Nothing was sent.", PASSKEY_LIB],
    ["did not carry out the setup; nothing was set up, and only its network fee was spent.", PASSKEY_LIB],
    ["The setup was sent, but it could not be recorded:", PASSKEY_LIB],
    ["Recovery is not available in this browser.", PASSKEY_LIB],
    ["Change what the agent may pay", "src/components/treasury/TreasuryWalletControls.tsx"],
    ["Change with your passkey", "src/components/treasury/TreasuryWalletControls.tsx"],
    ["Change from your wallet", "src/components/treasury/TreasuryWalletControls.tsx"],
    ["Stop the agent's payments", "src/components/treasury/TreasuryWalletControls.tsx"],
    ["Resume payments", "src/components/treasury/TreasuryWalletControls.tsx"],
    ["did not carry it out; only its network fee was spent.", "src/lib/treasury/pending-control.ts"],
    ["Give the cap in USDC, above 0, or leave it empty.", "src/lib/treasury/wallet-controls.ts"],
    ["That transaction failed, or this workspace's wallet did not send it; nothing was recorded.", "src/lib/treasury/wallet-treasury.ts"],
    ["That transaction is not this change on the contract; nothing was recorded.", "src/lib/treasury/wallet-treasury.ts"],
    ["That transaction is recorded already as another change; nothing was recorded.", "src/lib/treasury/wallet-treasury.ts"],
    ["The contract holds one now, and this page does not remove it.", "src/lib/treasury/wallet-controls.ts"],
    ["did not answer for the contract's figures; reload this page to change them.", "src/components/treasury/TreasuryWalletControls.tsx"],
    ["Your change was sent", "src/components/treasury/TreasuryWalletControls.tsx"],
    ["Check again", "src/components/treasury/TreasuryWalletControls.tsx"],
    ["The setup could not be checked just now; it is kept and not sent twice. Check again in a moment.", PASSKEY_LIB],
    ["That did not work. Nothing was sent. Try again in a moment.", PASSKEY_LIB],
    ["Register with your passkey", PASSKEY_STEPS],
    ["Skip: I understand that losing this passkey loses this wallet", PASSKEY_STEPS],
    ["Passkey wallets are not set up on this deployment.", PASSKEY_STEPS],
    ["The setup Vestiarion sent is not the one this page expected; nothing was signed.", PASSKEY_LIB],
    ["Use the passkey you made for it.", PASSKEY_LIB],
    ["No passkey was created. Nothing changed.", PASSKEY_LIB],
    ["The passkey was not used. Nothing changed.", PASSKEY_LIB],
    ["This browser cannot use passkeys. Use one that can, such as Chrome or Safari, or connect a wallet instead.", PASSKEY_LIB],
    ["Passkeys for Vestiarion wallets work only on www.vestiarion.xyz.", PASSKEY_LIB],
    ["The wallet does not hold enough USDC for this. Add a little more, then try again. Nothing was sent.", PASSKEY_LIB],
    ["The setup failed on chain; nothing was set up.", WALLET_TREASURY],
    ["The wallet has not approved its contract; nothing was recorded.", WALLET_TREASURY],
    ["Save a recovery phrase for the passkey wallet, or skip it, first.", GO_LIVE_LIBRARY],
    // Add USDC from another chain (docs/superpowers/specs/2026-10-08-add-usdc-from-another-chain-design.md B6, B7).
    ["Add USDC from another chain", "src/components/treasury/AddUsdcFromChain.tsx"],
    ["Amount (USDC)", "src/components/treasury/AddUsdcFromChain.tsx"],
    ["Circle's fee", "src/components/treasury/AddUsdcFromChain.tsx"],
    ["Arrives", "src/components/treasury/AddUsdcFromChain.tsx"],
    ["Forget this transfer", "src/components/treasury/AddUsdcFromChain.tsx"],
    ["Add more", "src/components/treasury/AddUsdcFromChain.tsx"],
    ["Enter the USDC to send with a point for decimals, such as 25 or 12.50, and at most 6 decimals.", "src/components/treasury/AddUsdcFromChain.tsx"],
    ["Circle's fee rose since you reviewed it. Check it above, then send again.", "src/components/treasury/AddUsdcFromChain.tsx"],
    ["From another chain, send a little more than this: Circle's fee comes out of what you send.", "src/components/treasury/PasskeyTreasurySteps.tsx", "From another chain, send a little more than this: Circle&apos;s fee comes out of what you send."],
    ["Your wallet is not on Base yet. Choose Review again: it switches to Base first.", "src/lib/inbound-usdc.ts", " yet. Choose Review again: it switches to "],
    ["Your wallet holds 4.50 USDC on Base: send at most that.", "src/lib/inbound-usdc.ts", ": send at most that."],
    ["Send more than Circle's fee, at most", "src/lib/inbound-usdc.ts"],
    ["Circle did not answer for the fee from Base. Try again in a moment.", "src/lib/inbound-usdc.ts", "Circle did not answer for the fee from "],
    ["Circle offers no fast transfer from Base to Arc mainnet just now. Try again later, or from another chain.", "src/lib/inbound-usdc.ts", " just now. Try again later, or from another chain."],
    ["Your wallet is on another chain now. Choose Send again: it switches to Base first.", "src/lib/inbound-usdc.ts", "Your wallet is on another chain now. Choose Send again: it switches to "],
    ["refused the approval. Your USDC did not leave your wallet.", "src/lib/inbound-usdc.ts"],
    ["has not confirmed the approval yet. Choose Send again in a minute: once it is confirmed, it is not asked for again.", "src/lib/inbound-usdc.ts"],
    ["refused the transfer. Your USDC did not leave your wallet.", "src/lib/inbound-usdc.ts"],
    ["Your wallet holds no ETH on Base to pay its gas. Add a little ETH there, then choose Review again.", "src/lib/inbound-usdc.ts", " to pay its gas. Add a little "],
    ["Your wallet does not hold enough ETH on Base for the gas. Add a little ETH there, then send again.", "src/lib/inbound-usdc.ts", " for the gas. Add a little "],
  ],
  // Projects, their budgets and the money set aside for each (project budgets P1-P9).
  "guides/projects": [
    ["Projects", APP_NAV],
    ["New project", PROJECTS_PAGE],
    ["Only an owner or admin of this workspace can make a project or change its budget.", PROJECTS_PAGE],
    ["Projects are not set up on this deployment yet.", PROJECTS_PAGE],
    ["Budget (USDC)", PROJECT_FORMS],
    ["Buffer (USDC)", PROJECT_FORMS],
    ["Part of the budget the agent keeps back: a bill that would reach into it waits for a person.", PROJECT_FORMS],
    ["Make project", PROJECT_FORMS],
    ["Bill to pay", NEW_MENU],
    ["Add milestone", "src/components/intake/MilestoneIntake.tsx"],
    ["Its money is set aside in the project's budget as it is added.", "src/components/projects/ProjectSelectField.tsx"],
    ["No project", "src/components/projects/ProjectSelectField.tsx"],
    ["Add to this project", PROJECT_PAGE],
    ["Put in this project", PROJECT_FORMS],
    ["Add to project", PROJECT_FORMS],
    ["Take out", PROJECT_FORMS],
    ["A project counts bills in USDC; this bill is in another currency.", PROJECT_WRITE],
    ["Set aside", PROJECT_VIEWS],
    ["Available", PROJECT_VIEWS],
    ["Commitments covered", PROJECT_VIEWS],
    ["Not set aside", PROJECT_VIEWS],
    ["Held for its budget", PROJECT_VIEWS],
    ["Collected", PROJECT_VIEWS],
    ["Bills and milestones", PROJECT_PAGE],
    ["Next 14 days", PROJECT_PAGE],
    ["The whole payment plan", PROJECT_VIEWS],
    ["Treasury for this project", PROJECT_VIEWS],
    ["Set aside, every project", PROJECT_VIEWS],
    ["Change budget", PROJECT_PAGE],
    ["Approve and pay", APPROVAL_CARD],
    ["PO reference", "src/components/intake/MilestoneIntake.tsx"],
    ["A bill for the same purchase order waits for a person, so the work is not paid twice.", "src/components/intake/MilestoneIntake.tsx"],
    ["Archive project", PROJECT_FORMS],
    ["Reopen project", PROJECT_FORMS],
    ["This project still has open bills or milestones. Pay, reject or move them before archiving it.", PROJECT_WRITE],
    ["project.budget_exceeded", "src/lib/agent/obligation-checks.ts"],
    ["obligation.duplicate_reference", "src/lib/projects/same-work.ts"],
    ["project_created", "src/lib/projects/model.ts"],
    ["project_changed", "src/lib/projects/model.ts"],
    ["project_assigned", "src/lib/projects/model.ts"],
  ],
  // Commissions on money received (commissions C2-C12).
  "guides/commissions": [
    ["Bills & receivables", APP_NAV],
    ["Receivables", INVOICES_PAGE],
    ["Open commissions", COMMISSION_VIEWS],
    ["Only an owner or admin of this workspace can set a commission plan or create a payable from it.", COMMISSION_SCREEN],
    ["Commissions are not set up on this deployment yet.", "src/app/o/[slug]/invoices/commissions/page.tsx"],
    ["A client pays this business, so it earns no commission. Choose a vendor or contractor.", COMMISSION_MODEL],
    ["New plan", COMMISSION_SCREEN],
    ["A vendor or contractor on file who earns the commission.", COMMISSION_FORMS],
    ["Rate (%)", COMMISSION_FORMS],
    ["Hold window (days)", COMMISSION_FORMS],
    ["How long after the money is applied a commission waits before it can be paid.", COMMISSION_FORMS],
    ["Commission on", COMMISSION_FORMS],
    ["Net: the money that arrived on Arc", COMMISSION_MODEL],
    ["Gross: also what was recorded as a fee on the invoice", COMMISSION_MODEL],
    ["A few cents lost on the way still earn their commission.", COMMISSION_FORMS],
    ["Deals it covers", COMMISSION_FORMS],
    ["Every deal", COMMISSION_FORMS],
    ["Chosen deals", COMMISSION_FORMS],
    ["The agreement's name or number, named on each payable.", COMMISSION_FORMS],
    ["Member who is this partner", COMMISSION_FORMS],
    ["That person can never approve this partner's payout, nor change its plan.", COMMISSION_FORMS],
    ["Save plan", COMMISSION_FORMS],
    ["Change plan", COMMISSION_SCREEN],
    ["Save new version", COMMISSION_FORMS],
    ["End plan", COMMISSION_FORMS],
    ["Ended plans", COMMISSION_SCREEN],
    ["Apply payments", "src/components/ApplyPayments.tsx"],
    ["To review", COMMISSION_SCREEN],
    ["Due now", COMMISSION_VIEWS],
    ["Held", COMMISSION_VIEWS],
    ["In payables", COMMISSION_VIEWS],
    ["Waiting for the agent", COMMISSION_VIEWS],
    ["Waiting in Approvals", COMMISSION_VIEWS],
    ["Rejected: back to review", COMMISSION_VIEWS],
    ["Create payable", COMMISSION_FORMS],
    ["One payable for every commission due now. The agent decides it like any other bill, under every guardrail, and the partner cannot approve it.", COMMISSION_FORMS],
    ["The commissions due changed since this page was read. Reload the page to see them as they are now.", COMMISSION_MODEL],
    ["Carried forward", COMMISSION_VIEWS],
    ["This payable pays your own commission, so someone else must approve it.", "src/lib/agent/approvals.ts"],
    [
      "If the agent holds this payable, no one can approve it: you create it, and the only other person who can approve payments is the partner it pays. Give the partner a role that does not approve payments, or add another approver. The agent can still pay it on its own, within your limits.",
      COMMISSION_SCREEN,
    ],
    ["This commission is yours, so someone else sets its plan and creates its payable.", COMMISSION_MODEL],
    ["commission_plan_set", COMMISSION_MODEL],
    ["commission_plan_ended", COMMISSION_MODEL],
    ["commission_accrued", COMMISSION_MODEL],
    ["commission_adjusted", COMMISSION_MODEL],
    ["commission_payable_created", COMMISSION_MODEL],
  ],
  // Deals on Bills & receivables (deal schedule design D1-D16).
  "guides/deals": [
    ["Bills & receivables", APP_NAV],
    ["New deal", NEW_MENU],
    ["Only an owner or admin of this workspace can release, change or cancel a deal.", DEAL_PAGE],
    ["Deals are not set up on this deployment yet.", DEALS_SECTION],
    ["Terms (days)", DEAL_FORM],
    ["External reference", DEAL_FORM],
    ["How it is billed", DEAL_FORM],
    ["Deposit and balance", DEAL_FORM],
    ["Deposit (%)", DEAL_FORM],
    ["Delivery date", DEAL_FORM],
    ["Deposit (30%)", "src/lib/deals/schedule.ts", "Deposit ("],
    ["Balance on delivery", "src/lib/deals/schedule.ts"],
    ["Equal milestones", DEAL_FORM],
    ["Monthly retainer", DEAL_FORM],
    ["Day of the month", DEAL_FORM],
    ["31 is each month's last day when it is shorter.", DEAL_FORM],
    ["Custom lines", DEAL_FORM],
    ["Includes 0.01 from rounding", DEAL_FORM, " from rounding"],
    ["Edit lines", DEAL_FORM],
    ["Add a line", DEAL_FORM],
    ["The lines add up to 9,000.00 USDC; the deal is 10,000.00 USDC: 1,000.00 USDC short.", "src/lib/deals/schedule.ts", "The lines add up to "],
    ["Back to the template", DEAL_FORM],
    ["Release each line on its invoice day", DEAL_FORM],
    ["Confirm deal", DEAL_FORM],
    ["Release now", DEAL_CONTROLS],
    ["Stop releasing on invoice days", DEAL_CONTROLS],
    ["Deal · Website rebuild · Balance on delivery", INVOICES_PAGE, "Deal · "],
    ["Open the deal", INVOICES_PAGE],
    ["Receivable not made", DEAL_SCHEDULE],
    ["Release again", DEAL_CONTROLS],
    ["Paid in full", DEALS_SECTION],
    ["Credit owed", DEAL_SCHEDULE],
    ["Replaced and cancelled lines", DEAL_SCHEDULE],
    ["Change deal", DEAL_PAGE],
    ["Lines not invoiced yet", DEAL_CHANGE],
    ["Propose a correction", DEAL_CHANGE],
    ["Price change", "src/lib/deals/revision.ts"],
    ["Credit for price change", "src/lib/deals/revision.ts"],
    ["Lines already released, and their receivables, stay as they are.", DEAL_CHANGE],
    ["Save as version 2", DEAL_CHANGE, "Save as version "],
    ["A released line stays as it is. Change the lines not invoiced yet, or add a correcting line.", "src/lib/deals/revision.ts"],
    ["Cancel deal", DEAL_CONTROLS],
    ["Reopen deal", DEAL_PAGE],
    ["Money expected in", PAYMENT_PLAN],
    ["Safe to spend today", "src/components/vx/CashOutlook.tsx"],
    // A deal's costs and its cash readiness (deal cash readiness K1-K8).
    ["Costs", DEAL_COSTS],
    ["Add a cost", DEAL_COSTS],
    ["What it is", DEAL_COST_CONTROLS],
    ["Who it is for", DEAL_COST_CONTROLS],
    ["Nobody named yet", DEAL_COST_CONTROLS],
    ["Expected to leave on", DEAL_COST_CONTROLS],
    ["No document yet", DEAL_COST_CONTROLS],
    ["Add cost", DEAL_COST_CONTROLS],
    ["Remove", DEAL_COST_CONTROLS],
    ["Removed costs", DEAL_COSTS],
    ["Link", DEAL_COST_CONTROLS],
    ["Cash readiness", DEAL_CASH],
    ["Collected to date", DEAL_CASH],
    ["Paid out to date", DEAL_CASH],
    ["Short by 1,240.00 USDC on Oct 20, 2026", DEAL_CASH, "Short by "],
    ["No cash gap", DEAL_CASH],
    ["Not enough data", DEAL_CASH],
    ["Estimated margin", DEAL_CASH],
    ["Try a different deposit", DEAL_CASH],
    ["Deposit (%)", DEAL_CASH],
    ["With this try: no cash gap. Now: short by 1,240.00 USDC on Oct 20, 2026.", DEAL_CASH, "With this try: "],
    ["Back to the deal", DEAL_CASH],
    ["Short 1,240.00 USDC on Oct 20, 2026", "src/lib/deals/cash.ts", "`Short "],
    ["No costs entered", "src/lib/deals/cash.ts"],
  ],
  // The payment plan on Bills & receivables (payment plan design P1-P14).
  "guides/payment-plan": [
    ["Bills & receivables", APP_NAV],
    ["Payment plan", PAYMENT_PLAN],
    ["Cash now", PAYMENT_PLAN],
    ["Safe to spend today", "src/components/vx/CashOutlook.tsx"],
    ["Cushion", PAYMENT_PLAN],
    ["15% of what leaves within 7 days", PAYMENT_PLAN],
    ["Lowest balance with this plan", PAYMENT_PLAN],
    ["Not covered by the cash", PAYMENT_PLAN],
    ["Discounts this plan would take", PAYMENT_PLAN],
    ["An estimate, if paid as planned", PAYMENT_PLAN],
    ["Sandbox: the balance is simulated.", PAYMENT_PLAN],
    ["Listed, not counted", PAYMENT_PLAN],
    ["May be the same payment", PAYMENT_PLAN],
    ["Overdue since Oct 9, 2026: first in line today.", PLANNER, ": first in line today."],
    ["Pays on Oct 14, 2026, the discount's last day, to take the 1% early-payment discount (6.40 USDC); the balance stays above the cushion.", PLANNER, "the discount's last day, to take the "],
    ["would take the balance under the cushion", PLANNER],
    ["would leave", PLANNER],
    ["would be short of cash", PLANNER],
    ["the reserve's yield until then", PLANNER],
    ["Balance after", PAYMENT_PLAN],
    ["Short of cash", PAYMENT_PLAN],
    ["Under the cushion", PAYMENT_PLAN],
    ["Over the agent's limit", PAYMENT_PLAN],
    ["Above payment limit", PAYMENT_PLAN],
    ["Two approvals", PAYMENT_PLAN],
    ["High risk", PAYMENT_PLAN],
    ["Due date unreadable", PAYMENT_PLAN],
    ["Waits for a person", PAYMENT_PLAN],
    ["Decide in Approvals", PAYMENT_PLAN],
    ["Not decided by the agent yet", PAYMENT_PLAN],
    ["The agent decides it again at its next cycle", PAYMENT_PLAN],
    ["Cash effect", PAYMENT_PLAN],
    ["As scheduled now", PAYMENT_PLAN],
    ["With this plan", PAYMENT_PLAN],
    ["Projected, before any receivable arrives.", PAYMENT_PLAN],
    ["A balance under the cushion is in bold.", PAYMENT_PLAN],
    ["Approve", PLAN_CONTROLS],
    ["Approve all shown", PLAN_CONTROLS],
    ["You created this bill, so someone else must approve its day.", PAYMENT_PLAN],
    ["You created this bill, so someone else must approve its day.", PLAN_COMMAND],
    ["Clear what stops it before approving its day.", PAYMENT_PLAN],
    ["Moved 2 payments. The agent checks each again on its day before it pays.", PLAN_COMMAND, " payments. The agent checks each again on its day before it pays."],
    ["The plan changed since it was shown. Look at the new plan, then approve again.", PLAN_COMMAND],
    ["This bill changed a moment ago. Look at the new plan.", PLAN_COMMAND],
    ["Together with the moves just made", PLAN_COMMAND],
    ["A cycle is running. Try again in a minute, once it has finished.", PLAN_COMMAND],
    ["payment_rescheduled", PLAN_APPLY],
    ["A person moved its payment to", DECISION_TRAIL],
    ["from the payment plan", DECISION_TRAIL],
    ["The balance is not fresh", PAYMENT_PLAN],
    ["Refresh balance", PLAN_CONTROLS],
    ["The plan below uses the last figures read. Approving is off until they are fresh.", PAYMENT_PLAN],
    ["Part of the plan could not be read", PAYMENT_PLAN],
    ["Last 30 days", PAYMENT_PLAN],
    ["Counted from what was paid and recorded, not from a plan.", PAYMENT_PLAN],
    ["Paid by the due day", PAYMENT_PLAN],
    ["Overdue now", PAYMENT_PLAN],
    ["Discounts taken", PAYMENT_PLAN],
    ["Days moved by a person", PAYMENT_PLAN],
  ],
  // Where a payment is (settlement lifecycle L7): the card's stages, Treasury's payments in flight, a receipt's status.
  "guides/where-a-payment-is": [
    ["Bills & receivables", APP_NAV],
    ["How the agent decided", "src/components/vx/DecisionTrail.tsx"],
    ["Where the payment is", SETTLEMENT_TRACK],
    ["Proposed", SETTLEMENT_TRACK],
    ["The agent decided to pay it.", SETTLEMENT_TRACK],
    ["A person chose to pay it.", SETTLEMENT_TRACK],
    ["Authorized", SETTLEMENT_TRACK],
    ["Code's checks passed, so the agent could pay it on its own.", SETTLEMENT_TRACK],
    ["A person approved it.", SETTLEMENT_TRACK],
    ["Two people approved it.", SETTLEMENT_TRACK],
    ["Submitted", SETTLEMENT_TRACK],
    ["Vestiarion sent it to Circle.", SETTLEMENT_TRACK, "Vestiarion sent it to Circle${which}."],
    ["Vestiarion simulated sending it.", SETTLEMENT_TRACK, "Vestiarion simulated sending it${which}."],
    ["Pending", SETTLEMENT_TRACK],
    ["Circle confirmed the burn on Arc testnet; the mint on Base Sepolia is not recorded yet", SETTLEMENT_TRACK, "} is not recorded yet`"],
    ["the burn that pays the payee has not been sent yet", SETTLEMENT_TRACK],
    ["Confirmed", SETTLEMENT_TRACK],
    ["In the payee's wallet", SETTLEMENT_TRACK],
    ["Moving it to a bank is the payee's own step, which Vestiarion does not see.", SETTLEMENT_TRACK],
    ["A simulated payment reaches no wallet.", SETTLEMENT_TRACK],
    ["Reconciled", SETTLEMENT_TRACK],
    ["The bill is marked paid with this transaction, and a signed entry records it.", SETTLEMENT_TRACK],
    ["Not yet.", SETTLEMENT_TRACK],
    ["Not recorded here.", SETTLEMENT_TRACK],
    ["The payee was not paid.", SETTLEMENT_TRACK],
    ["Cancelled: Circle cancelled it. The payee was not paid.", SETTLEMENT_TRACK],
    ["Not sent: it stopped before Circle took the transfer", SETTLEMENT_TRACK],
    ["(Circle: SENT, as of Oct 11, 2026, 10:25 UTC)", SETTLEMENT_TRACK, "as of ${asOf}"],
    ["Approve and pay", APPROVAL_CARD],
    ["Pay now", HELD_ACTIONS],
    ["Earlier attempts", SETTLEMENT_TRACK],
    ["Outcome unknown", SETTLEMENT_TRACK],
    [
      "Circle did not answer when this payment was sent, so it may have taken the transfer. Vestiarion looks for it on Circle before anything else is sent, and sends a new transfer only once Circle shows none.",
      SETTLEMENT_TRACK,
    ],
    ["is asked for again under the same payment key, which Circle takes only once, so it is never sent twice.", SETTLEMENT_TRACK],
    ["Outcome unknown · checking with Circle", SETTLEMENT_TRACK, " · checking with Circle"],
    ["waiting for a person in Approvals", SETTLEMENT_TRACK],
    ["Nothing checks it on its own now", SETTLEMENT_TRACK],
    ["Circle could not be read just now; nothing is sent again until it answers.", SETTLEMENT_TRACK],
    ["Gateway reported it failed", SETTLEMENT_TRACK],
    ["Nothing checks it on its own: check with Circle whether it was minted.", SETTLEMENT_TRACK],
    ["Approvals", APP_NAV],
    ["Confirmed, but the bill is not marked paid yet: the agent's next cycle marks it.", SETTLEMENT_TRACK],
    ["Approve and pay in Approvals records it.", SETTLEMENT_TRACK],
    ["Pay now on Contractors records it.", SETTLEMENT_TRACK],
    ["The bill is marked paid, but Circle has not confirmed this transfer.", SETTLEMENT_TRACK],
    ["The bill is marked paid with another transaction than this one.", SETTLEMENT_TRACK],
    ["The bill is marked paid with this transaction, but no signed entry names it.", SETTLEMENT_TRACK],
    ["The signed entry that records it is older than the entries this page reads, so it is not checked here.", SETTLEMENT_TRACK],
    ["A confirmed transfer cannot be charged back or reversed. A refund would be a new transfer back, a separate payment.", SETTLEMENT_TRACK],
    ["Treasury", APP_NAV],
    ["Payments in flight", IN_FLIGHT],
    ["Sent and not confirmed by Circle yet, the oldest first.", IN_FLIGHT],
    ["past the 15 min wait", IN_FLIGHT, " · past the ${stuckAfterMinutes} min wait"],
    ["Not matching the books", IN_FLIGHT],
    ["Contractors", APP_NAV],
    ["Status", RECEIPT_VIEW],
    ["Confirmed by Circle:", RECEIPT_VIEW],
    ["Not reconciled just now:", RECEIPT_STATUS],
    ["Not reconciled", RECEIPT_STATUS],
    ["A check below does not pass, so it is not reconciled.", RECEIPT_STATUS],
    ["Agent vs what really happened", ACTUALS],
  ],
  // The runbook for payments that do not settle (payment exceptions E5, E6): where they show, and what paying does first.
  // Each state's own words are pinned against src/lib/payment-exceptions.ts by tests/payment-exceptions.test.ts.
  "guides/payment-exceptions": [
    ["Bills & receivables", APP_NAV],
    ["Where the payment is", SETTLEMENT_TRACK],
    ["What to do", SETTLEMENT_TRACK],
    ["Who acts", SETTLEMENT_TRACK],
    ["Already done", SETTLEMENT_TRACK],
    ["Trail", SETTLEMENT_TRACK],
    ["Circle id", SETTLEMENT_TRACK],
    ["Read the runbook", SETTLEMENT_TRACK],
    ["Treasury", APP_NAV],
    ["Payments in flight", IN_FLIGHT],
    ["What to do:", IN_FLIGHT],
    ["Approvals", APP_NAV],
    ["Approve and pay", APPROVAL_CARD],
    ["Fix what Circle names before approving, such as adding USDC to the operating wallet.", APPROVAL_CARD],
    ["Circle did not answer when this payment was sent", APPROVAL_CARD],
    ["Return to agent", APPROVAL_CARD],
    ["Contractors", APP_NAV],
    ["Pay now", HELD_ACTIONS],
    ["Close without paying", HELD_ACTIONS],
    ["Circle did not answer when its transfer was sent", MILESTONE_DECISIONS],
    ["Outcome unknown", EVIDENCE_CHAIN],
    ["Not sent", EVIDENCE_CHAIN],
    ["Gateway reported it failed", EVIDENCE_CHAIN],
    ["What to do:", STUCK_EMAIL],
    ["Check the payment of 12.50 USDC to Jiren already sent?", PAYMENT_EXCEPTIONS, "Check the payment of ${what} already sent?"],
    ["Check it", PAYMENT_EXCEPTIONS],
    ["Checking the transfer already sent to Jiren", PAYMENT_EXCEPTIONS, "Checking the transfer already sent to ${payee}"],
    ["Look for the earlier payment of 12.50 USDC to Jiren first?", PAYMENT_EXCEPTIONS, "Look for the earlier payment of ${what} first?"],
    ["Look first", PAYMENT_EXCEPTIONS],
    ["Looking for the earlier transfer to Jiren on Circle first", PAYMENT_EXCEPTIONS, "Looking for the earlier transfer to ${payee} on Circle first"],
    ["Vestiarion looked for the earlier transfer on Circle first: Circle has not listed it yet, so nothing was sent.", "src/lib/agent/approvals.ts", "${looked}: Circle has not listed it yet, so nothing was sent."],
    ["Vestiarion started sending this payment and Circle has not answered for over two minutes: it may still be sending, or its answer was lost.", APPROVAL_CARD],
    ["Check the payment already sent?", PAYMENT_EXCEPTIONS],
    ["Look for the earlier payment first?", PAYMENT_EXCEPTIONS],
    ["Looks for the earlier transfer on Circle first: records it if Circle has it, and sends the payment only once Circle shows none.", PAYMENT_EXCEPTIONS],
    ["Checks the transfer already sent with Circle and records it: nothing new is sent.", PAYMENT_EXCEPTIONS],
    ["A confirmed transfer cannot be charged back or reversed. A refund would be a new transfer back, a separate payment.", SETTLEMENT_TRACK],
  ],
  "guides/try-a-rule": [
    ["Try it on past decisions", RULE_TRIAL_COPY],
    ["Counterparties", APP_NAV],
    ["Edit limit", LIMIT_EDIT],
    ["Payment limit (USDC)", LIMIT_EDIT],
    ["Settings", APP_NAV],
    ["Two approvals", TWO_APPROVALS_PANEL],
    ["Payments above (USDC)", TWO_APPROVALS_PANEL],
    ["Treasury", APP_NAV],
    ["Agent spending limit", BUDGET_PANEL],
    ["Change limit", BUDGET_PANEL],
    ["Per day (USDC)", BUDGET_PANEL],
    ["Per 7 days (USDC)", BUDGET_PANEL],
    ["Past decisions from", RULE_TRIAL_COPY],
    ["Last 30 days", RULE_TRIAL, "Last {days} days"],
    ["Last 90 days", RULE_TRIAL, "Last {days} days"],
    ["In force now", RULE_TRIAL],
    ["Trying", RULE_TRIAL],
    ["Unchanged", RULE_TRIAL_COPY],
    ["Would now be paid", RULE_TRIAL_COPY],
    ["Would now be held", RULE_TRIAL_COPY],
    ["Would now need two people", RULE_TRIAL_COPY],
    ["Can't tell", RULE_TRIAL_COPY],
    ["Apply this figure", RULE_TRIAL_COPY],
    ["Save limit", LIMIT_EDIT],
    ["Save", TWO_APPROVALS_PANEL],
    ["This counterparty's limit changed since you tried it. Try it again.", "src/lib/counterparty-limit.ts"],
    ["The figure for two approvals changed since you tried it. Try it again.", "src/lib/approval-policy.ts"],
    ["The agent's spending limit changed since you tried it. Try it again.", "src/lib/agent-budget.ts"],
    ["counterparty_limit_changed", "src/lib/counterparty-limit.ts"],
    ["approval_policy_changed", "src/lib/approval-policy.ts"],
    ["agent_budget_changed", "src/lib/agent-budget.ts"],
    ["To turn it off, choose Turn off.", TWO_APPROVALS_PANEL],
    ["Turn off", TWO_APPROVALS_PANEL],
    ["This window holds too many decisions to try at once. Try the last 30 days.", REPLAY_READ],
    ["The agent pays it once a person agrees, in shadow mode", REPLAY_READ],
    // A payment the agent made on its own to an earned vendor (earned vendors AL22).
    ["The agent pays it on its own, for an earned vendor", REPLAY_READ],
  ],
  "guides/first-payment": [
    // A payee link that asks for the payee's invoice, or lets it choose its chain (payee invoice link P1, P5).
    ["Also ask for their invoice", PAYEE_LINK],
    ["Let them choose where they are paid", PAYEE_LINK],
    ["Waiting for review", "src/components/bills/BillsSummary.tsx"],
    ["Invoice from", CAPTURE_MODEL],
    ["sent it through their payee link", CAPTURE_REVIEW],
    ["Review and add as bill", CAPTURE_REVIEW],
    ["payee_invoice_submitted", "src/lib/platform/payee-invoices.ts"],
    ["counterparty_address_kept", PAYEE_LINKS_LIBRARY],
    ["Waiting for their invoice", PAYEE_LINK],
    // Ask every payee at once (ask every payee A1-A5).
    ["Ask every payee for an address", "src/components/intake/AskEveryPayee.tsx"],
    ["Ask N for an address", "src/components/intake/AskEveryPayee.tsx", "Ask {count} for an address"],
    ["By email to", "src/components/intake/AskEveryPayee.tsx"],
    ["No email: copy its link", "src/components/intake/AskEveryPayee.tsx"],
    ["Send the links", "src/components/intake/AskEveryPayee.tsx"],
    ["Not made", "src/components/intake/AskEveryPayee.tsx"],
    ["payee_addresses_requested", "src/lib/address-requests.ts"],
    // Who may not approve a first payment alone (new payee check N4; independent review, 2026-10-15).
    ["You gave this payee's address", APPROVAL_CARD],
    ["You asked for this address with a payee link", APPROVAL_CARD],
    ["Another member must confirm this address first", APPROVAL_CARD],
    ["You confirmed this address", APPROVAL_CARD],
    // A resubmission held as a new payee: its note, as the reasoning reads it (`noteSentence`).
    ["Not sent again: this is the first payment to this address", "src/lib/reasoning-copy.ts", "Not sent again: "],
    ["this is the first payment to this address, and only one person stands behind it — another person approves it", "src/lib/agent/orchestrator.ts"],
    ["Create the workspace", GETTING_STARTED],
    ["Add or import a first bill", GETTING_STARTED],
    ["Set or confirm the limits", GETTING_STARTED],
    ["Keep these limits", CHECKLIST],
    ["Don't show again", CHECKLIST],
    ["Get started as an approver", ROLE_CHECKLISTS],
    ["Open Approvals", ROLE_CHECKLISTS],
    ["Read why a bill is held", ROLE_CHECKLISTS],
    ["Decide it, or send it back", ROLE_CHECKLISTS],
    ["Get started as an accountant", ROLE_CHECKLISTS],
    ["An owner of this workspace does this step.", CHECKLIST],
    ["Why it was paid", EVIDENCE_PATHS],
    ["Evidence so far", EVIDENCE_PATHS],
    ["The whole chain, from purchase order to receipt", EVIDENCE_PATHS],
    ["Add a supplier", GETTING_STARTED],
    ["See the agent's decision", GETTING_STARTED],
    ["To pay on Arc", GETTING_STARTED],
    ["Jurisdiction", COUNTERPARTY_FORM],
    ["Does this supplier send you purchase orders?", COUNTERPARTY_FORM],
    ["Add a counterparty first — every invoice is against one.", INVOICE_FORM],
    ["is not one of your counterparties yet.", DOCUMENT_TAB],
    ["Add a counterparty", DOCUMENT_TAB],
    // A bill before its payee's address (counterparty.no_address), from the card and from Approve and pay.
    ["The agent decides it again on its own once the counterparty has an address and a person has confirmed it.", "src/lib/next-step.ts"],
    ["This payee has no payment address yet. Add it on Counterparties, or ask them for it with a one-time link.", "src/lib/agent/approvals.ts"],
    ["View transaction", "src/components/payment-toast.tsx"],
    ["Payment approved", "src/components/payment-toast.tsx"],
    ["Payment confirmed", "src/components/payment-toast.tsx"],
    ["Payment processing", "src/components/payment-toast.tsx"],
    // Paid only once Circle confirms it; submitted until then; simulated in a sandbox (settlement lifecycle I17).
    ["Payment simulated", "src/components/payment-toast.tsx"],
    ["Confirmed by Circle on", "src/components/payment-toast.tsx"],
    ["waiting for Circle to confirm it on Arc testnet", "src/lib/agent-activity.ts", "waiting for Circle to confirm it on ${networkProfile(network).label}"],
    ["in the sandbox (simulated)", "src/lib/agent-activity.ts"],
    ["Circle confirmed it on Arc testnet", "src/lib/agent-activity.ts", "Circle confirmed it on ${networkProfile(refs.network).label}"],
    ["marked this invoice paid. Thank you.", "src/app/pay/[token]/page.tsx"],
    ["Money you owe", "src/components/intake/InvoiceIntake.tsx"],
    ["USYC reserve", "src/lib/next-step.ts"],
    ["The agent decides it again on its own once cash comes in: USDC added to the operating wallet, or brought back from the reserve.", "src/lib/next-step.ts"],
    ["Service budget", "src/components/ServiceBudgetPanel.tsx"],
    ["Manage", "src/components/ServiceBudgetPanel.tsx"],
    ["Add to the budget", "src/components/ServiceBudgetPanel.tsx"],
    ["service_budget_funded", "src/lib/circle/gateway-funding.ts"],
    ["service_purchased", "src/lib/agent/services.ts"],
    ["service_purchase_refused", "src/lib/agent/services.ts"],
    ["service_purchase_failed", "src/lib/agent/services.ts"],
    ["addressHistory", "src/lib/agent/orchestrator.ts"],
    ["Suggested by the agent", "src/app/o/[slug]/approvals/page.tsx"],
    ["Accept", "src/components/ProposalCard.tsx"],
    ["Dismiss", "src/components/ProposalCard.tsx"],
    ["policy_proposal_made", "src/lib/agent/proposals.ts"],
    ["policy_proposal_accepted", "src/lib/policy-proposals.ts"],
    ["policy_proposal_dismissed", "src/lib/policy-proposals.ts"],
    ["Recurring", NEW_MENU],
    ["Recurring payments", "src/components/vx/RecurringSummary.tsx"],
    ["Pay", "src/components/intake/RecurringPayableIntake.tsx"],
    ["For", "src/components/intake/RecurringPayableIntake.tsx"],
    ["Amount each period", "src/components/intake/RecurringPayableIntake.tsx"],
    ["Every", "src/components/intake/RecurringPayableIntake.tsx"],
    ["First due date", "src/components/intake/RecurringPayableIntake.tsx"],
    ["Last due date", "src/components/intake/RecurringPayableIntake.tsx"],
    ["Contract or PO reference", "src/components/intake/RecurringPayableIntake.tsx"],
    ["Set up recurring payment", "src/components/intake/RecurringPayableIntake.tsx"],
    ["Delivered every period", "src/components/intake/RecurringPayableIntake.tsx"],
    ["Stop", "src/components/intake/RecurringPayableIntake.tsx"],
    ["Two approvals", "src/components/TwoApprovalsPanel.tsx"],
    ["Payments above (USDC)", "src/components/TwoApprovalsPanel.tsx"],
    ["Two approvals need two people who can approve payments. Add an approver on Members first.", "src/lib/approval-policy.ts"],
    ["approval_policy_changed", "src/lib/approval-policy.ts"],
    ["workspace.two_approvals", "src/lib/two-approvals.ts"],
    ["No one has approved it yet.", "src/lib/two-approvals.ts"],
    ["approval_given", "src/lib/agent/approvals.ts"],
    ["milestone_approval_given", "src/lib/agent/milestone-decisions.ts"],
    ["Approved. One more approval, by another person, pays it.", "src/lib/two-approvals.ts"],
    ["You approved it", "src/components/ApprovalCard.tsx"],
    ["Needs a second approver", "src/components/ApprovalCard.tsx"],
    ["Turn off two approvals?", "src/components/TwoApprovalsPanel.tsx"],
    [", comes on top, from the Gateway balance.", "src/components/ApprovalCard.tsx"],
    [" USDC comes back from the USYC reserve first.", "src/components/ApprovalCard.tsx"],
    [" USDC came back from the USYC reserve first.", "src/lib/agent/liquidity.ts"],
    ["recurring_payable_created", "src/lib/recurring-payables.ts"],
    ["recurring_payable_stopped", "src/lib/recurring-payables.ts"],
    ["recurring_invoice_created", "src/lib/agent/recurring.ts"],
    ["Agent spending limit", "src/components/AgentBudgetPanel.tsx"],
    ["Set limit", "src/components/AgentBudgetPanel.tsx"],
    ["Per day (USDC)", "src/components/AgentBudgetPanel.tsx"],
    ["Per 7 days (USDC)", "src/components/AgentBudgetPanel.tsx"],
    ["Save limit", "src/components/AgentBudgetPanel.tsx"],
    ["On Arc", "src/components/AgentBudgetPanel.tsx"],
    ["Enforce on Arc", "src/components/AgentBudgetPanel.tsx"],
    ["Finish enforcing on Arc", "src/components/AgentBudgetPanel.tsx"],
    ["Paid through it today", "src/components/AgentBudgetPanel.tsx"],
    ["In the last 7 days", "src/components/AgentBudgetPanel.tsx"],
    ["Turn off on Arc", "src/components/AgentBudgetPanel.tsx"],
    ["workspace.onchain_limit_route", "src/lib/agent/guardrails.ts"],
    ["spending_limit_enforced", "src/lib/circle/spending-limit-setup.ts"],
    ["spending_limit_unenforced", "src/lib/circle/spending-limit-setup.ts"],
    ["agent_budget_changed", "src/lib/agent-budget.ts"],
    // The limit keeps a figure while the agent pays earned vendors on its own (earned vendors AL21).
    ["Keep a daily or 7-day figure while the agent pays earned vendors on its own, or have an owner turn that off first, under Earned vendors in Settings.", "src/lib/agent-budget.ts"],
    ["workspace.outflow_budget", "src/lib/agent/guardrails.ts"],
    ["the agent's spending limit has room for it again", "src/lib/agent/follow-up.ts"],
    ["Screening match", SCREENING_MATCH],
    ["Not this person", SCREENING_MATCH],
    ["Screen again", SCREENING_MATCH],
    ["This match was recorded before Vestiarion kept every possible match.", SCREENING_MATCH],
    ["Dismiss the match", SCREENING_MATCH],
    ["Get paid on Arc", PAY_LINK_CONTROL],
    ["Copy link", PAY_LINK_CONTROL],
    ["I have paid", PAYMENT_CHECK],
    ["Receivables", INVOICES_PAGE],
    ["Counterparties", APP_NAV],
    ["Add counterparty", COUNTERPARTIES_PAGE],
    ["Only an owner or admin of this workspace can add counterparties.", COUNTERPARTIES_PAGE],
    ["Legal or trading name", COUNTERPARTY_FORM],
    ["Payment limit (USDC)", COUNTERPARTY_FORM],
    ["Another chain is paid from Arc through CCTP, for a fee", COUNTERPARTY_FORM],
    ["Another chain is paid from Arc through CCTP, for a fee; from your own wallet, version 2 of its contract pays it", COUNTERPARTY_FORM],
    ["Only USDC on Arc mainnet can be paid from your wallet's contract.", "src/lib/treasury/person-payment.ts", "can be paid from your wallet's contract."],
    ["Payment address", COUNTERPARTY_FORM],
    ["Optional until payment setup", COUNTERPARTY_FORM],
    ["Jurisdiction", COUNTERPARTY_FORM],
    ["Add and screen", COUNTERPARTY_FORM],
    ["added and screened:", INTAKE_ACTIONS],
    ["A payment to a counterparty without one is held for review.", PANEL],
    ["Bills & receivables", APP_NAV],
    ["Bill to pay", NEW_MENU],
    ["Needs you", BILLS_VIEW],
    ["Upcoming", BILLS_VIEW],
    ["Scheduled", BILLS_VIEW],
    ["Paid and closed", BILLS_VIEW],
    ["Waiting for review", BILLS_SUMMARY],
    ["Import a list", NEW_MENU],
    ["From a document", NEW_MENU],
    ["Or paste the invoice's text", DOCUMENT_TAB],
    ["Read invoice", DOCUMENT_TAB],
    ["The amount the model gave is not in the document, so it was left blank.", DOCUMENT_TAB],
    ["A document cannot say this; tick it only if you received them.", INVOICE_FORM],
    ["which can also mean", DOCUMENT_NORMALIZE],
    ["Check it against the invoice.", DOCUMENT_NORMALIZE],
    ["check this amount before you add it.", INVOICE_FORM],
    ["This PDF has no text to read; it may be a scan. Paste the invoice's text instead.", DOCUMENT_READ],
    ["This PDF could not be read. Paste the invoice's text instead.", DOCUMENT_READ],
    ["PDFs attached to the email after the first three were not read.", DOCUMENT_DRAFT],
    [
      "There is no text to read in the email or the first three PDFs attached to it, and the PDFs after those were not read. Choose the invoice's PDF on its own, or paste its text.",
      DOCUMENT_READ,
    ],
    ["The invoice could not be read. Try again in a moment.", DOCUMENT_ACTION],
    ["Gateway balance", GATEWAY_PANEL],
    ["Amount to move from the operating wallet (USDC)", GATEWAY_PANEL],
    ["Fund Gateway", GATEWAY_PANEL],
    ["Share receipt", RECEIPT_CONTROL],
    ["Receipt shared", RECEIPT_CONTROL],
    ["New link", RECEIPT_CONTROL],
    ["Stop sharing", RECEIPT_CONTROL],
    ["Signed by the paying workspace", RECEIPT_VIEW],
    ["Recorded when it was paid", RECEIPT_VIEW],
    ["Check it yourself", RECEIPT_VIEW],
    ["Direction", INVOICE_FORM],
    ["Payable", INVOICE_FORM],
    ["Amount", INVOICE_FORM],
    ["Currency", INVOICE_FORM],
    ["A EURC payable is paid in EURC, and checked against the payment limit at its USDC value.", INVOICE_FORM],
    ["USDC value", MAP],
    ["no rate", MAP],
    ["Due date", INVOICE_FORM],
    ["Memo", INVOICE_FORM],
    ["PO reference", INVOICE_FORM],
    ["Goods or services received", INVOICE_FORM],
    ["Add invoice", INVOICE_FORM],
    ["Invoice added for", INTAKE_ACTIONS],
    ["The agent usually decides on a payable within a minute of adding it.", INVOICE_FORM],
    ["The agent usually decides on it within a minute.", INTAKE_ACTIONS],
    ["Treasury", APP_NAV],
    ["Run cycle now", RUN],
    ["Cycle complete at", ORCHESTRATOR],
    ["Stopped", CONSOLE_PAGE],
    ["Bills", "src/app/o/[slug]/invoices/page.tsx", 'label: "Bills"'],
    ["Agent’s reasoning", DECISION_CARD],
    ["Settled on Arc", PRIMITIVES],
    ["Held for you", PRIMITIVES],
    ["Refused by guardrail", PRIMITIVES],
    ["Blocked by code, not by the model", DECISION_CARD],
    ["audit #", DECISION_CARD],
    ["Approvals", APP_NAV],
    ["Nothing is waiting for a decision.", APPROVALS_PAGE],
    ["Edit limit", "src/components/intake/CounterpartyLimitEdit.tsx"],
    ["Save limit", "src/components/intake/CounterpartyLimitEdit.tsx"],
    ["Configured limit", COUNTERPARTY_DETAILS],
    ["Allowed now", COUNTERPARTY_DETAILS],
    ["Review match", "src/components/CounterpartyRow.tsx"],
    ["Address needed", "src/components/CounterpartyRow.tsx"],
    ["Not screened yet", "src/components/CounterpartyRow.tsx"],
    ["was added, but screening is incomplete", "src/app/actions/intake.ts"],
    ["counterparty.unscreened", "src/lib/agent/guardrails.ts"],
    ["Ready to pay", "src/components/CounterpartyRow.tsx"],
    ["Edit address", ADDRESS_CONTROLS],
    ["Arc address", ADDRESS_CONTROLS],
    ["Save address", ADDRESS_CONTROLS],
    ["not yet confirmed", ADDRESS_CONTROLS],
    ["Confirm address", ADDRESS_CONTROLS],
    ["Pays to", APPROVAL_CARD],
    ["This counterparty's address changed after this page loaded. Check the new address and try again.", ADDRESS_LIBRARY],
    // An address on OFAC's sanctions list (sanctioned wallets SW6).
    ["This payee's address is on OFAC's sanctions list, so nothing is paid to it.", "src/lib/agent/approvals.ts"],
    // The payee lock (payee lock PL1-PL5).
    ["Turn on the payee lock", "src/components/PayeeLockPanel.tsx"],
    ["Download the evidence pack", "src/components/PayeeLockPanel.tsx"],
    // The evidence pack's page (payee lock evidence EP7-EP10).
    ["Open the evidence pack", "src/components/PayeeLockPanel.tsx"],
    ["Print or save as PDF", "src/components/PrintButton.tsx"],
    ["Download CSV", "src/components/PayeeLockEvidenceView.tsx"],
    ["Download signed JSON", "src/components/PayeeLockEvidenceView.tsx"],
    ["What insurers ask, and what these records show", "src/components/PayeeLockEvidenceView.tsx"],
    ["Wait after an address changes", "src/components/PayeeLockPanel.tsx"],
    ["How did you check it?", ADDRESS_CONTROLS],
    ["This contact was on file before the new address arrived", ADDRESS_CONTROLS],
    ["Called them on a number we had before", "src/lib/payee-lock-rules.ts"],
    ["Messaged them on a channel we used before", "src/lib/payee-lock-rules.ts"],
    ["You entered or asked for this address, so someone else confirms it.", ADDRESS_LIBRARY],
    ["Contractors", APP_NAV],
    ["Payee lock wait", MAP],
    ["Approve and pay", APPROVAL_CARD],
    ["Pay now", APPROVAL_CARD],
    ["Reject", APPROVAL_CARD],
    ["Return to agent", APPROVAL_CARD],
    ["Add details", "src/components/AddDetailsDialog.tsx"],
    ["Goods or services received", "src/components/AddDetailsDialog.tsx"],
    ["Since the agent stopped it", "src/lib/added-details.ts"],
    ["The agent decides it again at its next cycle, usually within a minute.", "src/lib/added-details.ts"],
    ["Details added. The agent usually decides it again within a minute.", "src/lib/commands/payables.ts"],
    ["invoice_details_added", "src/lib/agent/approvals.ts"],
    ["invoice_reopened", "src/lib/agent/orchestrator.ts"],
    ["Awaiting information", APPROVAL_CARD],
    ["Add the purchase order and goods receipt", BILL_NEXT_STEP],
    ["Add the purchase order", BILL_NEXT_STEP],
    ["Confirm the goods were received", BILL_NEXT_STEP],
    ["Details added · the agent decides it again", "src/lib/added-details.ts"],
    ["Decide in Approvals", "src/components/WaitingPayableAction.tsx"],
    ["The agent is working", "src/lib/agent-activity.ts"],
    ["Deciding now", "src/components/vx/Primitives.tsx"],
    ["How the agent decided", "src/components/vx/DecisionTrail.tsx"],
    ["How it decided", "src/lib/agent-activity.ts"],
    ["after details were added", "src/lib/agent-activity.ts"],
    ["as the written policy would", "src/lib/agent-activity.ts"],
    ["Checks passed:", "src/lib/agent-activity.ts"],
    ["Billing email", "src/components/intake/CounterpartyIntake.tsx"],
    ["Billing email", COUNTERPARTY_DETAILS],
    ["Remind the client by email", PAY_LINK_CONTROL],
    ["Add billing email", PAY_LINK_CONTROL],
    ["Turn off reminders", PAY_LINK_CONTROL],
    ["Pay on Arc testnet", "src/lib/email/receivable-reminder.ts", "Pay on ${label}"],
    ["Pay on Arc mainnet", "src/lib/email/receivable-reminder.ts", "Pay on ${label}"],
    ["ar_reminder_sent", "src/lib/agent/collections.ts"],
    ["ar_reminder_deferred", "src/lib/agent/collections.ts"],
    ["ar_reminders_on", "src/lib/platform/pay-links.ts"],
    ["ar_reminders_off", "src/lib/platform/pay-links.ts"],
    ["View the transaction", "src/lib/email/payment-notice.ts"],
    ["payment_notice_sent", "src/lib/payment-notices.ts"],
    ["code stopped it:", "src/lib/agent-activity.ts"],
    ["the agent's spending limit has no room today, and the agent pays it once there is", "src/lib/next-step.ts"],
    ["View the transaction", "src/components/AgentActivity.tsx"],
    ["See them", "src/components/AgentActivity.tsx"],
    ["The agent made", "src/components/AgentActivity.tsx"],
    ["Pay it in Approvals, or raise the limit.", "src/lib/next-step.ts"],
    ["Edit limit", "src/lib/next-step.ts"],
    ["Confirm address", "src/lib/next-step.ts"],
    ["Review screening", "src/lib/next-step.ts"],
    ["You entered this invoice", APPROVAL_CARD],
    ["See who can approve", APPROVAL_CARD],
    ["The agent pays it on its own once its spending limit has room: the next UTC day, or sooner if an owner or admin raises the limit.", "src/lib/next-step.ts"],
    ["Not this person", "src/components/intake/ScreeningMatch.tsx"],
    ["Spending limit", "src/lib/next-step.ts"],
    ["Stopped", "src/app/o/[slug]/console/page.tsx"],
    ["Paid on time with no person involved", "src/components/open/OpenNumbersTable.tsx"],
    ["You created this invoice", APPROVAL_CARD],
    ["You entered this invoice. You are the only person in this workspace who can approve payments, so you can approve it yourself, and the ledger records that you did.", APPROVAL_CARD],
    ["It also records that you entered it yourself, as the workspace's only approver.", APPROVAL_CARD],
    ["(entered and approved by the workspace's only approver)", "src/lib/agent/approvals.ts"],
    ["Screened high risk", APPROVAL_CARD],
    ["The last payment attempt failed:", APPROVAL_CARD],
    ["Approving sends a new transfer.", APPROVAL_CARD],
    // A payment that has not confirmed (stuck-transfer alert D6–D8).
    ["payment_stuck", "src/lib/agent/transfer-watch.ts"],
    ["Circle shows it stuck.", "src/lib/agent-activity.ts"],
    // Its link: the bill's, or the milestone's own row (docs/superpowers/specs/2026-11-09-counterparty-page-design.md CL15).
    ["How it decided", AGENT_ACTIVITY, 'pathLabel: invoiceId ? "How it decided" : "Contractors"'],
    ["Contractors", AGENT_ACTIVITY, 'pathLabel: invoiceId ? "How it decided" : "Contractors"'],
    ["the workspace's people were told.", "src/lib/decision-trail.ts"],
    ["A payment of 12.50 USDC to Jiren has not confirmed", "src/lib/email/payment-stuck.ts", "A payment of ${first.amount} ${first.currency} to ${first.payeeName} has not confirmed"],
    [
      "Payment of 12.50 USDC to Jiren has not confirmed 18 min after it was submitted to Circle on Arc testnet.",
      "src/lib/agent-activity.ts",
      "has not confirmed ${number(entry.detail.minutes) ?? 0} min after it was submitted to Circle on ${networkProfile(refs.network).label}.",
    ],
    [
      "The payment is still in flight on Arc testnet. It cannot be rejected or returned until Circle settles it; approving checks it again.",
      APPROVAL_CARD,
      "The payment is still in flight on {homeChain(networkOfChain(payable.payeeChain)).label}. It cannot be rejected or returned until Circle settles it; approving checks it again.",
    ],
    [
      "Circle did not answer when this payment was sent, so it may have taken the transfer. Approve and pay, Reject and Return look for it on Circle first: Approve and pay records it if Circle has it, and sends it only once Circle shows none.",
      APPROVAL_CARD,
      // Its lead and the rest are put together by `unansweredLine` (payment exceptions review 5, 6).
      "${lead} Approve and pay, Reject and Return look for it on Circle first: Approve and pay records it if Circle has it, and sends it only once Circle shows none.",
    ],
    ["Circle did not answer when this payment was sent, so it may have taken the transfer.", APPROVAL_CARD],
    ["This address's capital letters do not match its checksum, so a character is likely wrong.", "src/lib/address-checksum.ts"],
    ["Payments are switched off for every workspace right now.", "src/lib/payments-switch.ts"],
    ["Audit log", APP_NAV],
    ["Verify hash chain", VERIFY_BADGE],
    ["Chain intact", VERIFY_BADGE],
    ["Every decision is appended here, hash-linked to the one before it and signed with Ed25519.", AUDIT_PAGE],
    ["Try it with sample data", SAMPLE_PANEL],
    ["Load sample data", SAMPLE_PANEL],
    ["Sample data is loaded", SAMPLE_PANEL],
    ["Remove sample data", SAMPLE_PANEL],
    ["Remove the sample data first. It exists only to try the agent with simulated payments.", GO_LIVE_LIBRARY],
    ["Early-payment discount (%)", INVOICE_FORM],
    ["Discount deadline", INVOICE_FORM],
    ["Late fee is", INVOICE_FORM],
    ["Starting on", INVOICE_FORM],
    ["% a month", INVOICE_FORM],
    ["A fixed amount", INVOICE_FORM],
    ["As the invoice states it. Shown when you approve; never added to what is paid.", INVOICE_FORM],
    ["The late fee cannot start before the due date.", "src/lib/intake-validation.ts"],
    ["The late fee was left out: the document does not state that percent.", "src/lib/invoice-document/normalize.ts"],
    ["Late after", "src/lib/agent/late-fee.ts"],
    ["Needed with a discount: the last day it applies, on or before the due date.", INVOICE_FORM],
    ["Enter the last day the discount applies, on or before the due date, or clear the discount.", "src/lib/intake-validation.ts"],
    ["The discount deadline was left blank: the invoice does not give one that could be read. Enter the last day the discount applies, or clear the discount.", "src/lib/invoice-document/normalize.ts"],
    ["Scheduled for", MAP],
    ["% off if paid by", MAP],
    ["Not yet decided", MAP],
    ["Payment in flight", MAP],
    ["Scheduled payments", SCHEDULED_PAYMENTS],
    // Several bills approved with one confirmation (docs/superpowers/specs/2026-10-30-approve-many-design.md AM2-AM12).
    ["Clear", APPROVAL_SELECTION],
    ["Approve and pay", APPROVAL_SELECTION],
    ["Select one more bill to approve them together.", APPROVAL_SELECTION],
    ["Select at most 20 bills to approve together.", APPROVAL_SELECTION, "Select at most ${MAX_SELECTION} bills to approve together."],
    ["Approve it on its own:", "src/lib/agent/approvals.ts"],
    ["Total", APPROVE_SELECTION_DIALOG],
    ["Approve and pay 2 bills?", APPROVE_SELECTION_DIALOG, "Approve and pay ${count} bills?"],
    ["The operating wallet must hold the total: a selection never brings cash back from the reserve.", APPROVE_SELECTION_DIALOG],
    ["Select fewer, or approve them one at a time, which can bring cash back from the reserve.", "src/lib/agent/approvals.ts"],
    ["Why pay them anyway?", APPROVE_SELECTION_DIALOG],
    ["First of two approvals: nothing is paid yet.", APPROVE_SELECTION_DIALOG],
    ["Pay now", APPROVE_SELECTION_DIALOG],
    ["Approve and pay", APPROVE_SELECTION_DIALOG],
    ["Paid", APPROVE_SELECTION_DIALOG],
    ["Submitted", APPROVE_SELECTION_DIALOG],
    ["Approved", APPROVE_SELECTION_DIALOG],
    ["Not paid", APPROVE_SELECTION_DIALOG],
    ["Paid 2 bills in one Arc transaction.", "src/lib/commands/payables.ts", "Paid ${size} bills in one Arc transaction."],
    ["View transaction", APPROVE_SELECTION_DIALOG],
    ["approvedTogether", "src/lib/agent/approvals.ts"],
  ],
  "guides/walrus-records": [
    // Bill records on Walrus (Walrus records WR3-WR7).
    ["Bill records on Walrus", "src/components/WalrusRecordsPanel.tsx"],
    ["Not set up on this deployment.", "src/components/WalrusRecordsPanel.tsx"],
    ["Stored on Walrus", "src/components/WalrusRecordLinks.tsx"],
    ["Invoice record", "src/components/WalrusRecordLinks.tsx"],
    ["Payout receipt", "src/components/WalrusRecordLinks.tsx"],
    ["Sui tx", "src/components/WalrusRecordLinks.tsx"],
    ["On Walrus", "src/components/receipt/ReceiptView.tsx"],
    ["walrus_record_stored", "src/lib/walrus/sweep.ts"],
    ["invoiceRecord", "src/lib/walrus/records.ts"],
    ["https://aggregator.walrus-testnet.walrus.space", "src/lib/walrus/links.ts"],
    ["https://aggregator.walrus-mainnet.walrus.space", "src/lib/walrus/links.ts"],
    ["MORSE_PRIVATE_KEY", "src/lib/walrus/settings.ts"],
    ["MORSE_PUBLICATION_ID", "src/lib/walrus/settings.ts"],
    ["MORSE_PUBLISHER_CAP_ID", "src/lib/walrus/settings.ts"],
    ["MORSE_EPOCHS", "src/lib/walrus/settings.ts"],
    ["npm run walrus:setup -- keygen", "scripts/walrus-setup.ts"],
    ["get-wal 0.5", "scripts/walrus-setup.ts"],
  ],
  "guides/get-paid": [
    ["Your address", PAYEE_STEPS],
    ["Confirmation", PAYEE_STEPS],
    ["Payment", PAYEE_STEPS],
    ["Add my address", PAYEE_EMAIL],
    ["Vestiarion only needs your address. It never asks for your recovery phrase or private key.", PAYEE_JOURNEY],
    ["Continue", PAYEE_FORM],
    ["That doesn't look like a wallet address. It starts with 0x and has 42 characters in all.", PAYEE_STATES],
    ["Check your address", PAYEE_FORM],
    ["Before you send it, tick all three", PAYEE_FORM],
    ["Tick all three boxes to send your address.", PAYEE_FORM],
    ["It's my own wallet, and I can open it.", PAYEE_FORM],
    ["It's not an exchange deposit address.", PAYEE_FORM],
    ["The first and last characters match my wallet.", PAYEE_FORM],
    ["Send my address", PAYEE_FORM],
    ["Edit address", PAYEE_FORM],
    ["Address sent", PAYEE_JOURNEY],
    ["Your address is confirmed", PAYEE_JOURNEY],
    ["View the transaction", PAYEE_JOURNEY],
    ["to approve the work", PAYEE_STATES],
    ["Being prepared", PAYEE_STATES],
    ["Scheduled for", PAYEE_STATES],
    ["for review", PAYEE_STATES],
    ["On its way", PAYEE_STATES],
    ["Paid", PAYEE_STATES],
    ["This link is no longer valid. Ask the business that sent it for a new one.", PAYEE_PAGE],
    ["This page could not load. Try again in a moment.", PAYEE_PAGE],
    ["That did not work. Try again in a moment.", PAYEE_ACTIONS],
    ["That is already the address", PAYEE_ACTIONS],
    ["No wallet yet? Create one with a passkey", "src/components/payee/PasskeyWalletOption.tsx"],
    ["Your new wallet", PAYEE_FORM],
    ["Use another address", PAYEE_FORM],
    ["No passkey was created. Nothing changed.", "src/lib/passkey-wallet.ts"],
    ["This browser cannot create passkeys. Enter an address from another wallet instead.", "src/lib/passkey-wallet.ts"],
    ["Open my wallet", "src/components/wallet/PasskeyWallet.tsx"],
    ["Send USDC", "src/components/wallet/PasskeyWallet.tsx"],
    ["Review", "src/components/wallet/PasskeyWallet.tsx"],
    ["Paid by Circle Gas Station", "src/components/wallet/PasskeyWallet.tsx"],
    ["Send with my passkey", "src/components/wallet/PasskeyWallet.tsx"],
    ["Already made one here? Use my passkey wallet", "src/components/payee/PasskeyWalletOption.tsx"],
    ["Your passkey wallet", PAYEE_FORM],
    ["Refresh", "src/components/wallet/PasskeyWallet.tsx"],
    ["Your wallet address on Arc mainnet", PAYEE_FORM, "Your wallet address on ${label}"],
    ["Your wallet address on Arc testnet", PAYEE_FORM, "Your wallet address on ${label}"],
    // Choosing where it is paid, keeping the address on file, and sending the invoice (payee invoice link P2, P4).
    ["Your invoice", PAYEE_STEPS],
    ["Where does your wallet receive USDC?", PAYEE_FORM],
    ["Your wallet address on Base", PAYEE_FORM, "Your wallet address on ${label}"],
    ["Choose another network", PAYEE_FORM],
    ["Where you are paid can no longer be chosen on this link. Reload the page.", PAYEE_STATES],
    ["Keep this address", PAYEE_FORM],
    ["My wallet receives USDC on Base.", PAYEE_FORM, "My wallet receives USDC on ${chainLabel}."],
    ["Before you send it, tick all four", PAYEE_FORM],
    ["Tick all four boxes to send your address.", PAYEE_FORM],
    ["Invoice number", PAYEE_INVOICE_FORM],
    ["Amount (USDC)", PAYEE_INVOICE_FORM],
    ["Due date", PAYEE_INVOICE_FORM],
    ["Attach the invoice (optional)", PAYEE_INVOICE_FORM],
    ["A PDF or a text file, up to 4 MB. Only its text is kept, never the file.", PAYEE_INVOICE_FORM],
    ["Send my invoice", PAYEE_INVOICE_FORM],
    ["Invoice sent", PAYEE_JOURNEY],
    ["You can still send your invoice", PAYEE_JOURNEY],
    ["Choose a due date from today to a year from today.", PAYEE_INVOICE_RULES],
    ["This PDF has no text to read; it may be a scan. Send your invoice without the file, or choose a PDF with text.", PAYEE_INVOICE_RULES],
    ["This link already sent an invoice. To send another, ask the business for a new link.", PAYEE_ACTIONS],
    ["Wait a few seconds, then send it again.", PAYEE_ACTIONS],
  ],
  "guides/import-bills": [
    ["Give a late fee as a percent a month or a fixed amount, not both.", "src/lib/bill-import/rows.ts"],
    ["Bills & receivables", APP_NAV],
    ["Import a list", NEW_MENU],
    ["Only an owner or admin of this workspace can add or import invoices.", INVOICES_PAGE],
    ["Choose a CSV file, or drop one here", "src/components/intake/BillImport.tsx"],
    ["This file is not saved as UTF-8.", "src/components/intake/BillImport.tsx"],
    ["Or paste rows from Excel or Google Sheets", "src/components/intake/BillImport.tsx"],
    ["Read the pasted rows", "src/components/intake/BillImport.tsx"],
    ["Copy a CSV template", "src/components/intake/BillImport.tsx"],
    ["Not in the list", "src/components/intake/BillImport.tsx"],
    ["The first row holds column names", "src/components/intake/BillImport.tsx"],
    ["These rows are", "src/components/intake/BillImport.tsx"],
    ["Bills to pay", "src/components/intake/BillImport.tsx"],
    ["Invoices to collect", "src/components/intake/BillImport.tsx"],
    ["Day first (15/10/2026)", "src/components/intake/list-steps.tsx"],
    ["Month first (10/15/2026)", "src/components/intake/list-steps.tsx"],
    ["Year first (26/10/15)", "src/components/intake/list-steps.tsx"],
    ["The goods or services on every bill were received", "src/components/intake/BillImport.tsx"],
    ["Check 6 rows", "src/components/intake/BillImport.tsx", "`Check ${bills}"],
    ["To add", "src/components/intake/BillImport.tsx"],
    ["Already in Vestiarion", "src/components/intake/BillImport.tsx"],
    ["Can't add", "src/components/intake/BillImport.tsx"],
    ["Change columns", "src/components/intake/BillImport.tsx"],
    ["Add 3 bills", "src/components/intake/BillImport.tsx", "`Add ${counts.add}"],
    ["Import another list", "src/components/intake/BillImport.tsx"],
    ["Download the rows that can't be added", "src/components/intake/BillImport.tsx", "Download the rows that can&apos;t be added"],
    ["Why it can't be added", "src/lib/bill-import/rows.ts"],
    ["Same as row 4 of this list.", "src/lib/bill-import/rows.ts", "`Same as row ${earlier.line} of this list.`"],
    ["Added 84 bills. 3 were already in Vestiarion. 13 can't be added.", "src/lib/bill-import/rows.ts", "already in Vestiarion."],
    ["Due date “31/02/2026” is not a real day.", "src/lib/bill-import/dates.ts", "is not a real day"],
    ["has decimals, and JPY amounts are whole numbers", "src/lib/bill-import/amounts.ts", "has decimals, and ${code} amounts are whole numbers"],
    ["is negative: a credit note is not a bill.", "src/lib/bill-import/amounts.ts", "is negative: a credit note is not a bill"],
    ["Bills in JPY are taken in shadow mode only. Turn it on for JPY in Settings, or convert the amount to USDC.", "src/lib/bill-import/rows.ts", "are taken in shadow mode only. Turn it on for ${currency} in Settings, or convert the amount to USDC."],
    ["Vestiarion takes bills in USDC or EURC. Convert the amount to USDC.", "src/lib/bill-import/rows.ts"],
    ["XYZ is not a currency code.", "src/lib/bill-import/rows.ts", "is not a currency code."],
    ["Add it in Counterparties, then import this row again.", "src/lib/bill-import/rows.ts"],
    ["matches more than one counterparty in this workspace. Add this bill with the invoice form.", "src/lib/bill-import/rows.ts"],
    ["Choose whether the list's dates are day first or month first.", "src/lib/bill-import/rows.ts", "Choose whether the list's dates are ${orderWords(questions.dateOrder.orders)}."],
    ["Import at most 200 bills at a time. Split the list.", "src/lib/bill-import/rows.ts", "bills at a time. Split the list."],
    ["A quoted field is never closed. Check the list's quotes, then try again.", "src/lib/bill-import/table.ts"],
    ["The list must be smaller than 1 MB.", "src/lib/bill-import/check.ts"],
    ["The day's rate could not be read. Try again in a moment.", "src/lib/bill-import/rows.ts"],
    ['via: "import"', "src/lib/commands/invoices.ts"],
    ["importFile", "src/lib/invoices/create.ts"],
    ["importRow", "src/lib/invoices/create.ts"],
    ["A person added it, imported from a list.", "src/lib/decision-trail.ts", ", imported from a list"],
  ],
  "guides/pay-a-contractor": [
    ["Why it was paid", EVIDENCE_PATHS],
    ["Evidence so far", EVIDENCE_PATHS],
    ["Pay a freelancer", "src/app/o/[slug]/contractors/page.tsx"],
    ["paid in one Arc transaction with", "src/lib/agent/orchestrator.ts"],
    ["executeBatch", "src/lib/circle/batch.ts"],
    ["Freelancer's name", PAY_FREELANCER_FORM],
    ["Freelancer's email", PAY_FREELANCER_FORM],
    ["What they delivered", PAY_FREELANCER_FORM],
    ["Link to the work", PAY_FREELANCER_FORM],
    ["Set up payment", PAY_FREELANCER_FORM],
    ["Copy link", PAY_FREELANCER_FORM],
    ["Delivered work confirmed when the payment was set up", PAY_FREELANCER_LIBRARY],
    ["Set up escrow", ESCROW_PANEL],
    ["Milestone escrow", ESCROW_PANEL],
    ["Finish setting up", ESCROW_PANEL],
    ["Refundable to this workspace from", MILESTONE_ESCROW],
    ["Lock in escrow", MILESTONE_ESCROW],
    ["Refund from escrow", MILESTONE_ESCROW],
    ["Counterparties", APP_NAV],
    ["Role", COUNTERPARTY_FORM],
    ["Contractor", COUNTERPARTY_FORM],
    ["Payment limit (USDC)", COUNTERPARTY_FORM],
    ["Ask for address", PAYEE_LINK],
    ["Create link", PAYEE_LINK],
    ["Confirm address", ADDRESS_CONTROLS],
    ["Contractors", APP_NAV],
    ["Milestone intake", CONTRACTORS_PAGE],
    ["New payment", CONTRACTORS_PAGE],
    ["In progress", CONTRACTORS_PAGE],
    ["Contractor", MILESTONE_FORM],
    ["Amount (USDC)", MILESTONE_FORM],
    ["Work delivered", MILESTONE_FORM],
    ["Evidence link", MILESTONE_FORM],
    ["Add milestone", MILESTONE_FORM],
    ["The agent is waiting for milestone verification.", MAP],
    ["create_milestone", MILESTONE_CREATE],
    ["The agent checks the pull request within a minute, and decides on pay once it is merged.", MILESTONE_COMMAND],
    ["Verified by", MAP],
    ["merged PR", MAP],
    ["verify_milestone_github", GITHUB_CHECK],
    ["Verify it once the work is delivered, and the agent decides on pay within a minute.", MILESTONE_COMMAND],
    ["Evidence", MAP],
    ["Evidence checked or approver note", MILESTONE_CHECK],
    ["Verify manually", MILESTONE_CHECK],
    ["verify_milestone_manual", MILESTONE_ACTIONS],
    ["Revoke manually", MILESTONE_CHECK],
    ["Paid and closed", CONTRACTORS_PAGE],
    ["Address to confirm", CONTRACTORS_PAGE],
    // The fix links open the part of their page that settles it (counterparty page CL15).
    ["Open their address", CONTRACTORS_PAGE],
    ["Open Counterparty", HELD_ACTIONS, "Open {reason.link.label}"],
    ["Counterparty", MILESTONE_DECISIONS, 'label: "Counterparty"'],
    ["Payee link", COUNTERPARTY_PAGE, 'title="Payee link"'],
    ["Waiting for an address", CONTRACTORS_PAGE],
    ["What it waits for", HELD_ACTIONS],
    ["Pay now", HELD_ACTIONS],
    ["Close without paying", HELD_ACTIONS],
    ["You added this milestone, so someone else must approve paying it.", HELD_ACTIONS],
    ["You added this milestone. You are the only person in this workspace who can approve payments, so you can pay it yourself, and the ledger records that you did.", HELD_ACTIONS],
    ["Circle did not send it", MILESTONE_DECISIONS],
    ["Limit lowered by a screening match", MILESTONE_DECISIONS],
    ["milestone_approval_paid", MILESTONE_DECISIONS],
    ["milestone_closed", MILESTONE_DECISIONS],
    ["Closed without paying", MAP],
    ["Audit log", APP_NAV],
    // One page for each contractor (counterparty page CL1-CL13).
    ["Open their page", COUNTERPARTY_ROW],
    ["All counterparties", COUNTERPARTY_PAGE],
    ["Nothing here makes a payment: the agent pays under its rules, and people decide in Approvals and on Contractors.", COUNTERPARTY_PAGE],
    ["Owed to them", COUNTERPARTY_PAGE_VIEW],
    ["Paid to them", COUNTERPARTY_PAGE_VIEW],
    ["Profile", COUNTERPARTY_PAGE, 'title="Profile"'],
    ["Payment address", COUNTERPARTY_PAGE],
    ["Open on the explorer", ADDRESS_CONTROLS],
    ["An owner or admin sends and stops payee links.", COUNTERPARTY_PAGE],
    ["Open in Contractors", COUNTERPARTY_PAGE],
    ["Bills from them", COUNTERPARTY_PAGE],
    ["Open in Bills & receivables", COUNTERPARTY_PAGE, "Open in Bills &amp; receivables"],
    ["Show every payment", COUNTERPARTY_PAGE],
    ["Receipt shared", COUNTERPARTY_PAGE],
    ["Receipt link stopped", COUNTERPARTY_PAGE],
    ["No receipt shared", COUNTERPARTY_PAGE],
    ["No receipt: not paid on chain", COUNTERPARTY_PAGE],
    ["Paid to an earlier address", COUNTERPARTY_PAGE],
    ["Invoices sent for review", COUNTERPARTY_PAGE],
    ["All of it in the Audit log", COUNTERPARTY_HISTORY],
    ["Not read just now. Reload the page in a moment.", COUNTERPARTY_PAGE_VIEW],
    ["Some of this record's history was not read; the Audit log has all of it.", COUNTERPARTY_PAGE],
    ["Copy address", ADDRESS_CONTROLS],
    ["Copy comes back once someone confirms this address.", COUNTERPARTY_PAGE_VIEW],
    ["Check every character on the explorer.", COUNTERPARTY_PAGE_VIEW],
    ["Replaced by a newer link", COUNTERPARTY_PAGE_VIEW],
    ["Expired unused", COUNTERPARTY_PAGE_VIEW],
    ["Invoice sent", COUNTERPARTY_PAGE_VIEW],
    ["Waiting for their invoice", COUNTERPARTY_PAGE_VIEW],
    ["Invoice closed", COUNTERPARTY_PAGE_VIEW],
    ["The latest 5 links; every one is in History and the Audit log.", PAYEE_LINK_HISTORY, "The latest {PAYEE_LINKS_SHOWN} links; every one is in History and the Audit log."],
    ["A used link's status page stays open to the payee for 30 days.", PAYEE_LINK_HISTORY, "A used link&apos;s status page stays open to the payee for 30 days."],
  ],
  "guides/telegram": [
    ["Give your verdict", "src/lib/agent-activity.ts"],
    ["Settings", APP_NAV],
    ["Notifications", "src/components/NotificationsPanel.tsx"],
    ["Email me when payments need a decision", "src/components/NotificationsPanel.tsx"],
    ["Telegram", TELEGRAM_CARD],
    ["Connect Telegram", TELEGRAM_CARD],
    ["Open Telegram", TELEGRAM_CARD],
    ["The link works once, for 10 minutes.", TELEGRAM_CARD],
    ["Disconnect", TELEGRAM_CARD],
    ["This link was already used or has expired.", TELEGRAM_UPDATES],
    ["telegram_connected", TELEGRAM_LINKS],
    ["telegram_disconnected", TELEGRAM_LINKS],
    ["I only work in a private chat", TELEGRAM_MESSAGES],
    ["Arc testnet transaction", TELEGRAM_MESSAGES, "${networkProfile(item.network).label} transaction"],
    ["How it decided", AGENT_ACTIVITY],
    ["Decide in Approvals", AGENT_ACTIVITY],
    ["acme[.]com", TELEGRAM_MESSAGES, '"[.]"'],
    ["2 bills wait for approval:", TELEGRAM_MESSAGES, "bills wait`} for approval:"],
    ["Review", TELEGRAM_MESSAGES, '"Review")'],
    ["needs two approvals", TELEGRAM_MESSAGES],
    ["needs two approvals, an accountant can co-sign", TELEGRAM_MESSAGES],
    ["waiting for details", TELEGRAM_MESSAGES],
    // What a bill's line says when code stopped it (docs/superpowers/specs/2026-10-24-chat-code-stop-reason-design.md CS5).
    ["Code stopped it:", "src/lib/next-step.ts", "`Code stopped it: ${brief}.`"],
    ["it is above the counterparty's payment limit", "src/lib/next-step.ts"],
    ["the operating wallet did not hold the cash it needs", "src/lib/next-step.ts"],
    ["Opening a link never approves anything.", TELEGRAM_MESSAGES],
    ["…and 3 more in Approvals", TELEGRAM_MESSAGES, '…and ${n} more in ${link(orgUrl(origin, slug, "/approvals"), "Approvals")}'],
    ["Approvals", APP_NAV],
    ["Approve and pay", APPROVAL_CARD],
    ["Reject", APPROVAL_CARD],
    ["Return to agent", APPROVAL_CARD],
    ["Add details", AGENT_ACTIVITY],
    ["Contractors", TELEGRAM_MESSAGES, '"Contractors")'],
    ["Safe to spend today", TELEGRAM_MESSAGES],
    ["/today", TELEGRAM_MESSAGES],
    ["/waiting", TELEGRAM_MESSAGES],
    ["/ledger", TELEGRAM_MESSAGES],
    ["/workspaces", TELEGRAM_MESSAGES],
    ["/disconnect", TELEGRAM_MESSAGES],
    ["Verify hash chain", VERIFY_BADGE],
    ["From a document", NEW_MENU],
    ["Bills & receivables", APP_NAV],
    ["The model's note:", TELEGRAM_MESSAGES],
    ["Add, goods received", TELEGRAM_INTAKE],
    ["Add, not received yet", TELEGRAM_INTAKE],
    ["Cancel", TELEGRAM_INTAKE],
    ["Not added.", TELEGRAM_INTAKE],
    ["The agent usually decides within a minute, and its decision will be sent here", TELEGRAM_INTAKE],
    ["This draft was already used or has expired.", TELEGRAM_INTAKE],
    ["Send the invoice as a PDF, or paste its text.", TELEGRAM_UPDATES],
    ["Only an owner or admin can add invoices.", TELEGRAM_INTAKE],
    ['via: "telegram"', "src/lib/commands/invoices.ts"],
    ["Commands and invoices now go to", TELEGRAM_UPDATES],
  ],
  "guides/email-invoices": [
    ["Settings", APP_NAV],
    ["Bills & receivables", APP_NAV],
    ["From a document", NEW_MENU],
    ["Invoices by email", INBOX_PANEL],
    ["Turn on", INBOX_PANEL],
    ["Copy the address", INBOX_PANEL],
    ["New address", INBOX_PANEL],
    ["Turn off", INBOX_PANEL],
    ["An owner or admin has the address", INBOX_PANEL],
    ["invoice_inbox_on", INBOX_LIBRARY],
    ["invoice_inbox_changed", INBOX_LIBRARY],
    ["invoice_inbox_off", INBOX_LIBRARY],
    ["From email", REVIEW_WORDS],
    ["Cannot be added as it was read", INBOX_EMAILS],
    ["Could not be read", INBOX_EMAILS],
    ["Add, goods received", INBOX_EMAILS],
    ["Add, not received yet", INBOX_EMAILS],
    ["Dismiss", INBOX_EMAILS],
    ["Fix what is missing with Finish and add.", INBOX_EMAILS],
    ["not in Counterparties", INBOX_EMAILS],
    ["check this amount before you add it.", INVOICE_FORM],
    ["Reject", APPROVAL_CARD],
    ["Edit and add", INBOX_EMAILS],
    ["Finish and add", INBOX_EMAILS],
    ["Goods or services received", INVOICE_FORM],
    ["Add invoice", INVOICE_FORM],
    ["Its PDF has no text to read; it may be a scan. Ask the sender for the invoice as a PDF with text, or type it in with Finish and add.", INBOX_RECEIVE],
    ["Its invoice is attached as an image (", INBOX_RECEIVE],
    ["which Vestiarion cannot read yet. Ask the sender for the PDF, or type it in with Finish and add.", INBOX_RECEIVE],
    ["Check it against the invoice.", DOCUMENT_NORMALIZE],
    ["Review in Bills & receivables", INBOX_RECEIVE],
    ["invoice_email_received", INBOX_RECEIVE],
    ["invoice_email_dismissed", INBOX_COMMANDS],
    ["This invoice was already decided, or cannot be added as it was read.", INBOX_COMMANDS],
    ["INBOUND_EMAIL_DOMAIN", INBOX_SETTINGS],
    ["RESEND_INBOUND_WEBHOOK_SECRET", INBOX_SETTINGS],
    ["RESEND_RECEIVING_API_KEY", INBOX_SETTINGS],
  ],
  "guides/invoice-capture": [
    ["Bills & receivables", APP_NAV],
    ["Settings", APP_NAV],
    ["From a document", NEW_MENU],
    ["Waiting for review", BILLS_SUMMARY],
    ["Before you start", CAPTURE_POPUP],
    ["Continue", CAPTURE_POPUP],
    ["Connect Vestiarion", CAPTURE_POPUP],
    ["Connect Vestiarion Invoice Capture", CAPTURE_AUTHORIZE],
    ["Allow", CAPTURE_CONSENT],
    ["Create drafts here, and read and change the drafts it created until you send them.", CAPTURE_CONSENT],
    ["Add a bill, approve or pay anything, or touch a wallet.", CAPTURE_CONSENT],
    ["Sign in to connect the extension", CAPTURE_AUTHORIZE],
    ["Capture selected text", CAPTURE_POPUP],
    ["Capture invoice with Vestiarion", CAPTURE_BACKGROUND],
    ["Choose a file", CAPTURE_POPUP],
    ["A picture is not read. Type the invoice's fields from it, then send the draft.", CAPTURE_MODEL],
    ["No due date was read. Add the day it is due.", CAPTURE_MODEL],
    ["Send draft", CAPTURE_POPUP],
    ["Sent for review", CAPTURE_POPUP],
    ["Open in Vestiarion", CAPTURE_POPUP],
    ["Captured drafts", CAPTURE_MODEL],
    ["What was captured", CAPTURE_REVIEW],
    ["sent it through their payee link", CAPTURE_REVIEW],
    ["Review and add as bill", CAPTURE_REVIEW],
    ["Goods or services received", INVOICE_FORM],
    ["Add as bill", CAPTURE_REVIEW],
    ["Discard", CAPTURE_REVIEW],
    ["This may be a duplicate", CAPTURE_REVIEW],
    ["This is not a duplicate", INVOICE_FORM],
    ["Disconnect", CAPTURE_POPUP],
    ["Disconnect", CAPTURE_PANEL],
    ["Chrome extension", CAPTURE_SETTINGS],
    ["`activeTab`", CAPTURE_MANIFEST, '"activeTab"'],
    ["`contextMenus`", CAPTURE_MANIFEST, '"contextMenus"'],
    ["`alarms`", CAPTURE_MANIFEST, '"alarms"'],
    ["Send to Vestiarion", CAPTURE_POPUP],
    ["Put in this project", "src/components/projects/ProjectForms.tsx"],
    ["extension_connected", CAPTURE_TOKENS],
    ["extension_disconnected", CAPTURE_TOKENS],
    ["invoice_draft_captured", CAPTURE_COMMANDS],
    ["invoice_draft_confirmed", CAPTURE_COMMANDS],
    ["invoice_draft_discarded", CAPTURE_COMMANDS],
    ['via: "chrome"', "src/lib/commands/invoices.ts"],
    ["CHROME_EXTENSION_IDS", CAPTURE_ENV],
  ],
  "guides/slack": [
    ["One more approval, by another person, pays it.", "src/lib/slack/blocks.ts"],
    ["Give your verdict", "src/lib/agent-activity.ts"],
    ["Settings", APP_NAV],
    ["Slack", SLACK_PANEL],
    ["Add to Slack", SLACK_PANEL],
    ["Slack is connected. The agent's decisions now go to the channel you picked.", SLACK_PANEL],
    ["That Slack workspace is already connected to another Vestiarion workspace.", SLACK_PANEL],
    ["An owner or admin connects Slack.", SLACK_PANEL],
    ["slack_installed", SLACK_INSTALLS],
    ["/vestiarion connect", SLACK_BLOCKS],
    ["Connect your Slack account", SLACK_CONNECT_PAGE],
    ["Connect my Slack account", SLACK_CONNECT_FORM],
    ["Connected. Back in Slack, try /vestiarion today.", SLACK_ACTIONS],
    ["slack_member_connected", SLACK_LINKS],
    ["the agent decided", SLACK_BLOCKS],
    ["Arc testnet transaction", SLACK_BLOCKS, "${networkProfile(item.network).label} transaction"],
    ["How it decided", AGENT_ACTIVITY],
    ["Decide in Approvals", AGENT_ACTIVITY],
    // The bills waiting for approval, each with its Review button
    // (docs/superpowers/specs/2026-10-27-slack-review-links-design.md SR2, SR3, SR6).
    ["2 bills wait for approval:", SLACK_BLOCKS, "bills wait`} for approval:"],
    ["Review", SLACK_BLOCKS, '"Review"'],
    ["needs two approvals", SLACK_BLOCKS],
    ["needs two approvals, an accountant can co-sign", SLACK_BLOCKS],
    ["waiting for details", SLACK_BLOCKS],
    ["Code stopped it:", "src/lib/next-step.ts", "`Code stopped it: ${brief}.`"],
    ["it is above the counterparty's payment limit", "src/lib/next-step.ts"],
    ["Opening a link never approves anything.", SLACK_BLOCKS],
    ["…and 3 more in Approvals", SLACK_BLOCKS, '…and ${notice.more} more in ${link(orgUrl(origin, slug, "/approvals"), "Approvals")}'],
    ["Approvals", APP_NAV],
    ["Bills & receivables", APP_NAV],
    ["Return to agent", APPROVAL_CARD],
    ["Add details", AGENT_ACTIVITY],
    ["Contractors", SLACK_BLOCKS, '"Contractors")'],
    ["/vestiarion today", SLACK_BLOCKS],
    ["/vestiarion waiting", SLACK_BLOCKS],
    ["/vestiarion ledger", SLACK_BLOCKS],
    ["/vestiarion pause [reason]", SLACK_BLOCKS],
    ["/vestiarion disconnect", SLACK_BLOCKS],
    ["Safe to spend today", SLACK_BLOCKS],
    ["Verify hash chain", VERIFY_BADGE],
    ["Deciding payments from Slack", SLACK_PANEL],
    ["Limit (USDC)", SLACK_PANEL],
    ["Deciding payments from Slack is off", SLACK_PANEL],
    ["slack_decisions_limit_changed", SLACK_INSTALLS],
    ["Approve and pay", SLACK_BLOCKS],
    ["Approve and pay?", SLACK_BLOCKS],
    ["Reject", SLACK_BLOCKS],
    ["Return to the agent", SLACK_BLOCKS],
    ["It is on Arc mainnet, where payments are approved in Vestiarion.", CHAT_DECISIONS],
    ["Approve it in Vestiarion:", SLACK_BLOCKS],
    ["Approve and pay", APPROVAL_CARD],
    ["This payable changed after this message was posted. Open Vestiarion to see it as it is now.", CHAT_DECISIONS],
    ["This button no longer works", SLACK_INTERACTIONS],
    ["Connect your Slack account to Vestiarion first", SLACK_INTERACTIONS],
    ["Approved by", SLACK_BLOCKS],
    // Paid only once Circle confirmed it (settlement lifecycle I17).
    ["Circle confirmed the payment on Arc testnet.", SLACK_BLOCKS, "Circle confirmed the payment on ${label}."],
    ["Rejected by", SLACK_BLOCKS],
    ["Returned to the agent by", SLACK_BLOCKS],
    ["approval_paid", "src/lib/agent/approvals.ts"],
    ["Disconnect my account", SLACK_PANEL],
    ["slack_member_disconnected", SLACK_LINKS],
    ["Remove Slack", SLACK_PANEL],
    ["slack_uninstalled", SLACK_INSTALLS],
    ["SLACK_CLIENT_ID", SLACK_SETTINGS],
    ["SLACK_CLIENT_SECRET", SLACK_SETTINGS],
    ["SLACK_SIGNING_SECRET", SLACK_SETTINGS],
    ["Reconnect Slack", SLACK_PANEL],
    ["Add invoice", "integrations/slack/manifest.yaml"],
    ["From a document", NEW_MENU],
    ["The model's note:", SLACK_BLOCKS],
    ["Add, goods received", SLACK_BLOCKS],
    ["Add, not received yet", SLACK_BLOCKS],
    ["Not added.", "src/lib/slack/intake.ts"],
    ["This draft was already used or has expired.", SLACK_BLOCKS],
    ["Only an owner or admin can add invoices.", "src/lib/slack/intake.ts"],
    ["cannot open files in this Slack yet", "src/lib/slack/intake.ts"],
    ["/invite @Vestiarion", "src/lib/slack/intake.ts"],
  ],
  "guides/discord": [
    ["Settings", APP_NAV],
    ["Discord", DISCORD_PANEL],
    ["Webhook URL", DISCORD_PANEL],
    ["Connect", DISCORD_PANEL],
    ["Discord is connected. A test message was posted to the channel.", DISCORD_ACTIONS],
    ["discord_connected", DISCORD_CONNECTIONS],
    ["That is not a Discord webhook URL.", DISCORD_ACTIONS],
    ["Discord says this webhook does not exist.", DISCORD_ACTIONS],
    ["Discord is already connected. Disconnect it first to post to another channel.", DISCORD_ACTIONS],
    [
      "Someone connected another Discord channel to this workspace at the same moment, so this one was not saved. The test message in this channel can be ignored.",
      DISCORD_ACTIONS,
    ],
    ["Too many tries at once. Try again in a minute.", DISCORD_ACTIONS],
    ["Discord says this webhook no longer exists, so Discord was disconnected. Connect a new webhook.", DISCORD_ACTIONS],
    ["An owner or admin can connect Discord.", DISCORD_PANEL],
    ["Discord is not set up on this deployment yet.", DISCORD_PANEL],
    ["2 bills wait for approval", DISCORD_MESSAGES, "bills wait`} for approval"],
    ["Review:", DISCORD_MESSAGES],
    // What a bill's line says when code stopped it (docs/superpowers/specs/2026-10-24-chat-code-stop-reason-design.md CS5).
    ["Code stopped it:", "src/lib/next-step.ts", "`Code stopped it: ${brief}.`"],
    ["it is above the counterparty's payment limit", "src/lib/next-step.ts"],
    ["needs two approvals", DISCORD_MESSAGES],
    ["needs two approvals, an accountant can co-sign", DISCORD_MESSAGES],
    ["Opening a link never approves anything.", DISCORD_MESSAGES],
    ["…and 3 more in Approvals", DISCORD_MESSAGES, "…and ${n} more in Approvals"],
    ["Add details", AGENT_ACTIVITY],
    ["Give your verdict", AGENT_ACTIVITY],
    ["Approvals", APP_NAV],
    ["Approve and pay", APPROVAL_CARD],
    ["Reject", APPROVAL_CARD],
    ["Return to agent", APPROVAL_CARD],
    ["Send test message", DISCORD_PANEL],
    ["A test message was posted to the Discord channel.", DISCORD_ACTIONS],
    ["Last error", DISCORD_PANEL],
    ["Discord could not be reached. The bills are posted again with the next cycle.", DISCORD_NOTIFY],
    ["Those bills wait in Approvals.", DISCORD_NOTIFY],
    ["Disconnect", DISCORD_PANEL],
    ["Disconnect Discord", DISCORD_PANEL],
    ["Discord is disconnected. Bills waiting for approval are no longer posted there.", DISCORD_ACTIONS],
    ["discord_disconnected", DISCORD_CONNECTIONS],
    ["Discord said the workspace's channel webhook is gone, so Discord was disconnected", DISCORD_NOTIFY],
    ["https://discord.com/api/webhooks/", "src/lib/discord/webhook-url.ts"],
    ["0140_discord.sql", "supabase/migrations/0140_discord.sql", "create table if not exists public.discord_webhooks"],
  ],
  "guides/api-invoices": [
    ["Settings", APP_NAV],
    ["API keys", API_KEYS_PANEL],
    ["Create key", API_KEYS_PANEL],
    ["Can also add records", API_KEYS_PANEL],
    ["Copy this key now. It will not be shown again.", API_KEYS_PANEL],
    ["Read and write", API_KEYS_PANEL],
    ["Read only", API_KEYS_PANEL],
    ["Counterparties", APP_NAV],
    ["not yet confirmed", ADDRESS_CONTROLS],
    ["Confirm address", ADDRESS_CONTROLS],
    ["held for a person to approve", GUARDRAILS],
    ["create_invoice", INVOICE_CREATE],
    ['via: "api"', INVOICES_ROUTE],
    ["Idempotent-Replayed", IDEMPOTENCY],
    ["the counterparty's new address has since been confirmed", FOLLOW_UP],
  ],
  "guides/api-milestones": [
    ["Settings", APP_NAV],
    ["API keys", API_KEYS_PANEL],
    ["Create key", API_KEYS_PANEL],
    ["Can also add records", API_KEYS_PANEL],
    ["Read and write", API_KEYS_PANEL],
    ["This key's issuer can no longer add records in this workspace.", API_GUARD],
    ["payee_link_created", PAYEE_LINKS_LIBRARY],
    ['via: "api"', API_ACTOR],
    ["Counterparties", APP_NAV],
    ["not yet confirmed", ADDRESS_CONTROLS],
    ["Confirm address", ADDRESS_CONTROLS],
    ["Contractors", APP_NAV],
    ["The agent is waiting for milestone verification.", MAP],
    ["create_milestone", MILESTONE_CREATE],
    ["Pay now", HELD_ACTIONS],
    ["Verified by", MAP],
    ["merged PR", MAP],
    ["verify_milestone_github", GITHUB_CHECK],
    ["Waiting for an address", CONTRACTORS_PAGE],
    ["Address to confirm", CONTRACTORS_PAGE],
    ["Payee lock wait", CONTRACTORS_PAGE],
    ["Verify manually", MILESTONE_CHECK],
  ],
  "guides/hubspot": [
    ["Connect HubSpot", HUBSPOT_PANEL],
    ["An owner or admin connects HubSpot.", HUBSPOT_PANEL],
    ["One HubSpot account connects to one Vestiarion workspace at a time.", HUBSPOT_CONNECT_PAGE],
    ["I agree", ACCOUNTING_CONSENT],
    [
      "The agent's model provider (DeepSeek, on the hosted service) may see a deal's facts to decide on its collections, under that provider's own API terms.",
      ACCOUNTING_CONSENT,
      "may see a deal's facts to decide on its collections, under that provider's own API terms.",
    ],
    ["Vestiarion never uses HubSpot data to train or improve any AI model", ACCOUNTING_CONSENT, "data to train or improve any AI model"],
    ["names, amounts, close dates, pipeline stages and each company's main contact email", ACCOUNTING_CONSENT],
    ["Continue to HubSpot", HUBSPOT_CONNECT_PAGE],
    ["HubSpot is connected. Its won deals are coming in on Bills & receivables, under Deals.", HUBSPOT_PANEL],
    ["This HubSpot account is connected to another Vestiarion workspace.", HUBSPOT_PANEL],
    ["accounting_connected", ACCOUNTING_CONNECTIONS],
    ["Sync now", HUBSPOT_PANEL],
    ["From HubSpot: 4 won deals", HUBSPOT_DEALS, "`From ${label}: ${won.length} won deals`"],
    ["Plan collections", HUBSPOT_DEALS],
    ["No amount in HubSpot", CRM_WORDS, "`No amount in ${label}`"],
    ["No company in HubSpot", CRM_WORDS, "`No ${providerWords(label).customer ?? \"company\"} in ${label}`"],
    ["Open the deal", HUBSPOT_DEALS],
    ["Not won yet", HUBSPOT_DEALS],
    ["HubSpot says 12,500 USD: planned as 12,500.00 USDC, one for one.", "src/lib/connectors/crm-prefill.ts", "says ${theirs}: planned as"],
    ["Confirm deal", "src/components/deals/DealForm.tsx"],
    ["Changed in HubSpot", CRM_CHANGES, "Changed in ${label}"],
    ["Nothing is cancelled: cancel the deal if it is off.", CRM_WORDS],
    ["Marked lost in HubSpot", CRM_WORDS, "`Marked lost in ${label}"],
    ["crm_deal_changed", "src/lib/connectors/crm-store.ts"],
    ["Keep the deal as it is", CRM_CHANGES],
    ["crm_deal_change_kept", "src/lib/connectors/crm-store.ts"],
    ["Billing emails from HubSpot", HUBSPOT_DEALS, "`Billing emails from ${label}`"],
    ["Use this email", HUBSPOT_DEALS],
    ["counterparty_notice_email_changed", "src/lib/payment-notices.ts"],
    ["HubSpot needs you to reconnect", ACCOUNTING_STATUS, "needs you to reconnect"],
    ["Reconnect HubSpot", HUBSPOT_PANEL],
    ["HubSpot asked Vestiarion to slow down. Syncing again at", ACCOUNTING_STATUS, "asked Vestiarion to slow down. Syncing again at"],
    ["HubSpot is not set up on this deployment yet.", HUBSPOT_PANEL],
    ["Disconnect HubSpot", HUBSPOT_PANEL],
    ["accounting_disconnected", ACCOUNTING_CONNECTIONS],
    // Receipts back in HubSpot (CRM receipts R3, R8).
    ["what was collected from payments confirmed on Arc, what is still owed, the last receipt, the reconciliation status and a link to the deal in Vestiarion", ACCOUNTING_CONSENT],
    ["Receipts in HubSpot", CRM_RECEIPT_CARD, "Receipts in {view.label}"],
    ["Allow writing to HubSpot", HUBSPOT_PANEL],
    ["Write receipts to HubSpot", HUBSPOT_PANEL],
    ["Stop writing to HubSpot", HUBSPOT_PANEL],
    ["HubSpot is connected, and Vestiarion writes receipts to the deals planned from it, from the next sync.", HUBSPOT_PANEL],
    ["On HubSpot's install screen, tick both optional write permissions.", "src/lib/hubspot/write-steps.ts"],
    [
      "If your HubSpot account approved Vestiarion before, they show locked there: a super admin first turns them on in HubSpot > Settings > Integrations > Connected Apps > Vestiarion > Data Permissions.",
      "src/lib/hubspot/write-steps.ts",
    ],
    ["HubSpot connected without allowing Vestiarion to write. It still reads your deals.", HUBSPOT_PANEL],
    ["Ask the deal's owner", COLLECTIONS_MODEL],
    ["Open the deal in HubSpot", NEXT_ACTION],
    ["Collected", CRM_RECEIPTS, 'label: "Collected"'],
    ["Still owed", CRM_RECEIPTS, 'label: "Still owed"'],
    ["Collection status", CRM_RECEIPTS, 'label: "Collection status"'],
    ["Paid in full, Paid to date, Partly paid, Overdue, Awaiting payment or Nothing invoiced yet", DEAL_COLLECTION, 'nothing_invoiced: "Nothing invoiced yet"'],
    ["Last receipt date", CRM_RECEIPTS, 'label: "Last receipt date"'],
    ["Reconciliation status", CRM_RECEIPTS, 'label: "Reconciliation status"'],
    ["Needs review", DEAL_COLLECTION, 'needs_review: "Needs review"'],
    ["Evidence", CRM_RECEIPTS, 'label: "Evidence"'],
    ["crm_receipt_written", CRM_RECEIPTS_RUN],
    ["Not written: someone changed it in HubSpot", CRM_RECEIPTS_VIEW, "Not written: someone changed it in ${label}"],
    ["Write Vestiarion's figures to HubSpot", CRM_RECEIPT_CARD, "Write Vestiarion&apos;s figures to {view.label}"],
    ["crm_receipt_conflict", CRM_RECEIPTS_RUN],
    ["crm_receipt_overwrite_chosen", "src/lib/connectors/crm-receipts-actions.ts"],
    ["Not written to HubSpot yet", CRM_RECEIPTS_VIEW, "Not written to ${label} yet"],
    [
      "Not written: payments on Arc testnet and in shadow mode are written only to a HubSpot developer test account or sandbox, never to a real HubSpot account.",
      CRM_RECEIPTS,
      "Not written: payments on Arc testnet and in shadow mode are written only to a ${label} developer test account or sandbox, never to a real ${label} account.",
    ],
  ],
  "guides/pipedrive": [
    // Connecting (Pipedrive connector P4, P13, P14).
    ["Connect Pipedrive", PIPEDRIVE_PANEL],
    ["An owner or admin connects Pipedrive.", PIPEDRIVE_PANEL],
    ["One Pipedrive company connects to one Vestiarion workspace at a time", PIPEDRIVE_CONNECT_PAGE],
    ["I agree", ACCOUNTING_CONSENT],
    ["titles, values, close dates, pipeline stages, organization names and each person's email", ACCOUNTING_CONSENT],
    ["It sees the deals the Pipedrive user who connects can see.", ACCOUNTING_CONSENT],
    ["Pipedrive tells Vestiarion when a deal changes, and Vestiarion then reads it again from Pipedrive. What a notice says is never used as it is.", ACCOUNTING_CONSENT],
    ["what was collected from payments confirmed on Arc, what is still owed, the last receipt, the reconciliation status and a link to the deal in Vestiarion, in Vestiarion deal fields it creates", ACCOUNTING_CONSENT],
    ["never writes payments on Arc testnet or in shadow mode to Pipedrive", ACCOUNTING_CONSENT],
    [
      "The agent's model provider (DeepSeek, on the hosted service) may see a deal's facts to decide on its collections, under that provider's own API terms.",
      ACCOUNTING_CONSENT,
      "may see a deal's facts to decide on its collections, under that provider's own API terms.",
    ],
    ["Vestiarion never uses Pipedrive data to train or improve any AI model", ACCOUNTING_CONSENT],
    ["Disconnecting stops the reading at once and revokes Vestiarion's access, which, as Pipedrive documents it, uninstalls Vestiarion from your Pipedrive company.", ACCOUNTING_CONSENT],
    ["Continue to Pipedrive", PIPEDRIVE_CONNECT_PAGE],
    ["Pipedrive is connected. Its won deals are coming in on Bills & receivables, under Deals.", PIPEDRIVE_PANEL],
    ["accounting_connected", ACCOUNTING_CONNECTIONS],
    ["Last synced 5 minutes ago.", ACCOUNTING_STATUS, "`Last synced ${"],
    ["2 won deals to plan", PIPEDRIVE_PANEL, "`${view.toPlan} won deals to plan`"],
    ["1 planned deal changed in Pipedrive since.", PIPEDRIVE_PANEL],
    ["Vestiarion sees the deals the Pipedrive user who connected can see. Connect as a Pipedrive admin to bring every deal in.", PIPEDRIVE_PANEL],
    ["Sync now", PIPEDRIVE_PANEL],
    ["Connecting Pipedrive was cancelled. Nothing changed.", PIPEDRIVE_PANEL],
    ["This workspace is connected to another Pipedrive company. Disconnect it first, then connect the one you want.", PIPEDRIVE_PANEL],
    ["This Pipedrive company is connected to another Vestiarion workspace. Disconnect it there first: one company connects to one workspace.", PIPEDRIVE_PANEL],
    ["Only an owner or admin connects Pipedrive, from their own browser.", PIPEDRIVE_PANEL],
    ["Pipedrive did not finish connecting. Try again in a moment.", PIPEDRIVE_PANEL],
    ["Pipedrive is not set up on this deployment yet.", PIPEDRIVE_PANEL],
    [
      "Pipedrive installed Vestiarion without the permissions it reads deals and organizations with, so nothing was kept and the app was removed again. The deployment's Pipedrive app needs its scopes set in Pipedrive's Developer Hub.",
      PIPEDRIVE_PANEL,
    ],
    // Won deals to plan (P9), the list HubSpot's uses.
    ["From Pipedrive: 3 won deals", PIPEDRIVE_DEALS, "`From ${label}: ${won.length} won deals`"],
    ["Plan collections", PIPEDRIVE_DEALS],
    ["No amount in Pipedrive", CRM_WORDS, "`No amount in ${label}`"],
    ["No organization in Pipedrive", CRM_WORDS, "`No ${providerWords(label).customer ?? \"company\"} in ${label}`"],
    ["No organization in Pipedrive", ACCOUNTING_WORDS, 'customer: "organization"'],
    ["Open the deal", PIPEDRIVE_DEALS],
    ["Not won yet: 2 deals in Pipedrive", PIPEDRIVE_DEALS, "`Not won yet: ${open.length} deals in ${label}`"],
    ["Pipedrive says 12,500 USD: planned as 12,500.00 USDC, one for one.", "src/lib/connectors/crm-prefill.ts", "says ${theirs}: planned as"],
    ["pipedrive-482", CRM_WORDS, "`pipedrive-${externalId}`"],
    ["Confirm deal", "src/components/deals/DealForm.tsx"],
    ["Billing emails from Pipedrive", PIPEDRIVE_DEALS, "`Billing emails from ${label}`"],
    ["Use this email", PIPEDRIVE_DEALS],
    ["counterparty_notice_email_changed", "src/lib/payment-notices.ts"],
    // The planned deal's page.
    ["Cash readiness", DEAL_CASH],
    ["No cash gap", DEAL_CASH],
    // Changes from Pipedrive (P10).
    ["Changed in Pipedrive", CRM_CHANGES, "Changed in ${label}"],
    ["Amount: 12,000 USD to 15,000 USD.", CRM_WORDS, "`Amount: ${from} to ${to}.`"],
    ["Marked lost in Pipedrive", CRM_WORDS, "`Marked lost in ${label}"],
    ["Deleted in Pipedrive. Nothing is cancelled: cancel the deal if it is off.", CRM_WORDS, "`Deleted in ${label}. ${NOTHING_CANCELLED}`"],
    ["Nothing is cancelled: cancel the deal if it is off.", CRM_WORDS],
    ["crm_deal_changed", "src/lib/connectors/crm-store.ts"],
    ["Keep the deal as it is", CRM_CHANGES],
    ["crm_deal_change_kept", "src/lib/connectors/crm-store.ts"],
    // Receipts back in Pipedrive, and the reality rule (P11, P12).
    ["Receipts in Pipedrive", PIPEDRIVE_PANEL],
    ["Receipts in Pipedrive", CRM_RECEIPT_CARD, "Receipts in {view.label}"],
    ["Write receipts to Pipedrive", PIPEDRIVE_PANEL],
    ["Stop writing to Pipedrive", PIPEDRIVE_PANEL],
    [
      "This workspace pays on Arc testnet, and Pipedrive does not say which of its companies are developer sandboxes: Vestiarion never writes these receipts to Pipedrive. Reading deals and planning collections work as usual.",
      CRM_RECEIPTS_VIEW,
      "and ${label} does not say which of its companies are developer sandboxes: Vestiarion never writes these receipts to ${label}. Reading deals and planning collections work as usual.",
    ],
    ["This workspace is in shadow mode", CRM_RECEIPTS_VIEW],
    [
      "Not written: Pipedrive does not say which of its companies are developer sandboxes, so payments on Arc testnet and in shadow mode are never written to Pipedrive.",
      PIPEDRIVE_RECEIPTS,
    ],
    ["Vestiarion: Collected", PIPEDRIVE_RECEIPTS, "`Vestiarion: ${property.label}`"],
    ["Vestiarion: Collected", CRM_RECEIPTS, 'label: "Collected"'],
    ["Vestiarion: Still owed", CRM_RECEIPTS, 'label: "Still owed"'],
    ["Vestiarion: Collection currency", CRM_RECEIPTS, 'label: "Collection currency"'],
    ["Vestiarion: Collection status", CRM_RECEIPTS, 'label: "Collection status"'],
    ["Vestiarion: Last receipt date", CRM_RECEIPTS, 'label: "Last receipt date"'],
    ["Vestiarion: Last receipt amount", CRM_RECEIPTS, 'label: "Last receipt amount"'],
    ["Vestiarion: Last receipt", CRM_RECEIPTS, 'label: "Last receipt"'],
    ["Vestiarion: Reconciliation status", CRM_RECEIPTS, 'label: "Reconciliation status"'],
    ["Vestiarion: Evidence", CRM_RECEIPTS, 'label: "Evidence"'],
    ["Paid in full, Paid to date, Partly paid, Overdue, Awaiting payment or Nothing invoiced yet", DEAL_COLLECTION, 'nothing_invoiced: "Nothing invoiced yet"'],
    ["Needs review", DEAL_COLLECTION, 'needs_review: "Needs review"'],
    ["Not written yet", CRM_RECEIPT_CARD],
    ["Not allowed yet", CRM_RECEIPT_CARD],
    ["crm_receipt_written", CRM_RECEIPTS_RUN],
    ["Not written: someone changed it in Pipedrive", CRM_RECEIPTS_VIEW, "Not written: someone changed it in ${label}"],
    ["Write Vestiarion's figures to Pipedrive", CRM_RECEIPT_CARD, "Write Vestiarion&apos;s figures to {view.label}"],
    ["crm_receipt_conflict", CRM_RECEIPTS_RUN],
    ["crm_receipt_overwrite_chosen", "src/lib/connectors/crm-receipts-actions.ts"],
    ["Not written to Pipedrive yet", CRM_RECEIPTS_VIEW, "Not written to ${label} yet"],
    // Status, errors and disconnecting (P5, P8, P13, P15).
    ["Pipedrive needs you to reconnect", ACCOUNTING_STATUS, "needs you to reconnect"],
    ["Reconnect Pipedrive", PIPEDRIVE_PANEL],
    ["Pipedrive asked Vestiarion to slow down. Syncing again at", ACCOUNTING_STATUS, "asked Vestiarion to slow down. Syncing again at"],
    ["Pipedrive did not let Vestiarion add its deal fields", PIPEDRIVE_RECEIPTS],
    ["Pipedrive has a deal field named", PIPEDRIVE_RECEIPTS],
    ["Rename that field in Pipedrive, and Vestiarion adds its own.", PIPEDRIVE_RECEIPTS],
    ["Disconnect Pipedrive", PIPEDRIVE_PANEL],
    ["Pipedrive is disconnected. Deals already planned stay in Vestiarion.", PIPEDRIVE_ACTIONS],
    ["accounting_disconnected", ACCOUNTING_CONNECTIONS],
  ],
  // Zoho CRM, read only, on the CRM list HubSpot's and Pipedrive's use (Zoho CRM connector C4, C6, C10, C11, C12, C16, C18).
  "guides/zohocrm": [
    ["Connect Zoho CRM", ZOHO_CRM_PANEL],
    ["An owner or admin connects Zoho CRM.", ZOHO_CRM_PANEL],
    ["Connect as a Zoho CRM administrator to bring every deal in.", ZOHO_CRM_CONNECT_PAGE, "Connect as a Zoho CRM administrator to bring every deal"],
    ["I agree", ACCOUNTING_CONSENT],
    [
      "Vestiarion reads the deals of the Zoho CRM organization you connect, with their accounts and contacts: deal names, amounts, currencies, closing dates, pipelines and stages, account names and each deal's contact email, and the organization's name and currency. It sees the deals the Zoho CRM user who connects can see. It writes nothing to Zoho CRM.",
      ACCOUNTING_CONSENT,
    ],
    [
      "The agent's model provider (DeepSeek, on the hosted service) may see a deal's facts to decide on its collections, under that provider's own API terms.",
      ACCOUNTING_CONSENT,
      "may see a deal's facts to decide on its collections, under that provider's own API terms.",
    ],
    ["Vestiarion never uses Zoho CRM data to train or improve any AI model, and never passes it to anyone else without your workspace's say.", ACCOUNTING_CONSENT],
    ["Disconnecting stops the reading at once and revokes Vestiarion's access at Zoho. Deals already planned stay in Vestiarion.", ACCOUNTING_CONSENT],
    ["Continue to Zoho CRM", ZOHO_CRM_CONNECT_PAGE],
    ["Zoho asks you to sign in in your own data center and allow Vestiarion to read.", ZOHO_CRM_CONNECT_PAGE],
    ["ZohoCRM.modules.deals.READ", ZOHO_CRM_SETTINGS],
    ["ZohoCRM.modules.accounts.READ", ZOHO_CRM_SETTINGS],
    ["ZohoCRM.modules.contacts.READ", ZOHO_CRM_SETTINGS],
    ["ZohoCRM.org.READ", ZOHO_CRM_SETTINGS],
    ["ZohoCRM.settings.layouts.READ", ZOHO_CRM_SETTINGS],
    ["ZohoCRM.settings.pipeline.READ", ZOHO_CRM_SETTINGS],
    ["Zoho CRM is connected. Its won deals are coming in on Bills & receivables, under Deals.", ZOHO_CRM_PANEL],
    ["accounting_connected", ACCOUNTING_CONNECTIONS],
    ["Connected to", ACCOUNTING_STATUS, "`Connected to ${name}`"],
    ["Last synced 5 minutes ago.", ACCOUNTING_STATUS, "`Last synced ${"],
    ["2 won deals to plan", ZOHO_CRM_PANEL, "`${view.toPlan} won deals to plan`"],
    ["1 planned deal changed in Zoho CRM since.", ZOHO_CRM_PANEL],
    ["Vestiarion sees the deals the Zoho CRM user who connected can see, and writes nothing to Zoho CRM.", ZOHO_CRM_PANEL],
    ["Sync now", ZOHO_CRM_PANEL],
    ["Connecting Zoho CRM was cancelled. Nothing changed.", ZOHO_CRM_PANEL],
    ["This workspace is connected to another Zoho CRM organization. Disconnect it first, then connect the one you want.", ZOHO_CRM_PANEL],
    ["Only an owner or admin connects Zoho CRM, from their own browser.", ZOHO_CRM_PANEL],
    ["Zoho CRM did not finish connecting. Try again in a moment.", ZOHO_CRM_PANEL],
    ["Zoho CRM is not set up on this deployment yet.", ZOHO_CRM_PANEL],
    // Won deals to plan (C6, C10), on the CRM list.
    ["2 won deals in Zoho CRM", INVOICES_PAGE_SOURCE, 'won ${plural(toPlan, "deal", "deals")} in ${from.label}'],
    ["From Zoho CRM: 3 won deals", ZOHO_CRM_DEALS, "`From ${label}: ${won.length} won deals`"],
    ["Plan collections", ZOHO_CRM_DEALS],
    ["No amount in Zoho CRM", CRM_WORDS, "`No amount in ${label}`"],
    ["No account in Zoho CRM", CRM_WORDS, "`No ${providerWords(label).customer ?? \"company\"} in ${label}`"],
    ["No account in Zoho CRM", ACCOUNTING_WORDS, 'customer: "account"'],
    ["Open the deal", ZOHO_CRM_DEALS],
    ["No won deals from Zoho CRM yet. A deal moved to a Closed Won stage there comes in at the next sync, within 15 minutes.", ZOHO_CRM_DEALS],
    ["Not won yet: 2 deals in Zoho CRM", ZOHO_CRM_DEALS, "`Not won yet: ${open.length} deals in ${label}`"],
    ["Zoho CRM says 12,500 USD: planned as 12,500.00 USDC, one for one.", "src/lib/connectors/crm-prefill.ts", "says ${theirs}: planned as"],
    ["zohocrm-4876876000000624001", CRM_WORDS, "`zohocrm-${externalId}`"],
    ["Confirm deal", "src/components/deals/DealForm.tsx"],
    ["Billing emails from Zoho CRM", ZOHO_CRM_DEALS, "`Billing emails from ${label}`"],
    ["These customers have no billing email yet. Zoho CRM has one for the contact on their deal; use it only if it is where invoices go.", ZOHO_CRM_DEALS],
    ["Use this email", ZOHO_CRM_DEALS],
    ["counterparty_notice_email_changed", "src/lib/payment-notices.ts"],
    // The planned deal's page.
    ["Cash readiness", DEAL_CASH],
    ["No cash gap", DEAL_CASH],
    // Changes from Zoho CRM, the core's (C13).
    ["Changed in Zoho CRM", CRM_CHANGES, "Changed in ${label}"],
    ["Amount: 12,000 USD to 15,000 USD.", CRM_WORDS, "`Amount: ${from} to ${to}.`"],
    ["Close date: Sep 20, 2026 to Sep 30, 2026.", CRM_WORDS, "`Close date: ${"],
    ["Marked lost in Zoho CRM", CRM_WORDS, "`Marked lost in ${label}"],
    ["Moved back to an open stage in Zoho CRM", CRM_WORDS, "`Moved back to an open stage in ${label}"],
    ["Deleted in Zoho CRM. Nothing is cancelled: cancel the deal if it is off.", CRM_WORDS, "`Deleted in ${label}. ${NOTHING_CANCELLED}`"],
    ["Nothing is cancelled: cancel the deal if it is off.", CRM_WORDS],
    ["crm_deal_changed", "src/lib/connectors/crm-store.ts"],
    ["Change deal", CRM_CHANGES],
    ["Keep the deal as it is", CRM_CHANGES],
    ["crm_deal_change_kept", "src/lib/connectors/crm-store.ts"],
    // Status, errors and disconnecting (C15, C18).
    ["Zoho CRM needs you to reconnect", ACCOUNTING_STATUS, "needs you to reconnect"],
    ["Reconnect Zoho CRM", ZOHO_CRM_PANEL],
    ["Zoho CRM asked Vestiarion to slow down. Syncing again at", ACCOUNTING_STATUS, "asked Vestiarion to slow down. Syncing again at"],
    ["The last sync with Zoho CRM failed", ACCOUNTING_STATUS, "`The last sync with ${label} failed`"],
    ["Synced. No new deals.", ZOHO_CRM_ACTIONS],
    ["Disconnect Zoho CRM", ZOHO_CRM_PANEL],
    ["Zoho CRM is disconnected. Deals already planned stay in Vestiarion.", ZOHO_CRM_ACTIONS],
    ["accounting_disconnected", ACCOUNTING_CONNECTIONS],
  ],
  // Requests for more time (term requests X1-X7).
  "guides/vendor-documents": [
    // Asking the vendor for a missing document (document requests ER1-ER6).
    ["Ask vendors for missing documents", "src/components/DocumentRequestsPanel.tsx"],
    ["document_requests_changed", "src/lib/document-requests/setting.ts"],
    ["Vestiarion would ask Northstar Studio for the purchase order. Turn on vendor requests in Settings to send it.", "src/lib/document-requests/rules.ts", "Turn on vendor requests in Settings to send it."],
    ["document_request_drafted", "src/lib/agent/document-requests.ts"],
    ["Asked Northstar Studio for the purchase order on Oct 23; the link expires Nov 6.", "src/lib/document-requests/rules.ts", "; the link expires "],
    ["document_requested", "src/lib/agent/document-requests.ts"],
    ["Send the document", "src/components/document-requests/DocumentUploadForm.tsx"],
    ["document_received", "src/lib/document-requests/intake.ts"],
    ["Northstar Studio sent a document on Oct 24.", "src/lib/document-requests/rules.ts", " sent a document on "],
    ["Open the PDF", "src/components/document-requests/DocumentRequestLine.tsx", "Open the {documentKindWord(view.fileType)}"],
    ["Revoke", "src/components/document-requests/DocumentRequestLine.tsx"],
    ["document_request_revoked", "src/lib/document-requests/read.ts"],
    ["Not available in this workspace yet.", "src/components/DocumentRequestsPanel.tsx"],
    // Checking the vendor's document against the bill (document checks DK4-DK13).
    ["Vestiarion checks it against the bill at its next cycle, usually within a minute.", "src/lib/document-requests/rules.ts"],
    ["document_checked", "src/lib/agent/document-checks.ts"],
    [
      "Vendor, amount and purchase order PO-2215 match the bill. Vestiarion added the purchase order and checked the bill again. A person approves the payment: the agent does not pay it on its own.",
      "src/lib/document-requests/rules.ts",
      " Vestiarion added the purchase order and checked the bill again. A person approves the payment: the agent does not pay it on its own.",
    ],
    ["Vendor, amount and purchase order PO-2215 match the bill.", "src/lib/document-requests/rules.ts", "Vendor, amount and purchase order ${po} match the bill."],
    ["Its purchase order came from a vendor's document, which a person approves", "src/lib/rule-words.ts", "its purchase order came from a vendor's document, which a person approves"],
    ["The document says 8.50 USDC; the bill says 8.00 USDC.", "src/lib/document-requests/check.ts", "; the bill says "],
    ["The bill still waits: check it with Northstar Studio, or add the details yourself.", "src/lib/document-requests/rules.ts", " The bill still waits: check it with "],
    // What the reader noted in a flagged document, quoted beneath the line (document checks DK4, amended 2026-10-26).
    ["The reader flagged something in it for a person to check.", "src/lib/document-requests/check.ts"],
    ['The reader noted: "', "src/lib/document-requests/rules.ts", 'The reader noted: "${note}"'],
    ["(link removed)", "src/lib/document-requests/check.ts"],
    ["(email address removed)", "src/lib/document-requests/check.ts"],
    ["(token removed)", "src/lib/document-requests/check.ts"],
    ["readerNote", "src/lib/agent/document-checks.ts"],
    [
      "Only your team can mark the goods received: do it in Add details once you have them, and a person then approves the payment.",
      "src/lib/document-requests/rules.ts",
      " Only your team can mark the goods received: do it in Add details once you have them, and a person then approves the payment.",
    ],
    ["It is an image. Only a PDF with its text is checked.", "src/lib/document-requests/check.ts"],
    ["This PDF could not be read.", "src/lib/document-requests/check.ts"],
    ["Vendor requests are in shadow, so the bill was left as it is: add the purchase order yourself.", "src/lib/document-requests/rules.ts"],
    ["Attach a document", "src/components/document-requests/AttachDocumentDialog.tsx"],
    ["Attach and check", "src/components/document-requests/AttachDocumentDialog.tsx"],
    ["A member attached Northstar Studio's document on Oct 25.", "src/lib/document-requests/rules.ts", "A member attached ${vendorName}'s document on "],
  ],
  "guides/more-time": [
    ["The agent does not ask suppliers for more time. An owner or admin turns it on.", TERMS_CARD],
    ["More time when cash is short", TERMS_CARD, 'title="More time when cash is short"'],
    ["Up to", TERMS_CARD, '<span>Up to</span>'],
    ["Let the agent ask for more time", TERMS_CARD],
    ["The agent now asks suppliers for more time on bills held for cash.", TERMS_ACTIONS],
    ["term_requests_on", TERMS_LIB],
    ["Set the most days to ask for, from 3 to 30.", TERMS_LIB, 'Set the most days to ask for, from ${MIN_TERM_DAYS} to ${MAX_TERM_DAYS}.'],
    ["Stop the agent's requests", TERMS_CARD],
    ["The agent no longer asks for more time. Requests already out still stand.", TERMS_ACTIONS],
    ["term_requests_off", TERMS_LIB],
    ["term_request_sent", TERMS_AGENT],
    ["daysLimited", TERMS_AGENT],
    ["term_request_skipped", TERMS_AGENT],
    ["term_request_withdrawn", TERMS_AGENT],
    ["If you decline, or do nothing, the invoice stays due on", TERMS_EMAIL],
    ["See the request", TERMS_EMAIL],
    ["Payment terms", TERMS_DECISION],
    ["Pinecrest Studio asks to pay invoice INV-108 on Nov 13, 2026 instead of Oct 30, 2026: 14 more days, for the full 1,000.00 USDC.", TERMS_WORDS],
    ["Agree to the new date", TERMS_DECISION],
    ["Decline", TERMS_DECISION],
    ["Agreed. The invoice now falls due on the new date, for the same amount.", TERMS_DECIDE],
    ["term_request_accepted", TERMS_LIB],
    ["terms_link", TERMS_LIB],
    ["Declined. The invoice stays due on its original date.", TERMS_DECIDE],
    ["term_request_declined", TERMS_LIB],
    ["This link is no longer valid. Ask the business that sent it for a new one.", TERMS_PAGE],
    ["This invoice changed since the request was made, so nothing changed. Ask the business for a new request.", TERMS_DECIDE],
    ["In this sandbox, the requests go to the email of whoever turned them on, who answers as the supplier.", TERMS_CARD],
    ["[Sandbox]", TERMS_EMAIL, '"[Sandbox] "'],
  ],
  // Early-payment offers (early-payment offers E1-E8).
  "guides/early-payment-offers": [
    ["An owner or admin makes the offer.", OFFERS_CARD],
    ["Pay early for a discount", OFFERS_CARD, 'title="Pay early for a discount"'],
    ["Paying 20 days early for 1.00% is like earning 18.3% a year, above the reserve's 4.2%.", OFFERS_WORDS, "is like earning ${yearly}% a year${reserve}."],
    ["Offer this discount for paying today", OFFERS_CARD],
    ["Offer made. Send the supplier this link: it works once.", OFFERS_ACTIONS],
    ["Copy the offer link", OFFERS_CARD],
    ["early_payment_offered", OFFERS_LIB],
    ["Offer out:", OFFERS_CARD],
    ["Withdraw", OFFERS_CARD],
    ["Offer withdrawn. The link no longer works.", OFFERS_ACTIONS],
    ["early_payment_offer_withdrawn", OFFERS_LIB],
    ["This bill can no longer take an offer: it changed, a payment started, or it falls due within 3 days.", OFFERS_LIB],
    ["Pinecrest Studio offers to pay invoice INV-108 today: 990.00 USDC instead of 1,000.00 USDC on Oct 30, 2026.", OFFERS_WORDS, "offers to pay ${bill} today: "],
    ["Accept: get paid today", OFFER_DECISION],
    ["Decline", OFFER_DECISION],
    ["Accepted. The business pays you today, at the discounted amount, once its usual checks pass.", OFFER_ACTIONS],
    ["Declined. Your invoice is paid as planned, on its due date.", OFFER_ACTIONS],
    ["early_payment_offer_declined", OFFERS_LIB],
    ["This link is no longer valid. Ask the business that sent it for a new one.", OFFER_PAGE],
    ["This invoice changed since the offer was made, so nothing changed. Ask the business for a new offer.", OFFER_ACTIONS],
    ["early_payment_offer_accepted", OFFERS_LIB],
  ],
  // Discounts the agent offers customers for paying early (customer discounts C1-C6).
  "guides/customer-discounts": [
    ["A sandbox has no wallet to receive a payment in, so the agent offers its sample customers nothing.", DISCOUNTS_CARD],
    ["The agent offers customers no discounts. An owner or admin turns it on.", DISCOUNTS_CARD],
    ["Paid sooner when cash is short", DISCOUNTS_CARD, 'title="Paid sooner when cash is short"'],
    ["Let the agent offer discounts", DISCOUNTS_CARD],
    ["While bills are held for cash, the agent now offers customers a discount to pay early.", DISCOUNTS_ACTIONS],
    ["customer_offers_on", DISCOUNTS_LIB],
    ["Stop the agent's discounts", DISCOUNTS_CARD],
    ["The agent no longer offers customers discounts. Offers already out still stand.", DISCOUNTS_ACTIONS],
    ["customer_offers_off", DISCOUNTS_LIB],
    ["customer_discount_offered", DISCOUNTS_STAGE],
    ["customer_discount_skipped", DISCOUNTS_STAGE],
    ["Pinecrest Studio offers 1.00% off invoice INV-2041: pay 297.00 USDC by Oct 22, 2026 instead of 300.00 USDC on Nov 16, 2026.", DISCOUNTS_WORDS, "% off ${invoice}: pay "],
    ["Accept: pay less by paying early", DISCOUNT_DECISION],
    ["No thanks", DISCOUNT_DECISION],
    ["Accepted. Pay the discounted amount through the invoice's pay link by the day shown.", DISCOUNT_ACTIONS],
    ["Open the pay link", DISCOUNT_DECISION],
    ["customer_discount_accepted", DISCOUNTS_LIB],
    ["No discount, then. The invoice stays as it was, due on its due date.", DISCOUNT_ACTIONS],
    ["customer_discount_declined", DISCOUNTS_LIB],
    ["This invoice changed since the offer was made, so nothing changed. Ask the business for a new offer.", DISCOUNT_ACTIONS],
    ["This link is no longer valid. Ask the business that sent it for a new one.", DISCOUNT_PAGE],
    ["customer_discount_taken", "src/lib/agent/receipts.ts"],
    ["Northwind Goods paid 297.00 USDC at 1.00% off 300.00, by Oct 22, 2026.", DISCOUNTS_WORDS, " USDC at ${row.pct.toFixed(2)}% off "],
  ],
  // Bank payouts through BlindPay (bank payouts B3, B4, B6, B7, B12).
  "guides/bank-payouts": [
    ["Bank payouts", BANK_PANEL, 'title="Bank payouts"'],
    ["Accept BlindPay's terms and set up", BANK_PANEL, "Accept BlindPay&apos;s terms and set up"],
    ["An owner sets up bank payouts.", BANK_PANEL],
    ["Bank payouts are set up. Add a vendor's bank account on Counterparties to pay it in pesos.", BANK_PANEL],
    ["bank_payouts_set_up", BANK_COMMANDS],
    ["Approved by BlindPay", BANK_PANEL],
    ["BlindPay is checking the business", BANK_PANEL],
    ["BlindPay did not send back the accepted terms, so nothing changed. Start again.", BANK_PANEL],
    ["BlindPay did not finish setting the workspace up. Try again in a moment.", BANK_PANEL],
    ["Only an owner sets up bank payouts.", BANK_PANEL],
    ["Bank payouts are not set up on this deployment yet.", BANK_PANEL],
    ["Bank account in Mexico (SPEI)", BANK_ACCOUNT],
    ["None: paid to its address.", BANK_ACCOUNT],
    ["Name the account is held in", BANK_ACCOUNT],
    ["18 digits, from the vendor's bank statement or app.", BANK_ACCOUNT],
    ["Vestiarion keeps only the bank and the last four digits; the CLABE goes to BlindPay.", BANK_ACCOUNT],
    ["Paid to BBVA ····9716, Ana López, through BlindPay.", BANK_ACCOUNT, "Paid to {bankAccountWords(account)}, through BlindPay."],
    ["BlindPay is checking it.", BANK_ACCOUNT],
    ["counterparty_bank_account_set", BANK_COMMANDS],
    ["Paid to its address again.", BANK_ACTIONS],
    ["That CLABE does not check: it is 18 digits, the last one a control digit. Check it with the vendor.", BANK_COMMANDS],
    ["Only a vendor's bills are paid to a bank account.", BANK_COMMANDS],
    ["BlindPay refused this bank account. Check the CLABE and the beneficiary's name with the vendor.", BANK_COMMANDS],
    ["Set up bank payouts under Settings, Bank payouts, first.", BANK_COMMANDS],
    ["This vendor is paid to a bank account through BlindPay, and a person approves every bank payout. Check what the vendor receives, then pay it in Approvals.", "src/lib/next-step.ts"],
    [
      "Paid to a bank account in Mexico: BBVA ····9716, Ana López, through BlindPay.",
      BANK_WORDS,
      "`Paid to a bank account in Mexico: ${clabeBank(bank.bankCode)} ····${bank.last4}, ${bank.beneficiaryName}, through BlindPay.",
    ],
    ["Ana López receives about 1,814.00 MXN (18.35 MXN per USDC, BlindPay's fees 2.10 USDC).", BANK_WORDS, "receives about ${pesos(bank.quote.receiverAmount)} MXN (${rate}BlindPay's fees"],
    ["Approve and pay asks BlindPay for a fresh quote.", BANK_WORDS],
    ["Pay 100.00 USDC to Taller Norte's bank account in Mexico now?", "src/components/ApprovalCard.tsx", "USDC to ${payable.counterpartyName}'s bank account in Mexico now?"],
    ["Only USDC is paid to a bank account", BANK_WORDS],
    ["approval_paid", "src/lib/agent/approvals.ts"],
    ["BlindPay's quote expired before the payout: nothing was sent. Approve again for a new quote.", BANK_PAYOUT],
    // Test USDB on Arc testnet (B13).
    ["On Arc testnet BlindPay takes its test token, USDB, from the operating wallet, not USDC.", BANK_PANEL],
    ["Mint 100 test USDB", BANK_PANEL],
    ["bank_payouts_test_token_minted", "src/lib/bank-payouts/test-token.ts"],
    ["The operating wallet holds less USDB than this payout takes: nothing was sent. Fund it with USDB first.", BANK_PAYOUT, "than this payout takes: nothing was sent. Fund it with"],
  ],
  "guides/asana": [
    ["Connect Asana", ASANA_PANEL],
    ["This milestone is linked to a Linear issue. Unlink the issue first to accept the work from Asana.", ASANA_COMMANDS],
    ["This milestone is linked to a Jira issue. Unlink the issue first to accept the work from Asana.", ASANA_COMMANDS],
    ["An owner or admin connects Asana.", ASANA_PANEL],
    ["I agree", ACCOUNTING_CONSENT],
    ["Continue to Asana", ASANA_CONNECT_PAGE],
    ["It keeps the links and names, not the words of the description or the comments.", ACCOUNTING_CONSENT],
    ["Nothing from Asana sets an amount or a payee.", ACCOUNTING_CONSENT, "Nothing from ${label} sets an amount or a payee."],
    ["Asana is connected. Link a milestone to its Asana task on Contractors.", ASANA_PANEL],
    ["accounting_connected", ACCOUNTING_CONNECTIONS],
    ["Accept from Asana", ASANA_CARD],
    ["Link the task", ASANA_CARD],
    ["Vestiarion reads the task through Asana with this workspace's connection, never by opening the link.", ASANA_CARD, "Vestiarion reads the task through Asana with this workspace&apos;s connection, never by opening the link."],
    ["Choose the task in Asana instead", ASANA_CARD],
    ["Link this task", ASANA_CARD],
    ["That Asana task is linked to another milestone already: one task verifies one milestone.", ASANA_COMMANDS],
    ["asana_task_linked", ASANA_COMMANDS],
    ["Unlink the task", ASANA_CARD],
    ["asana_task_unlinked", ASANA_COMMANDS],
    ["Acceptance criteria, from the agreement", ASANA_CARD],
    ["Add the criteria", ASANA_CARD],
    ["The task is completed, but the milestone has no acceptance criteria. Add the criteria from the agreement, then accept the work.", ASANA_ACCEPTANCE],
    ["milestone_criteria_set", ASANA_COMMANDS],
    ["Waiting for the task", ASANA_ACCEPTANCE],
    ["Ready for acceptance", ASANA_ACCEPTANCE],
    ["Held for review", ASANA_ACCEPTANCE],
    ["Check Asana now", ASANA_CARD],
    ["asana_task_ready", ASANA_READS],
    ["Deliverables in Asana", ASANA_CARD],
    ["I checked each criterion against these deliverables, as shown here.", ASANA_CARD],
    ["Accept the work", ASANA_CARD],
    ["Accepted. The agent decides on pay within a minute, under every guardrail.", ASANA_COMMANDS],
    ["The deliverables changed in Asana since you opened this. Look at them again before accepting.", ASANA_COMMANDS],
    ["milestone_accepted", ASANA_COMMANDS],
    ["You are this milestone's payee, so someone else accepts the work.", ASANA_ACCEPTANCE],
    ["Your Asana account is this milestone's payee, so someone else accepts the work.", ASANA_ACCEPTANCE],
    ["You are this milestone's payee, so someone else approves paying it.", MILESTONE_COMMAND],
    ["milestone_acceptance_withdrawn", ASANA_READS],
    ["Changed after payment", ASANA_ACCEPTANCE],
    ["The task changed in Asana after the payment was sent. Review it with the contractor: Vestiarion does not take a payment back.", ASANA_ACCEPTANCE],
    ["Evidence checked by a person", ASANA_PANEL],
    ["Disputes", ASANA_PANEL],
    ["From acceptance to the agent's decision", ASANA_PANEL, "From acceptance to the agent&apos;s decision"],
    ["Asana reported the task completed.", EVIDENCE_CHAIN],
    ["Reconnect Asana", ASANA_PANEL],
    ["Asana did not answer just now. It is read again within 15 minutes.", ASANA_READS],
    ["Asana is not set up on this deployment yet.", ASANA_PANEL],
    ["Disconnect Asana", ASANA_PANEL],
    ["accounting_disconnected", ACCOUNTING_CONNECTIONS],
    ["Acceptances already recorded stay in Vestiarion's signed ledger.", ACCOUNTING_CONSENT],
  ],
  "guides/google-drive": [
    ["Bills & receivables", APP_NAV],
    ["Settings", APP_NAV],
    ["An owner or admin can connect Google Drive.", DRIVE_PANEL],
    ["Check Google Drive now", DRIVE_CHECK],
    ["Connect Google Drive", DRIVE_PANEL],
    ["Vestiarion reads only the one folder an owner or admin of this workspace chooses, and writes nothing to your Drive.", ACCOUNTING_CONSENT],
    ["The files already in the folder when it was chosen are never read.", ACCOUNTING_CONSENT],
    ["never the file itself", ACCOUNTING_CONSENT],
    ["I agree", ACCOUNTING_CONSENT],
    ["Continue to Google", DRIVE_CONNECT_PAGE],
    ["Google warns you first", DRIVE_CONNECT_PAGE],
    ["Google hasn't verified this app", DRIVE_CONNECT_PAGE, "Google hasn&apos;t verified this app"],
    ["choose **Advanced**, then the link to go to Vestiarion", DRIVE_CONNECT_PAGE, "choose Advanced, then the link to go to Vestiarion"],
    ["Google Drive is connected. Vestiarion reads only the folder chosen on this card.", DRIVE_PANEL],
    ["Connected to the Google Drive of", DRIVE_PANEL],
    ["accounting_connected", ACCOUNTING_CONNECTIONS],
    ["The folder's link from Google Drive", DRIVE_PANEL, "The folder&apos;s link from Google Drive"],
    ["Choose the folder", DRIVE_PANEL],
    ["Vestiarion reads the folder through this connection, never by opening the link.", DRIVE_PANEL],
    ["Files added to it from now on come in for review on Bills & receivables", DRIVE_ACTIONS],
    ["Reading", DRIVE_PANEL],
    ["google_drive_folder_chosen", DRIVE_FOLDER],
    ["That link is to a file, not a folder. Paste the link of the folder the bills are saved in.", DRIVE_ACTIONS],
    ["That folder is in the trash in Google Drive. Restore it, or choose another folder.", DRIVE_ACTIONS],
    ["That folder holds more than 1,000 files. Choose a new, empty folder, or one with at most 1,000 files.", DRIVE_ACTIONS],
    ["Choose another folder", DRIVE_PANEL],
    ["Files added to it since it was first chosen come in for review on Bills & receivables", DRIVE_ACTIONS],
    ["It waits in the review list on Bills & receivables.", DRIVE_ACTIONS, '"It waits" : "They wait"} in the review list on Bills & receivables.'],
    ["No new file.", DRIVE_ACTIONS],
    ["A read is running already. Look again in a minute.", DRIVE_ACTIONS],
    ["Nothing waiting for review", BILLS_SUMMARY],
    ["Check Google Drive", INVOICES_PAGE, 'label: "Check Google Drive"'],
    ["From a document", NEW_MENU],
    ["Save it as a PDF with text, or type it in with Finish and add.", DRIVE_READ],
    ["It is a Google Docs file, which has no PDF to read. Download it as PDF into the folder, or type it in with Finish and add.", DRIVE_READ],
    ["It is a shortcut to a file kept elsewhere. Put the file itself in the folder, or type it in with Finish and add.", DRIVE_READ],
    ["It is larger than 4 MB. Save a smaller PDF into the folder, or type it in with Finish and add.", DRIVE_READ],
    ["New invoice from Google Drive", DRIVE_READ],
    ["Review in Bills & receivables", DRIVE_READ],
    ["invoice_drive_file_received", DRIVE_READ],
    ["Waiting for review", DRIVE_PANEL],
    ["2 by email, 1 from Google Drive", REVIEW_WORDS, "by email, ${drive} from Google Drive"],
    ["From email and Google Drive", REVIEW_WORDS],
    ["From Google Drive", INBOX_EMAILS],
    ["Anyone who can add files to the folder can put one here: check it is the vendor's invoice.", INBOX_EMAILS],
    ["Add, goods received", INBOX_EMAILS],
    ["Add, not received yet", INBOX_EMAILS],
    ['via: "google_drive"', "src/lib/commands/invoices.ts"],
    ["driveFileId", "src/lib/commands/invoices.ts"],
    ["Edit and add", INBOX_EMAILS],
    ["Finish and add", INBOX_EMAILS],
    ["Dismiss", INBOX_EMAILS],
    ["invoice_drive_file_dismissed", INBOX_COMMANDS],
    ["This invoice was already decided, or cannot be added as it was read.", INBOX_COMMANDS],
    ["Last read", DRIVE_VIEWS],
    ["Not read yet. Vestiarion reads it within 15 minutes.", DRIVE_VIEWS],
    ["Files read in the last 30 days", DRIVE_PANEL],
    ["Added as bills in the last 30 days", DRIVE_PANEL],
    ["Google Drive needs you to reconnect", DRIVE_PANEL],
    ["Reconnect Google Drive", DRIVE_PANEL],
    ["Connector problem", TRIAGE],
    [
      "Google Drive no longer has this folder for the connected account: it was deleted, moved to the trash, or is no longer shared with it. Vestiarion reads it again by itself once that account can open it.",
      DRIVE_READ,
    ],
    ["Google asked Vestiarion to slow down, so the folder was not read in full. It is read again later.", DRIVE_READ],
    ["Google Drive is not set up on this deployment yet.", DRIVE_PANEL],
    ["Disconnect Google Drive", DRIVE_PANEL],
    ["the same Google account is still connected elsewhere in Vestiarion", DRIVE_ACTIONS, "The same Google account is still connected elsewhere in Vestiarion"],
    ["Files already read stay in the review list on Bills & receivables.", ACCOUNTING_STATUS],
    ["accounting_disconnected", ACCOUNTING_CONNECTIONS],
  ],
  "guides/linear": [
    ["Connect Linear", LINEAR_PANEL],
    ["An owner or admin connects Linear.", LINEAR_PANEL],
    ["I agree", ACCOUNTING_CONSENT],
    ["Continue to Linear", LINEAR_CONNECT_PAGE],
    ["Linear asks you to allow read access as yourself", LINEAR_CONNECT_PAGE],
    ["It keeps the links and names, not the words of the description or the comments.", ACCOUNTING_CONSENT],
    ["Linear tells Vestiarion when a linked issue, its comments or its attachments change, and Vestiarion then reads the issue again from Linear.", ACCOUNTING_CONSENT],
    ["Vestiarion writes nothing to Linear.", ACCOUNTING_CONSENT],
    ["Nothing from Linear sets an amount or a payee.", ACCOUNTING_CONSENT],
    ["Linear is connected. Link a milestone to its Linear issue on Contractors.", LINEAR_PANEL],
    ["accounting_connected", ACCOUNTING_CONNECTIONS],
    ["Accept from Linear", LINEAR_CARD],
    ["The Linear issue the work is delivered in", LINEAR_CARD],
    ["Link the issue", LINEAR_CARD],
    ["Vestiarion reads the issue through Linear with this workspace's connection, never by opening the link.", LINEAR_CARD, "Vestiarion reads the issue through Linear with this workspace&apos;s connection, never by opening the link."],
    ["Linear does not show that issue to the connected account. Check the ID, or ask whoever connected Linear to join the issue's team.", LINEAR_COMMANDS],
    ["That link is to another Linear workspace than the one connected. Link an issue of the connected workspace.", LINEAR_COMMANDS],
    ["That Linear issue is linked to another milestone already: one issue verifies one milestone.", LINEAR_COMMANDS],
    ["This milestone is linked to an Asana task. Unlink the task first to accept the work from Linear.", LINEAR_COMMANDS],
    ["This milestone is linked to a Jira issue. Unlink the issue first to accept the work from Linear.", LINEAR_COMMANDS],
    ["linear_issue_linked", LINEAR_COMMANDS],
    ["Unlink the issue", LINEAR_CARD],
    ["linear_issue_unlinked", LINEAR_COMMANDS],
    ["Acceptance criteria, from the agreement", LINEAR_CARD],
    ["Add the criteria", LINEAR_CARD],
    ["Accept from Asana", ASANA_CARD],
    ["The issue is done, but the milestone has no acceptance criteria. Add the criteria from the agreement, then accept the work.", LINEAR_ACCEPTANCE],
    ["The work was accepted against these criteria. Unlink the issue to change them.", LINEAR_COMMANDS],
    ["milestone_criteria_set", LINEAR_COMMANDS],
    ["Waiting for the issue", LINEAR_ACCEPTANCE],
    ["Ready for acceptance", LINEAR_ACCEPTANCE],
    ["Held for review", LINEAR_ACCEPTANCE],
    ["Check Linear now", LINEAR_CARD],
    ["Check linked issues now", LINEAR_PANEL],
    ["linear_issue_ready", LINEAR_READS],
    ["Deliverables in Linear", LINEAR_CARD],
    [
      "Linear has more than Vestiarion reads: the first 50 attachments and 100 comments were checked.",
      LINEAR_VIEWS,
      "Linear has more than Vestiarion reads: the first ${ATTACHMENTS_READ} attachments and ${COMMENTS_READ} comments were checked.",
    ],
    ["I checked each criterion against these deliverables, as shown here.", LINEAR_CARD],
    ["Accept the work", LINEAR_CARD],
    ["Accepted. The agent decides on pay within a minute, under every guardrail.", LINEAR_COMMANDS],
    ["The deliverables changed in Linear since you opened this. Look at them again before accepting.", LINEAR_COMMANDS],
    ["linear_work_accepted", LINEAR_ACCEPTANCE],
    ["You are this milestone's payee, so someone else accepts the work.", LINEAR_ACCEPTANCE],
    ["Your Linear account is this milestone's payee, so someone else accepts the work.", LINEAR_ACCEPTANCE],
    ["You are this milestone's payee, so someone else approves paying it.", MILESTONE_COMMAND],
    ["linear_acceptance_withdrawn", LINEAR_ACCEPTANCE],
    ["To take the acceptance back, unlink the issue: the milestone then waits for verification again.", LINEAR_CARD],
    ["Revoke manually", MILESTONE_CHECK],
    ["Changed after payment", LINEAR_ACCEPTANCE],
    ["The issue changed in Linear after the payment was sent. Review it with the contractor: Vestiarion does not take a payment back.", LINEAR_ACCEPTANCE],
    ["Evidence checked by a person", LINEAR_PANEL],
    ["Disputes", LINEAR_PANEL],
    ["From acceptance to the agent's decision", LINEAR_PANEL, "From acceptance to the agent&apos;s decision"],
    ["Linear reported the issue done.", EVIDENCE_CHAIN],
    ["Reconnect Linear", LINEAR_PANEL],
    ["Linear did not answer just now. It is read again within 15 minutes.", LINEAR_READS],
    ["Linear is not set up on this deployment yet.", LINEAR_PANEL],
    ["Disconnect Linear", LINEAR_PANEL],
    ["accounting_disconnected", ACCOUNTING_CONNECTIONS],
    ["Acceptances already recorded stay in Vestiarion's signed ledger.", ACCOUNTING_CONSENT],
  ],
  "guides/jira": [
    ["Connect Jira", JIRA_PANEL],
    ["An owner or admin connects Jira.", JIRA_PANEL],
    ["I agree", ACCOUNTING_CONSENT],
    ["Continue to Jira", JIRA_CONNECT_PAGE],
    ["What Vestiarion does with Jira's data", JIRA_CONNECT_PAGE],
    ["Atlassian asks you to allow access as yourself to one Jira site", JIRA_CONNECT_PAGE],
    ["It keeps the links and names, not the words of the description or the comments, and keeps no Atlassian account ID, name or email.", ACCOUNTING_CONSENT],
    ["Nothing from Jira sets an amount or a payee.", ACCOUNTING_CONSENT, "Nothing from ${label} sets an amount or a payee."],
    ["Jira is connected. Link a milestone to its Jira issue on Contractors.", JIRA_PANEL],
    ["accounting_connected", ACCOUNTING_CONNECTIONS],
    ["This workspace is connected to another Jira site. Disconnect it first, then connect the one you want.", JIRA_PANEL],
    ["Choose the Jira site to connect", JIRA_CONNECT_PAGE],
    ["Connect this site", JIRA_CONNECT_PAGE],
    ["The time to choose a Jira site ran out", JIRA_CONNECT_PAGE],
    ["Your Atlassian account has no Jira site Vestiarion can read. Connect with the account you use Jira with, or ask the site's admin whether apps are allowed.", JIRA_PANEL],
    ["Accept from Jira", JIRA_CARD],
    ["The Jira issue the work is delivered in", JIRA_CARD],
    ["Link the issue", JIRA_CARD],
    ["Vestiarion reads the issue through Jira with this workspace's connection, never by opening the link.", JIRA_CARD, "Vestiarion reads the issue through Jira with this workspace&apos;s connection, never by opening the link."],
    ["That is not a Jira issue. Paste the issue's link from Jira, or its key, such as ENG-123.", JIRA_COMMANDS],
    ["That issue is on another Jira site than the one connected (your-site.atlassian.net). Link an issue of the connected site.", JIRA_COMMANDS, "That issue is on another Jira site than the one connected (${host}). Link an issue of the connected site."],
    ["Jira does not show ENG-123 to the connected account. Check the key, or ask whoever connected Jira to open the project.", JIRA_COMMANDS, "Jira does not show ${ref.key} to the connected account. Check the key, or ask whoever connected Jira to open the project."],
    ["That Jira issue is linked to another milestone already: one issue verifies one milestone.", JIRA_COMMANDS],
    ["This milestone is linked to an Asana task. Unlink the task first to accept the work from Jira.", JIRA_COMMANDS],
    ["This milestone is linked to a Linear issue. Unlink the issue first to accept the work from Jira.", JIRA_COMMANDS],
    ["jira_issue_linked", JIRA_COMMANDS],
    ["Unlink the issue", JIRA_CARD],
    ["jira_issue_unlinked", JIRA_COMMANDS],
    ["Acceptance criteria, from the agreement", JIRA_CARD],
    ["Add the criteria", JIRA_CARD],
    ["The issue is done, but the milestone has no acceptance criteria. Add the criteria from the agreement, then accept the work.", JIRA_ACCEPTANCE],
    ["The work was accepted against these criteria. Unlink the issue to change them.", JIRA_COMMANDS],
    ["milestone_criteria_set", JIRA_COMMANDS],
    ["Waiting for the issue", JIRA_ACCEPTANCE],
    ["Ready for acceptance", JIRA_ACCEPTANCE],
    ["Held for review", JIRA_ACCEPTANCE],
    ["Jira resolved the issue as Won't Do, which is not done. Nothing is accepted from it: reopen it, or link another issue.", JIRA_ACCEPTANCE, "Jira resolved the issue as ${resolution}, which is not done. Nothing is accepted from it: reopen it, or link another issue."],
    ["Done in Jira on Nov 6, 2026 (Done, resolved as Done).", JIRA_VIEWS, "Done in Jira${link.completedAt ? ` on ${utcDay(link.completedAt)}` : \"\"}"],
    ["Not done in Jira yet. It is read again when it changes there. Deliverables are read once it is done.", JIRA_ACCEPTANCE],
    ["Check Jira now", JIRA_CARD],
    ["Check linked issues now", JIRA_PANEL],
    ["jira_issue_ready", JIRA_READS],
    ["Deliverables in Jira", JIRA_CARD],
    ["Web link", JIRA_CARD],
    ["Link in the description", JIRA_CARD],
    ["Link in a comment", JIRA_CARD],
    ["Jira has more than Vestiarion reads: the first 50 attachments, 50 web links and the newest 50 comments were checked.", JIRA_VIEWS, "Jira has more than Vestiarion reads: the first ${ATTACHMENTS_READ} attachments, ${REMOTE_LINKS_READ} web links and the newest ${COMMENTS_READ} comments were checked."],
    ["I checked each criterion against these deliverables, as shown here.", JIRA_CARD],
    ["Accept the work", JIRA_CARD],
    ["Accepted. The agent decides on pay within a minute, under every guardrail.", JIRA_COMMANDS],
    ["The deliverables changed in Jira since you opened this. Look at them again before accepting.", JIRA_COMMANDS],
    ["jira_work_accepted", JIRA_ACCEPTANCE],
    ["Deliverables accepted", JIRA_CARD],
    ["You are this milestone's payee, so someone else accepts the work.", JIRA_ACCEPTANCE],
    ["Your Atlassian account is this milestone's payee, so someone else accepts the work.", JIRA_ACCEPTANCE],
    ["You are this milestone's payee, so someone else approves paying it.", "src/lib/commands/milestones.ts"],
    ["jira_acceptance_withdrawn", JIRA_ACCEPTANCE],
    ["The issue was reopened in Jira after the work was accepted, so the acceptance was taken back before any payment. Accept it again once it is done.", JIRA_ACCEPTANCE],
    ["To take the acceptance back, unlink the issue: the milestone then waits for verification again.", JIRA_CARD],
    ["Changed after payment", JIRA_ACCEPTANCE],
    ["The issue changed in Jira after the payment was sent. Review it with the contractor: Vestiarion does not take a payment back.", JIRA_ACCEPTANCE],
    ["Evidence checked by a person", JIRA_PANEL],
    ["Disputes", JIRA_PANEL],
    ["From acceptance to the agent's decision", JIRA_PANEL, "From acceptance to the agent&apos;s decision"],
    ["Jira last told Vestiarion of a change", JIRA_VIEWS],
    ["Jira has not told Vestiarion of a change yet. Linked issues are read every 15 minutes.", JIRA_VIEWS],
    ["Jira's notices are not reaching Vestiarion: the 15-minute check found a change Jira did not send. Linked issues are still read every 15 minutes.", JIRA_VIEWS],
    ["Jira did not take Vestiarion's webhook:", JIRA_VIEWS],
    ["Jira reported the issue done.", EVIDENCE_CHAIN],
    ["Reconnect Jira", JIRA_PANEL],
    ["Jira no longer shows Vestiarion the Northstar site: the site was removed, or the person who connected Jira lost access to it. Reconnect Jira.", JIRA_WEBHOOKS, "Jira no longer shows Vestiarion the ${siteName} site: the site was removed, or the person who connected Jira lost access to it. Reconnect Jira."],
    ["Jira did not answer just now. It is read again within 15 minutes.", JIRA_READS, "const RETRY = \"It is read again within 15 minutes.\";"],
    ["Jira did not answer just now.", JIRA_READS, "Jira did not answer just now. ${RETRY}"],
    ["Jira asked Vestiarion to slow down.", JIRA_READS, "Jira asked Vestiarion to slow down. ${RETRY}"],
    ["Jira is not set up on this deployment yet.", JIRA_PANEL],
    ["Disconnect Jira", JIRA_PANEL],
    ["Jira is disconnected, and its webhook deleted. Acceptances already recorded stay in Vestiarion.", JIRA_ACTIONS, "Jira is disconnected, and its webhook deleted. Acceptances already recorded stay in Vestiarion. ${AT_ATLASSIAN}"],
    ["Jira ends its webhook within 30 days.", JIRA_ACTIONS],
    ["To end Vestiarion's access at Atlassian too, remove it from Connected apps in your Atlassian account settings.", JIRA_ACTIONS],
    ["accounting_disconnected", ACCOUNTING_CONNECTIONS],
  ],
  "guides/xero": [
    ["Connect Xero", ACCOUNTING_PANEL, "`Connect ${label}`"],
    ["An owner or admin connects Xero.", ACCOUNTING_PANEL, "An owner or admin connects {label}."],
    ["I agree", ACCOUNTING_CONSENT],
    [
      "The agent's model provider (DeepSeek, on the hosted service) sees each bill's facts to decide on it, under that provider's own API terms.",
      ACCOUNTING_CONSENT,
      "sees each bill's facts to decide on it, under that provider's own API terms.",
    ],
    ["Vestiarion never uses Xero data to train or improve any AI model", ACCOUNTING_CONSENT, "data to train or improve any AI model"],
    ["Continue to Xero", ACCOUNTING_CONNECT_PAGE, "Continue to {label}"],
    ["Pick the Xero organisation", ACCOUNTING_CONNECT_PAGE, "Pick the {label} {organisation}"],
    ["Connect this organisation", ACCOUNTING_CONNECT_PAGE, "Connect this {organisation}"],
    ["Xero is connected. Its open bills are coming in for review on Bills & receivables.", ACCOUNTING_PANEL, "is connected. Its open bills are coming in for review on Bills & receivables."],
    ["accounting_connected", ACCOUNTING_CONNECTIONS],
    ["Sync now", ACCOUNTING_PANEL],
    ["Closed in Xero after they were added", ACCOUNTING_REVIEW, "Closed in {label} after they were added"],
    ["accounting_bill_closed", "src/lib/connectors/sync-store.ts"],
    ["From Xero: 3 bills to add", ACCOUNTING_REVIEW, "`From ${label}: ${items.length} bills to add`"],
    ["Ready to add", ACCOUNTING_REVIEW],
    ["Already in Vestiarion: same counterparty, amount, due date and reference.", "src/lib/bill-import/rows.ts"],
    ["Same as bill PD-4471 from Xero.", "src/lib/connectors/review.ts", "`Same as bill ${earlier?.number"],
    [
      "Bills in USD are taken in shadow mode only. Turn it on for USD in Settings, or convert the amount to USDC.",
      "src/lib/bill-import/rows.ts",
      "are taken in shadow mode only. Turn it on for ${currency} in Settings, or convert the amount to USDC.",
    ],
    ["Add, goods received", ACCOUNTING_REVIEW],
    ["Add, not received yet", ACCOUNTING_REVIEW],
    ["Dismiss", ACCOUNTING_REVIEW],
    ["New counterparty", ACCOUNTING_REVIEW],
    ["Xero approving a bill does not approve its payment", ACCOUNTING_WORDS],
    ["A person added it, brought in from Xero.", "src/lib/decision-trail.ts", ", brought in from Xero"],
    ["accounting_bills_dismissed", "src/lib/commands/accounting.ts"],
    ["Where payments made on Arc will be booked", ACCOUNTING_PANEL],
    ["Choose the account", ACCOUNTING_PICKER],
    ["Show other accounts that take payments", ACCOUNTING_PICKER],
    ["These are not bank accounts", ACCOUNTING_PICKER],
    ["Use this account", ACCOUNTING_PICKER],
    ["The network fee is shown apart and not booked to this account.", "src/lib/connectors/booking.ts"],
    ["For example, a payment of 100.00 USDC for a bill", "src/lib/connectors/booking.ts"],
    ["accounting_payment_account_chosen", ACCOUNTING_CONNECTIONS],
    ["Not chosen yet. Nothing is booked to an account nobody chose.", ACCOUNTING_PANEL],
    ["The last sync with Xero failed", ACCOUNTING_STATUS, "`The last sync with ${label} failed`"],
    ["Xero asked Vestiarion to slow down. Syncing again at", ACCOUNTING_STATUS, "asked Vestiarion to slow down. Syncing again at"],
    ["Xero needs you to reconnect", ACCOUNTING_STATUS, "needs you to reconnect"],
    ["Reconnect Xero", ACCOUNTING_PANEL, "`Reconnect ${label}`"],
    ["Xero is not set up on this deployment yet.", ACCOUNTING_PANEL, "{label} is not set up on this deployment yet."],
    ["Disconnect Xero", ACCOUNTING_PANEL, "Disconnect {PROVIDER_LABELS[provider]}"],
    ["accounting_disconnected", ACCOUNTING_CONNECTIONS],
    // Booking payments made on Arc (accounting write-back W1, W6, W7, W8, W9).
    [
      "It writes to Xero only the payments an owner, admin or accountant approves: each payment made on Arc for a bill brought in from Xero, booked against that bill.",
      ACCOUNTING_CONSENT,
    ],
    ["Not booked: payments in shadow mode and on Arc testnet are never booked into your real books.", POSTING],
    ["Allow Vestiarion to book payments", ACCOUNTING_PANEL],
    ["Allow Vestiarion to book payments", BOOKINGS],
    ["To book in Xero: 1 payment", BOOKINGS, "`To book in ${label}: 1 payment`"],
    ["Awaiting payment", BOOKINGS],
    ["Approve and book", BOOKINGS],
    ["This booking changed since you saw it. Look at it again, then approve.", BOOKING_RUN],
    ["Already paid in Xero.", POSTING, "`Already paid in ${label}.`"],
    ["Booked in Xero", "src/lib/connectors/booked.ts", "`Booked in ${mark.label}`"],
    ["stated by Xero when Vestiarion read it back", "src/lib/connectors/booked.ts", "stated by ${mark.label} when Vestiarion read it back"],
    ["Xero did not answer, and no payment with this reference is there.", BOOKING_RUN, "${label} did not answer, and no payment with this reference is there."],
    ["Xero refused the payment", BOOKING_RUN, "${label} refused the payment"],
    ["accounting_payment_drafted", BOOKING_RUN],
    ["accounting_payment_approved", BOOKING_RUN],
    ["accounting_payment_sent", BOOKING_RUN],
    ["accounting_payment_confirmed", BOOKING_RUN],
    ["accounting_payment_failed", BOOKING_RUN],
    ["accounting_payment_refused", BOOKING_RUN],
  ],
  "guides/quickbooks": [
    ["Connect QuickBooks", ACCOUNTING_PANEL, "`Connect ${label}`"],
    ["An owner or admin connects QuickBooks.", ACCOUNTING_PANEL, "An owner or admin connects {label}."],
    ["Vestiarion reads the bills, vendors and bank accounts of the QuickBooks company you connect. It writes nothing to QuickBooks.", ACCOUNTING_CONSENT],
    ["I agree", ACCOUNTING_CONSENT],
    [
      "The agent's model provider (DeepSeek, on the hosted service) sees each bill's facts to decide on it, under that provider's own API terms.",
      ACCOUNTING_CONSENT,
      "sees each bill's facts to decide on it, under that provider's own API terms.",
    ],
    ["Vestiarion never uses QuickBooks data to train or improve any AI model", ACCOUNTING_CONSENT, "data to train or improve any AI model"],
    ["Continue to QuickBooks", ACCOUNTING_CONNECT_PAGE, "Continue to {label}"],
    ["QuickBooks asks you to sign in and pick the company to connect. A company connects to one Vestiarion workspace at a time.", ACCOUNTING_CONNECT_PAGE],
    ["QuickBooks is connected. Its open bills are coming in for review on Bills & receivables.", ACCOUNTING_PANEL, "is connected. Its open bills are coming in for review on Bills & receivables."],
    [
      "This QuickBooks company is connected to another Vestiarion workspace. Disconnect it there first, or connect another company.",
      ACCOUNTING_PANEL,
      "is connected to another Vestiarion workspace. Disconnect it there first, or connect another",
    ],
    ["accounting_connected", ACCOUNTING_CONNECTIONS],
    ["Sync now", ACCOUNTING_PANEL],
    ["Partly paid in QuickBooks", ACCOUNTING_REVIEW, "Partly paid in {label}"],
    ["Closed in QuickBooks after they were added", ACCOUNTING_REVIEW, "Closed in {label} after they were added"],
    ["Partly paid in QuickBooks after they were added", ACCOUNTING_REVIEW, "Partly paid in {label} after they were added"],
    ["accounting_bill_closed", "src/lib/connectors/sync-store.ts"],
    ["From QuickBooks: 3 bills to add", ACCOUNTING_REVIEW, "`From ${label}: ${items.length} bills to add`"],
    ["Ready to add", ACCOUNTING_REVIEW],
    ["Already in Vestiarion: same counterparty, amount, due date and reference.", "src/lib/bill-import/rows.ts"],
    ["Add, goods received", ACCOUNTING_REVIEW],
    ["Add, not received yet", ACCOUNTING_REVIEW],
    ["Dismiss", ACCOUNTING_REVIEW],
    ["New counterparty", ACCOUNTING_REVIEW],
    ["A bill being open in QuickBooks does not approve its payment: the agent decides it.", ACCOUNTING_WORDS],
    ["A person added it, brought in from QuickBooks.", "src/lib/decision-trail.ts", ", brought in from QuickBooks"],
    ["accounting_bills_dismissed", "src/lib/commands/accounting.ts"],
    ["Where payments made on Arc will be booked", ACCOUNTING_PANEL],
    ["Choose the account", ACCOUNTING_PICKER],
    ["Use this account", ACCOUNTING_PICKER],
    ["The network fee is shown apart and not booked to this account.", "src/lib/connectors/booking.ts"],
    ["For example, a payment of 100.00 USDC for a bill", "src/lib/connectors/booking.ts"],
    ["accounting_payment_account_chosen", ACCOUNTING_CONNECTIONS],
    ["Not chosen yet. Nothing is booked to an account nobody chose.", ACCOUNTING_PANEL],
    ["The last sync with QuickBooks failed", ACCOUNTING_STATUS, "`The last sync with ${label} failed`"],
    ["QuickBooks asked Vestiarion to slow down. Syncing again at", ACCOUNTING_STATUS, "asked Vestiarion to slow down. Syncing again at"],
    ["QuickBooks needs you to reconnect", ACCOUNTING_STATUS, "needs you to reconnect"],
    ["Reconnect QuickBooks", ACCOUNTING_PANEL, "`Reconnect ${label}`"],
    ["QuickBooks is not set up on this deployment yet.", ACCOUNTING_PANEL, "{label} is not set up on this deployment yet."],
    ["Disconnect QuickBooks", ACCOUNTING_PANEL, "Disconnect {PROVIDER_LABELS[provider]}"],
    ["accounting_disconnected", ACCOUNTING_CONNECTIONS],
    ["QuickBooks is disconnected", "src/app/integrations/quickbooks/disconnected/page.tsx"],
    ["QuickBooks is still connected", "src/app/integrations/quickbooks/disconnected/page.tsx"],
    ["QuickBooks says it was disconnected there", ACCOUNTING_CONNECTIONS, "says it was disconnected there"],
  ],
  // Zoho Books on the same card, connect page and review list, in its own words (Zoho Books connector Z1, Z5, Z7, Z11).
  "guides/zohobooks": [
    ["Connect Zoho Books", ACCOUNTING_PANEL, "`Connect ${label}`"],
    ["An owner or admin connects Zoho Books.", ACCOUNTING_PANEL, "An owner or admin connects {label}."],
    [
      "Vestiarion reads the bills and vendors of the Zoho Books organization you pick, and the names of the organizations you can reach. It writes nothing to Zoho Books.",
      ACCOUNTING_CONSENT,
    ],
    ["I agree", ACCOUNTING_CONSENT],
    [
      "The agent's model provider (DeepSeek, on the hosted service) sees each bill's facts to decide on it, under that provider's own API terms.",
      ACCOUNTING_CONSENT,
      "sees each bill's facts to decide on it, under that provider's own API terms.",
    ],
    ["Vestiarion never uses Zoho Books data to train or improve any AI model", ACCOUNTING_CONSENT, "data to train or improve any AI model"],
    ["Continue to Zoho Books", ACCOUNTING_CONNECT_PAGE, "Continue to {label}"],
    ["Zoho asks you to sign in in your own data center and allow Vestiarion to read. If you have several organizations, you pick one here next.", ACCOUNTING_CONNECT_PAGE],
    ["ZohoBooks.bills.READ", "src/lib/zohobooks/settings.ts"],
    ["ZohoBooks.contacts.READ", "src/lib/zohobooks/settings.ts"],
    ["ZohoBooks.settings.READ", "src/lib/zohobooks/settings.ts"],
    ["Pick the Zoho Books organization", ACCOUNTING_CONNECT_PAGE, "Pick the {label} {organisation}"],
    ["Connect this organization", ACCOUNTING_CONNECT_PAGE, "Connect this {organisation}"],
    ["Zoho Books is connected. Its open bills are coming in for review on Bills & receivables.", ACCOUNTING_PANEL, "is connected. Its open bills are coming in for review on Bills & receivables."],
    ["accounting_connected", ACCOUNTING_CONNECTIONS],
    ["Disconnect it first, then connect the one you want.", ACCOUNTING_PANEL],
    ["Sync now", ACCOUNTING_PANEL],
    ["Partly paid in Zoho Books", ACCOUNTING_REVIEW, "Partly paid in {label}"],
    ["Closed in Zoho Books after they were added", ACCOUNTING_REVIEW, "Closed in {label} after they were added"],
    ["Partly paid in Zoho Books after they were added", ACCOUNTING_REVIEW, "Partly paid in {label} after they were added"],
    ["accounting_bill_closed", "src/lib/connectors/sync-store.ts"],
    ["3 from Zoho Books", INVOICES_PAGE_SOURCE, "`${review.items.length} from ${label}`"],
    ["From Zoho Books: 3 bills to add", ACCOUNTING_REVIEW, "`From ${label}: ${items.length} bills to add`"],
    ["Ready to add", ACCOUNTING_REVIEW],
    ["Already in Vestiarion: same counterparty, amount, due date and reference.", "src/lib/bill-import/rows.ts"],
    ["Add, goods received", ACCOUNTING_REVIEW],
    ["Add, not received yet", ACCOUNTING_REVIEW],
    ["Dismiss", ACCOUNTING_REVIEW],
    ["New counterparty", ACCOUNTING_REVIEW],
    ["A bill being open in Zoho Books does not approve its payment: the agent decides it.", ACCOUNTING_WORDS],
    ["A person added it, brought in from Zoho Books.", "src/lib/decision-trail.ts", ", brought in from Zoho Books"],
    ["accounting_bills_dismissed", "src/lib/commands/accounting.ts"],
    ["The last sync with Zoho Books failed", ACCOUNTING_STATUS, "`The last sync with ${label} failed`"],
    ["Zoho Books asked Vestiarion to slow down. Syncing again at", ACCOUNTING_STATUS, "asked Vestiarion to slow down. Syncing again at"],
    ["Zoho Books needs you to reconnect", ACCOUNTING_STATUS, "needs you to reconnect"],
    ["Reconnect Zoho Books", ACCOUNTING_PANEL, "`Reconnect ${label}`"],
    ["Zoho Books did not finish connecting. Try again in a moment.", ACCOUNTING_PANEL, "did not finish connecting. Try again in a moment."],
    ["Zoho Books is not set up on this deployment yet.", ACCOUNTING_PANEL, "{label} is not set up on this deployment yet."],
    ["Disconnect Zoho Books", ACCOUNTING_PANEL, "Disconnect {PROVIDER_LABELS[provider]}"],
    ["accounting_disconnected", ACCOUNTING_CONNECTIONS],
  ],
  "guides/github": [
    ["Settings", APP_NAV],
    ["GitHub", GITHUB_PANEL],
    ["Connect GitHub", GITHUB_PANEL],
    ["Connect another account", GITHUB_PANEL],
    ["Disconnect", GITHUB_PANEL],
    ["GitHub is connected. A milestone paid for a pull request in its repositories now gets a comment on it.", GITHUB_PANEL],
    ["An owner or admin connects GitHub.", GITHUB_PANEL],
    ["github_connected", GITHUB_INSTALLS],
    ["github_disconnected", GITHUB_INSTALLS],
    ["Contractors", APP_NAV],
    ["verify_milestone_github", GITHUB_CHECK],
    ["Paid:", GITHUB_COMMENTS],
    ["on Arc testnet", GITHUB_COMMENTS],
    ["on Arc mainnet", GITHUB_COMMENTS, "on ${networkProfile(input.network).label}"],
    ["for this pull request, by", GITHUB_COMMENTS],
    ["pull_request_commented", GITHUB_COMMENTS],
  ],
  "guides/report": [
    ["Why it was paid", EVIDENCE_PATHS],
    ["Report", APP_NAV],
    ["Payments on Arc testnet, in test USDC.", REPORT, "`Payments on ${profile.label}, in ${report.realMoney ? \"real\" : \"test\"} USDC.`"],
    ["Mirror", REPORT],
    ["Sandbox: payments here are simulated.", REPORT],
    ["Paid (simulated)", REPORT],
    ["Simulated", REPORT],
    ["This workspace has no real bill yet, so the report counts its sample data.", REPORT],
    ["Bills handled", REPORT],
    ["Time to decide", REPORT],
    ["Paid on Arc", REPORT],
    ["Stopped before paying", REPORT],
    ["Needed a person", REPORT],
    ["Your verdicts", REPORT],
    ["Discounts captured", REPORT],
    ["What it stopped", REPORT],
    ["Paid since", REPORT],
    ["Being paid", REPORT],
    ["Rejected", REPORT],
    ["Still open", REPORT],
    ["Payments and their proof", REPORT],
    ["The agent", REPORT],
    ["A person", REPORT],
    ["Your verdict", REPORT],
    ["Every entry, signed: Audit log", REPORT],
    ["Before a live slice", REPORT],
    ["Give verdicts on at least", REPORT],
    ["Leave no decision waiting for your verdict", REPORT],
    ["Have each supplier's own Arc address", REPORT],
    ["Open a workspace on", REPORT],
    // How often you agreed, by decision and by vendor (autonomy ladder AL2, AL4, AL5, AL7).
    ["How often you agreed, by decision and by vendor", AGREEMENT_LADDER],
    ["By decision", AGREEMENT_LADDER],
    ["By vendor", AGREEMENT_LADDER],
    ["Most verdicts first", AGREEMENT_LADDER],
    ["Verdicts", AGREEMENT_LADDER],
    ["Agreed", AGREEMENT_LADDER],
    ["Too few to tell yet", AGREEMENT_LADDER],
    ["No verdict on a real bill yet.", AGREEMENT_LADDER],
    ["Agent vs what really happened", AGREEMENT_LADDER],
    ["Pay, Schedule, Hold, Flag for review and Ask for details", LADDER_LIBRARY, 'ap_flag_fraud: "Flag for review"'],
    ["Ask for details", LADDER_LIBRARY],
    // Each vendor's agreement in the live slice's list (autonomy ladder AL8).
    ["83% agreed, 5 of 6 verdicts", LIVE_SLICE_START, "% agreed, ${row.agreed} of ${row.given} verdicts"],
    ["2 verdicts: too few to tell yet", LIVE_SLICE_START, ": too few to tell yet"],
    ["No verdicts yet", LIVE_SLICE_START],
    ["Beside each vendor: how often you agreed with the agent's decisions on its bills, from your verdicts in shadow mode.", LIVE_SLICE_START],
    // Earned vendors on the report and in the picker (earned vendors AL18, AL19).
    ["No rule is set. An owner sets one in Settings, under Earned vendors.", EARNED_REPORT],
    ["Earned: 8 agreed in a row, Oct 20, 2026 to Oct 28, 2026", EARNED_RULES, "Earned: ${status.agreed} agreed in a row, "],
    ["The verdicts behind it", EARNED_REPORT],
    ["Earned under your rule. It is recorded at your next verdict, or when the agent next decides a bill.", EARNED_RULES],
    ["3 of 8 agreed in a row", EARNED_RULES, "${status.agreed} of ${status.needed} agreed in a row"],
    ["since you disagreed on", EARNED_RULES],
    ["since a bill was flagged for review on", EARNED_RULES],
    ["since a check in code stopped a bill on", EARNED_RULES],
    ["Cannot earn it: no payment limit. Set one on Counterparties.", EARNED_RULES],
    ["Cannot earn it: only a vendor can.", EARNED_RULES],
    ["Cannot earn it: screened high risk.", EARNED_RULES],
    ["Each change is signed in the ledger as vendor_earned or vendor_earned_lost.", EARNED_REPORT],
    ["Earned under your rule", LIVE_SLICE_START],
    ["Earned under your rule marks a vendor that met the rule an owner set in Settings.", LIVE_SLICE_START],
    // What earning changes, on the report, and the ladder's pointer to it once a rule is set (earned vendors AL26, AL28).
    ["It only measures. What earning changes is under Earned vendors.", AGREEMENT_LADDER],
    ["Earning changes nothing the agent may do unless an owner lets it pay earned vendors on its own, in Settings.", EARNED_RULES],
    ["The agent pays an earned vendor on its own, and you give your verdict after.", EARNED_RULES],
    ["1 of its payments made on its own waits for your verdict.", EARNED_RULES],
    ["so its next waits for you", EARNED_RULES],
    ["Pay earned vendors on their own", EARNED_PANEL],
    // Start the live slice (live slice L1, L3, L5).
    ["Go live with", REPORT, "Go live with ${slice.name}"],
    ["Start the live slice", "src/components/vx/LiveSliceStart.tsx"],
    ["Open the live slice on Arc mainnet", "src/components/vx/LiveSliceStart.tsx"],
    ["Its own address, confirmed again there", "src/components/vx/LiveSliceStart.tsx"],
    ["Mirror address: it adds its own there", "src/components/vx/LiveSliceStart.tsx"],
    ["No address yet: it adds its own there", "src/components/vx/LiveSliceStart.tsx"],
    ["Paid on another chain: it adds its Arc address there", "src/components/vx/LiveSliceStart.tsx"],
    ["Address not confirmed here: it adds its own there", "src/components/vx/LiveSliceStart.tsx"],
    ["Opened", "src/components/vx/LiveSliceStart.tsx"],
    ["Stayed here", "src/components/vx/LiveSliceStart.tsx"],
    ["Open its Settings to go live", "src/components/vx/LiveSliceStart.tsx"],
    ["An owner can start the live slice.", "src/components/vx/LiveSliceStart.tsx"],
    ["Pay in USDC only where that is lawful", "src/components/vx/LiveSliceStart.tsx"],
    ["live_slice_started", "src/lib/live-slice.ts"],
    // Your accountant comes along (accountant client links AC4).
    ["Your accountant", "src/components/vx/LiveSliceStart.tsx"],
    ["Bring your accountant", "src/components/vx/LiveSliceStart.tsx"],
    ['via: "live_slice"', "src/lib/live-slice.ts"],
    ["No real bills yet", REPORT],
    // Agent vs what really happened (actual payments A5-A8).
    ["Agent vs what really happened", ACTUALS],
    ["Decided to pay it on", ACTUALS],
    ["Scheduled it for", ACTUALS],
    ["Held it on", ACTUALS],
    ["Your verdict:", ACTUALS],
    ["Your business", ACTUALS],
    ["Recorded by", ACTUALS],
    ["Not recorded", ACTUALS],
    ["Held by the agent, paid by your business", ACTUALS],
    ["Paid on Arc, not paid by your business", ACTUALS],
    ["The agent would pay it, your business did not", ACTUALS],
    ["Amount differs", ACTUALS],
    ["Bills compared", ACTUALS],
    ["Agent and business agreed", ACTUALS],
    ["Days apart", ACTUALS],
    ["Worth a look", ACTUALS],
    ["Paid by your business", ACTUALS],
    ["Discounts taken", ACTUALS],
    ["Import what your business paid from a CSV", ACTUALS],
    ["Download the bills not recorded yet", ACTUALS],
    ["Recording what your business paid is not set up on this deployment yet.", ACTUALS],
    ["Record what you paid", ACTUAL_CONTROL],
    ["Outcome", ACTUAL_CONTROL],
    ["Not paid", ACTUAL_CONTROL],
    ["Day paid", ACTUAL_CONTROL],
    ["Amount paid", ACTUAL_CONTROL],
    ["How it was paid", ACTUAL_CONTROL],
    ["Reference", ACTUAL_CONTROL],
    ["Why was it not paid?", ACTUAL_CONTROL],
    ["Note", ACTUAL_CONTROL],
    ["Correct", ACTUAL_CONTROL],
    ["Save the correction", ACTUAL_CONTROL],
    ["Bank transfer", ACTUAL_FIELDS],
    ["Card", ACTUAL_FIELDS],
    ["Cash", ACTUAL_FIELDS],
    ["Other", ACTUAL_FIELDS],
    ["New", ACTUALS_CSV],
    ["Corrects the record", ACTUALS_CSV],
    ["Same as recorded", ACTUALS_CSV],
    ["Not matched", ACTUALS_CSV],
    ["Not read", ACTUALS_CSV],
    ["Save N payments", ACTUALS_CSV, "Save ${toSave} ${toSave === 1 ? \"payment\" : \"payments\"}"],
    ["Recording what your business paid is not set up on this deployment yet.", ACTUALS_LIBRARY],
    ["What your business did about this bill is recorded already. Correct it instead.", ACTUALS_LIBRARY],
    ["That record was corrected since. Reload the page and correct the newest one.", ACTUALS_LIBRARY],
    ["Someone recorded this bill a moment before. Reload the page to see it.", ACTUALS_LIBRARY],
    ["Choose the day it was paid, on or before tomorrow.", ACTUALS_LIBRARY],
    ["Type the amount as it was paid, above zero, such as 1,250.00.", ACTUALS_LIBRARY],
    ["Type the currency as a three-letter code, such as EUR, or USDC or EURC.", ACTUALS_LIBRARY],
    ["Say why it was not paid, in a few words.", ACTUALS_LIBRARY],
    ["actual_payment_recorded", ACTUALS_LIBRARY],
    ["actual_payment_corrected", ACTUALS_LIBRARY],
    // Value, and the answer it estimates from (shared report S8, S9).
    ["Three kinds of figures, never added together", REPORT_VALUE],
    ["Measured", REPORT_VALUE],
    ["Time to a first decision", REPORT_VALUE],
    ["Paid on or before the due day", REPORT_VALUE],
    ["From your answer", REPORT_VALUE],
    ["Time saved, estimated", REPORT_VALUE],
    ["Time it would have saved, estimated", REPORT_VALUE],
    ["A person's verdict still takes time, and it is not taken off.", REPORT_VALUE, "A person&apos;s verdict still takes time, and it is not taken off."],
    ["People who touched a bill before", REPORT_VALUE],
    ["Not counted", REPORT_VALUE],
    ["Bills not paid yet", REPORT_VALUE],
    ["Flagged, or refused as a repeat", REPORT_VALUE],
    ["Discounts on offer, not taken", REPORT_VALUE],
    ["Discounts still on offer", REPORT_VALUE],
    ["No answer given yet, so nothing is estimated.", REPORT_VALUE],
    ["From the business's answer", REPORT_VALUE],
    ["Your answer is not set up on this deployment yet.", REPORT_VALUE],
    ["Your answer is not set up on this deployment yet.", BASELINE_LIBRARY],
    ["Answer the question", BASELINE_CONTROL],
    ["Change your answer", BASELINE_CONTROL],
    ["Before Vestiarion, how many minutes did one bill take you?", BASELINE_CONTROL],
    ["How many people touched it?", BASELINE_CONTROL],
    ["Save your answer", BASELINE_CONTROL],
    ["Type the minutes one bill took, a whole number from 1 to 6,000.", BASELINE_LIBRARY],
    ["report_baseline_answered", BASELINE_LIBRARY],
    // Sharing the report (shared report S2-S6, S10, S14).
    ["Share this report", SHARE_CONTROL],
    ["Supplier names", SHARE_CONTROL],
    ["Labels: Supplier A, Supplier B", SHARE_CONTROL],
    ["Their names", SHARE_CONTROL],
    ["Show amounts", SHARE_CONTROL],
    ["Hide every amount", SHARE_CONTROL],
    ["This workspace's name", SHARE_CONTROL],
    ["A business on Vestiarion", SHARE_CONTROL],
    ["Make the link", SHARE_CONTROL],
    ["with any email, 0x address or id, and any purchase order reference or memo it quotes, hidden", SHARE_CONTROL],
    ["with any email, 0x address or id, and any purchase order reference or memo it quotes, hidden", SHARED_VIEW],
    ["Shared links", SHARE_CONTROL],
    ["Stop sharing", SHARE_CONTROL],
    ["Report shared. Copy the link now: it is shown only once.", REPORT_COMMANDS],
    ["Live: recomputed each time this page opens.", SHARED_VIEW],
    ["Totals only", SHARED_VIEW],
    ["Simulated", SHARED_VIEW],
    ["Transaction not linked", SHARED_VIEW],
    ["Not linked", SHARED_VIEW],
    ["Transactions are not linked while amounts are hidden: the public explorer shows what each one carried.", SHARED_VIEW],
    ["Check its signature", SIGNATURE_CHECK],
    ["This report is no longer shared.", SHARED_PAGE],
    ["This report could not load. Try again in a moment.", SHARED_PAGE],
    ["Sharing the report is not set up on this deployment yet.", SHARES_LIBRARY],
    ["Sharing the report is not set up on this deployment yet.", SHARE_CONTROL],
    [
      "This workspace has 10 live links to its report. Stop sharing one before you make another.",
      SHARES_LIBRARY,
      "`This workspace has ${REPORT_SHARE_LIMIT} live links to its report. Stop sharing one before you make another.`",
    ],
    ["The link could not be recorded in the ledger, so it was stopped at once. Try again in a moment.", SHARES_LIBRARY],
    ["That link was stopped already.", SHARES_LIBRARY],
    ["report_shared", SHARES_LIBRARY],
    ["report_unshared", SHARES_LIBRARY],
    // From a bank statement (bank statement design B1-B12).
    ["Import a bank statement", ACTUALS],
    ["from a bank statement", ACTUALS],
    ["Account", STATEMENT],
    ["Named before:", STATEMENT],
    ["Choose a statement CSV, or drop one here", STATEMENT],
    ["Or paste the cells from a spreadsheet", STATEMENT],
    ["Read the pasted cells", STATEMENT],
    ["This file is not saved as UTF-8", STATEMENT],
    ["How statement-october.csv is read", STATEMENT, "How ${name} is read"],
    ["How the pasted cells are read", STATEMENT],
    ["Separator", STATEMENT],
    ["Header row", STATEMENT],
    ["No header row", STATEMENT],
    ["Booking date", STATEMENT_COLUMNS],
    ["Value date", STATEMENT_COLUMNS],
    ["Description", STATEMENT_COLUMNS],
    ["Payee", STATEMENT_COLUMNS],
    ["Amount", STATEMENT_COLUMNS],
    ["Money out", STATEMENT_COLUMNS],
    ["Money in", STATEMENT_COLUMNS],
    ["Reference", STATEMENT_COLUMNS],
    ["Currency", STATEMENT_COLUMNS],
    ["Balance", STATEMENT_COLUMNS],
    ["Not in this statement", STATEMENT],
    ["In the amount column, money out is written", STATEMENT],
    ["As a negative amount, such as -120.00", STATEMENT],
    ["As a positive amount, such as 120.00", STATEMENT],
    ["Currency of the account", STATEMENT],
    ["How are the dates written?", STATEMENT],
    ["Before the lines can be read", STATEMENT],
    ["The statement's balance adds up", STATEMENT],
    ["does not add up", STATEMENT],
    ["A statement cut from a longer one can start mid-day", STATEMENT],
    ["the agent never counts or spends this money", STATEMENT],
    ["Find the bills", STATEMENT],
    ["Same amount", STATEMENT_MATCH],
    ["the bill was added", STATEMENT_MATCH],
    ["Amount differs", STATEMENT],
    ["Choose the bill", STATEMENT],
    ["Already used", STATEMENT],
    ["Already recorded", STATEMENT],
    ["No bill matches", STATEMENT],
    ["receivables are not part of this import", STATEMENT],
    ["Looks the same as another line", STATEMENT],
    ["Save N payments", STATEMENT, "Save ${toSave} ${toSave === 1 ? \"payment\" : \"payments\"}"],
    ["Importing a bank statement is not set up on this deployment yet.", STATEMENT_LINES],
    ["Name the account the statement is from, in at most 80 characters.", STATEMENT_LIBRARY],
    ["Choose a statement smaller than 2 MB.", STATEMENT_LINES],
    ["The statement has more than 2,000 lines. Import a shorter period.", STATEMENT_LINES, "lines. Import a shorter period."],
    ["Choose the column with the booking date.", STATEMENT_LINES],
    ["is not a date in the order the other dates are written.", STATEMENT_LINES],
    ["are written with different decimal marks.", STATEMENT_LINES],
    ["That bill is not one this line could have paid. Read the statement again.", STATEMENT_COMMAND],
    ["This line recorded a payment already, for", STATEMENT_COMMAND],
    ['via: "statement"', ACTUALS_LIBRARY],
    ["statementLine", ACTUALS_LIBRARY],
  ],
  // Cash scenarios (cash scenarios design C1-C10).
  "guides/cash-scenarios": [
    ["Treasury", APP_NAV],
    ["Next 30 days", OUTLOOK],
    ["Safe to spend today", OUTLOOK],
    ["What if clients pay late?", SCENARIOS],
    ["Nothing here is paid; a scenario is kept only when you save it.", SCENARIOS],
    ["Exchange rates", "src/components/vx/ScenarioRates.tsx"],
    ["Use the latest rate", "src/components/vx/ScenarioRates.tsx"],
    ["Saved scenarios", "src/components/vx/ScenarioVersions.tsx"],
    ["Save as a version", "src/components/vx/ScenarioVersions.tsx"],
    ["No bank balance is counted.", SCENARIOS],
    ["Deals not invoiced yet are not counted.", SCENARIOS],
    ["recurring, not billed yet", "src/lib/cash-scenario-basis.ts"],
    ["Look ahead", SCENARIOS],
    ["Clients pay late by (days)", SCENARIOS],
    ["Change in bill costs (%)", SCENARIOS],
    ["10 is 10% more, -10 is 10% less.", SCENARIOS],
    ["The change applies to", SCENARIOS],
    ["Every bill", SCENARIOS],
    ["Bills written in another currency", SCENARIOS],
    ["Receivables due in the next 60 days", SCENARIOS, "Receivables due in the next {horizon} days"],
    ["On time", SCENARIOS],
    ["Never arrives", SCENARIOS],
    ["If clients pay on time", SCENARIOS],
    ["Each receivable on its due day, an overdue one today. Next 30 days counts none.", SCENARIOS],
    ["In this scenario", SCENARIOS],
    ["Runs short on", SCENARIOS],
    ["Never short in the next 60 days", SCENARIOS, "Never short in the next ${horizon} days"],
    ["Below the cushion from", SCENARIOS],
    ["Day by day", SCENARIOS],
    ["Due while the balance is short", SCENARIOS],
    ["What could help", SCENARIOS],
    ["advice only: nothing here changes a payment", SCENARIOS],
    ["What moves it most", SCENARIOS],
    ["What this is built from", SCENARIOS],
    ["Bills on record in 5 of 9 weeks", SCENARIOS, "Bills on record in ${withBills} of ${total} weeks"],
    ["Any early-payment discount it was scheduled for is lost.", SCENARIOS],
    ["Recurring payments could not be read, so none is counted.", SCENARIOS],
    ["Client records are counts, not a prediction.", SCENARIOS],
    ["A what-if from the bills and receivables on record, not a forecast.", SCENARIOS],
  ],
  // Currency provenance (docs/superpowers/specs/2026-10-13-currency-provenance-design.md M1-M9).
  "guides/currencies": [
    ["reporting currency", "src/components/ReportingCurrencyPanel.tsx"],
    ["converted at", "src/components/vx/map.ts"],
    ["the reference rate ExchangeRate-API published Oct 9, 2026", "src/components/vx/map.ts", "the reference rate ${source} published ${utcDay(at)}"],
    ["at 1 USD = 1 USDC, USDC's 1:1 redemption peg, not a market rate", "src/components/vx/map.ts"],
    ["reference rate", "src/lib/money/rate.ts"],
    ["provider's quote", "src/lib/money/rate.ts"],
    ["accounting rate", "src/lib/money/rate.ts"],
    ["redemption peg", "src/lib/money/rate.ts"],
    ["USDC counted at its 1:1 redemption peg", "src/components/vx/CurrencyReport.tsx", "counted at ${tokens.length === 1 ? \"its\" : \"their\"} 1:1 redemption peg"],
    ["typed by a person", "src/lib/money/rate.ts"],
    ["USDC value", MAP],
    ["Reporting currency", "src/components/ReportingCurrencyPanel.tsx"],
    ["Report in", "src/components/ReportingCurrencyPanel.tsx"],
    ["Save reporting currency", "src/components/ReportingCurrencyPanel.tsx"],
    ["Not set: each amount stays in its own currency, and nothing is added across currencies.", "src/components/ReportingCurrencyPanel.tsx"],
    ["An owner or admin of this workspace can set it.", "src/components/ReportingCurrencyPanel.tsx"],
    ["reporting_currency_changed", "src/lib/reporting-currency.ts"],
    ["Currencies and rates", "src/components/vx/CurrencyReport.tsx"],
    ["Bills, as written", "src/components/vx/CurrencyReport.tsx"],
    ["Paid on Arc", "src/components/vx/CurrencyReport.tsx"],
    ["Paid by the business", "src/components/vx/CurrencyReport.tsx"],
    ["Rates used", "src/components/vx/CurrencyReport.tsx"],
    ["Amounts with full provenance", "src/components/vx/CurrencyReport.tsx"],
    ["Manual FX adjustments", "src/components/vx/CurrencyReport.tsx"],
    ["FX variance on paid bills", "src/components/vx/CurrencyReport.tsx"],
    ["FX variance unknown", "src/components/vx/CurrencyReport.tsx"],
    ["FX variance", "src/components/vx/map.ts"],
    ["Exchange rates", "src/components/vx/ScenarioRates.tsx"],
    ["per US dollar", "src/components/vx/ScenarioRates.tsx"],
    ["Use the latest rate", "src/components/vx/ScenarioRates.tsx"],
    ["What if clients pay late?", SCENARIOS],
    ["In this scenario", SCENARIOS],
    ["Saved scenarios", "src/components/vx/ScenarioVersions.tsx"],
    ["Scenario name", "src/components/vx/ScenarioVersions.tsx"],
    ["Save as a version", "src/components/vx/ScenarioVersions.tsx"],
    ["Open", "src/components/vx/ScenarioVersions.tsx"],
    ["cash_scenario_saved", "src/lib/scenario-versions.ts"],
  ],
  "guides/shadow-mode": [
    ["Set or confirm the limits", GETTING_STARTED],
    ["Run alongside how you pay today (shadow mode)", CREATE_FORM],
    ["Try it on your bills", "src/components/landing/cta.ts"],
    ["Your workspace is ready, but shadow mode did not turn on.", "src/app/o/[slug]/console/page.tsx"],
    ["To pay on Arc", GETTING_STARTED],
    ["Does this supplier send you purchase orders?", COUNTERPARTY_FORM],
    ["You agree with the agent, and it is paid now, simulated: nothing is sent on chain", CAPABILITY],
    ["Shadow mode: it waits for a person to agree.", "src/components/vx/decision-signals.ts"],
    ["Paid later by a person", "src/lib/traction-digest.ts"],
    ["Shadow mode runs on Arc testnet. On Arc mainnet the agent pays your real bills.", SHADOW_LIBRARY],
    ["Settings", APP_NAV],
    ["Workspace", "src/app/o/[slug]/settings/page.tsx"],
    ["Shadow mode", SHADOW_PANEL],
    ["Your currency", SHADOW_PANEL],
    ["Turn on shadow mode", SHADOW_PANEL],
    ["Bills & receivables", APP_NAV],
    ["Approvals", APP_NAV],
    ["Do you agree with the agent?", VERDICT],
    ["Agree and pay", VERDICT],
    ["Agree records your verdict; it can be paid in Approvals later.", VERDICT],
    ["Approve and pay", APPROVAL_CARD],
    ["Disagree", VERDICT],
    ["Why do you disagree?", VERDICT],
    ["Decide it again later", VERDICT],
    ["Do not pay it", VERDICT],
    ["Agree", VERDICT],
    ["Waiting for your verdict", "src/components/vx/map.ts"],
    ["See them in Bills & receivables", SHADOW_SUMMARY],
    ["Agreement", SHADOW_SUMMARY],
    ["Verdicts given", SHADOW_SUMMARY],
    ["Waiting for you", SHADOW_SUMMARY],
    // Test USDC from Vestiarion's float, in the console's shadow mode section (test USDC T8).
    ["Safe to spend today", "src/components/vx/CashOutlook.tsx"],
    ["Your open bills need N USDC more than the operating wallet holds.", SHADOW_SUMMARY, "Your open bills need ${usdc(testUsdc.view.need)} USDC more than the operating wallet holds."],
    ["Add N test USDC", TEST_USDC_CONTROL, "Add ${usdc(amount)} test USDC"],
    ["From Vestiarion's test USDC float, on Arc testnet.", TEST_USDC_CONTROL, "From Vestiarion&apos;s test USDC float, on Arc testnet."],
    ["Added N test USDC to the operating wallet.", TEST_USDC_ACTION, "Added ${usdc(added.amount)} test USDC to the operating wallet."],
    ["Arc testnet is still confirming it.", TEST_USDC_ACTION],
    ["Last added: N test USDC on", SHADOW_SUMMARY, "Last added: ${usdc(testUsdc.latest.amount)} test USDC on"],
    ["https://testmint.myproceeds.xyz", SHADOW_SUMMARY],
    ["test_usdc_added", TEST_USDC_LIBRARY],
    ["Test USDC is for shadow mode. An owner turns it on in Settings.", TEST_USDC_LIBRARY],
    ["Go live on Arc testnet first: test USDC goes to the operating wallet.", TEST_USDC_LIBRARY],
    // How often you agreed, by decision and by vendor, on the report (autonomy ladder AL4, AL7).
    ["How often you agreed, by decision and by vendor", AGREEMENT_LADDER],
    ["By decision", AGREEMENT_LADDER],
    ["By vendor", AGREEMENT_LADDER],
    ["Too few to tell yet", AGREEMENT_LADDER],
    ["Flag for review", LADDER_LIBRARY],
    // Earned vendors: the rule in Settings, what the report and the picker show, and what is signed (earned vendors AL11-AL19).
    ["Earned vendors", EARNED_PANEL],
    ["Agreed verdicts in a row", EARNED_PANEL],
    ["Turn off", EARNED_PANEL],
    ["Off: no vendor is counted as earned.", EARNED_RULES],
    ["An owner of this workspace can change it.", EARNED_PANEL],
    ["Earning changes nothing the agent may do", EARNED_PANEL],
    // Paying earned vendors on their own (earned vendors AL21, AL22, AL26-AL28).
    ["except vendors that earned it under your rule, which it pays on its own and you review after", EARNED_RULES],
    ["Pay earned vendors on their own", EARNED_PANEL],
    ["Earned vendors' payments wait for your verdict, as every payment in shadow mode does.", EARNED_RULES],
    ["Let the agent pay earned vendors", EARNED_PANEL],
    ["Turn on", EARNED_PANEL],
    ["The agent pays earned vendors on its own, within every limit and check, and you give your verdict after.", EARNED_RULES],
    ["Make them wait for my verdict", EARNED_PANEL],
    ["Set a rule first: how many agreed verdicts in a row a vendor needs.", EARNED_STORE],
    ["Set the agent's spending limit first, in Settings: the agent's own payments always count against it.", EARNED_STORE],
    ["An earned vendor: paid without waiting for your verdict.", "src/components/vx/decision-signals.ts"],
    ["Give your verdict", "src/components/vx/bill-next-step.ts"],
    ["earned_vendor_payments_changed", EARNED_STORE],
    ["The verdicts behind it", EARNED_REPORT],
    ["since you disagreed on", EARNED_RULES],
    ["Cannot earn it: no payment limit. Set one on Counterparties.", EARNED_RULES],
    ["Earned under your rule", LIVE_SLICE_START],
    ["Not available in this workspace yet.", EARNED_PANEL],
    ["earned_vendor_rule_changed", EARNED_STORE],
    ["vendor_earned", EARNED_RULES],
    ["vendor_earned_lost", EARNED_RULES],
    ["rule_off", EARNED_RULES],
    ["no_payment_limit", EARNED_RULES],
    ["high_risk", EARNED_RULES],
    ["Choose a number from 5 to 50.", EARNED_STORE],
    ["It is set to that already.", EARNED_STORE],
    ["Earned vendors are counted from your verdicts in shadow mode, which runs on Arc testnet.", EARNED_STORE],
    ["The change could not be signed in the ledger, so nothing changed. Try again in a moment.", EARNED_STORE],
    // Start the live slice, from the report (live slice L1, L4, L6).
    ["Start the live slice", "src/components/vx/LiveSliceStart.tsx"],
    ["live_slice_started", "src/lib/live-slice.ts"],
    ["live_slice", "src/lib/counterparties/create.ts"],
    ["A live slice starts from a workspace in shadow mode.", "src/lib/live-slice.ts"],
    ["Choose at least one vendor with a payment limit to pay for real.", "src/lib/live-slice.ts"],
    ["Choose at most 25 vendors for a first slice.", "src/lib/live-slice.ts", "vendors for a first slice."],
    ["A live slice was opened from this workspace already. Open it from the report.", "src/lib/live-slice.ts"],
    ["You already have 3 workspaces on Arc mainnet, the most one person can create there.", "src/lib/live-slice.ts"],
    ["Arc mainnet is not open to this account yet.", "src/lib/mainnet.ts"],
    ["The workspace on Arc mainnet was opened, but this workspace could not record it. Open it from your workspaces rather than starting another.", "src/lib/live-slice.ts"],
    ["Vestiarion's test USDC float is not set up on this deployment.", TEST_USDC_LIBRARY],
    ["Nothing to add: the operating wallet covers your open bills.", TEST_USDC_LIBRARY],
    ["This workspace took its 5,000 test USDC for this week.", TEST_USDC_LIBRARY, "This workspace took its ${usdc(weeklyLimit)} test USDC for this week."],
    ["Vestiarion's test USDC float is empty just now.", TEST_USDC_LIBRARY],
    ["Use Circle's faucet, or buy testnet USDC from TestMint and send it to the operating wallet.", TEST_USDC_ACTION],
    ["Arc testnet is still confirming the last test USDC. Try again in a minute.", TEST_USDC_LIBRARY],
    ["Circle could not send the test USDC. Try again in a moment.", TEST_USDC_ACTION],
    ["recovered: true", TEST_USDC_LIBRARY, "recovered: true"],
    ["Counterparties", APP_NAV],
    ["Give it a mirror address", "src/components/MirrorAddressControl.tsx"],
    ["Mirror address: a wallet Vestiarion made for this payee on Arc testnet, in shadow mode.", COUNTERPARTY_DETAILS],
    ["This payee has an address already. A mirror address is for a payee with none.", "src/lib/mirror-address.ts"],
    ["Go live on Arc testnet first: a mirror address is a wallet in this workspace's Circle wallets.", "src/lib/mirror-address.ts"],
    ["A mirror address is for shadow mode. An owner turns it on in Settings.", "src/lib/mirror-address.ts"],
    ["This workspace's Circle credentials are stored but could not be read.", "src/lib/mirror-address.ts"],
    ["Give your verdict", "src/lib/agent-activity.ts"],
    ["Unfinished decision", "src/components/ApprovalCard.tsx"],
    ["Get started in shadow mode", "src/lib/getting-started.ts"],
    ["View transaction", "src/components/payment-toast.tsx"],
    ["Payment approved", "src/components/payment-toast.tsx"],
    ["Payment confirmed", "src/components/payment-toast.tsx"],
    ["Payment processing", "src/components/payment-toast.tsx"],
    ["This decision waits for a verdict in shadow mode. Agree or disagree with it in Approvals first.", "src/lib/agent/approvals.ts"],
    ["Someone disagreed with this decision in shadow mode, so it is not paid. Return it to the agent or reject it.", "src/lib/agent/approvals.ts"],
    ["Currency", "src/components/intake/InvoiceIntake.tsx"],
    ["Amount", "src/components/intake/InvoiceIntake.tsx"],
    ["Rates By Exchange Rate API", "src/components/intake/InvoiceIntake.tsx"],
    ["Turn off shadow mode", SHADOW_PANEL],
    ["A payment waiting for a person to agree stays held until a person decides it.", SHADOW_PANEL],
    ["Choose USDC, or the currency your bills are written in as a three-letter code, such as EUR.", SHADOW_LIBRARY],
    ["Shadow mode is already on.", SHADOW_LIBRARY],
    ["Shadow mode is already off.", SHADOW_LIBRARY],
    ["A cycle is running. Try again in a minute, once it has finished.", SHADOW_LIBRARY],
    ["Verdicts are given in shadow mode. An owner turns it on in Settings.", VERDICTS],
    ["That decision came before shadow mode started.", VERDICTS],
    ["Keep the reason to 280 characters.", VERDICTS],
    ["It no longer waits for your verdict, so nothing was paid.", VERDICTS],
    ["A verdict was given on this decision already", "src/app/actions/verdicts.ts"],
    ["Agent vs what really happened", ACTUALS],
    ["Record what you paid", ACTUAL_CONTROL],
    ["Download the bills not recorded yet", ACTUALS],
    ["Import a bank statement", ACTUALS],
    ["actual_payment_recorded", ACTUALS_LIBRARY],
    ["actual_payment_corrected", ACTUALS_LIBRARY],
    ['via: "statement"', ACTUALS_LIBRARY],
  ],
  "guides/audit-export": [
    ["Audit log", APP_NAV],
    ["Download", EXPORT_MENU],
    ["Signed JSON", EXPORT_MENU],
    ["CSV", EXPORT_MENU],
    ["Compare this key id and the head hash with the ones a verified export prints.", AUDIT_PAGE],
    ["VALID", VERIFIER],
    ["BROKEN", VERIFIER],
    ["NOT CHECKED", VERIFIER],
    ["vestiarion-ledger-export/1", VERIFIER],
    ["Settings", APP_NAV],
    ["Ledger signing key", LEDGER_KEY_PANEL],
    ["Rotate signing key", LEDGER_KEY_PANEL],
    ["Retired keys", LEDGER_KEY_PANEL],
    ["An owner of this workspace can rotate the key.", LEDGER_KEY_PANEL],
  ],
  "guides/evidence": [
    ["Bills & receivables", APP_NAV],
    ["Vestiarion checks links on GitHub, Asana, Linear, the connected Jira site and its own file storage only", "src/lib/evidence-links/allow-list.ts"],
    ["Contractors", APP_NAV],
    ["Treasury", APP_NAV],
    ["Audit log", APP_NAV],
    ["Why it was paid", EVIDENCE_PATHS],
    ["Evidence so far", EVIDENCE_PATHS],
    ["The whole chain, from purchase order to receipt", EVIDENCE_PATHS],
    ["How the agent decided", "src/components/vx/DecisionTrail.tsx"],
    ["Not paid yet. This is the chain so far, read-only: nothing on this page pays, approves or changes anything.", EVIDENCE_PAGE],
    ["Not paid: a person rejected this bill.", EVIDENCE_PAGE],
    ["Download evidence", EVIDENCE_PAGE],
    // The payee's name opens their page (counterparty page CL15).
    ["Payee", EVIDENCE_VIEW, '<dt className="text-ink-3">Payee</dt>'],
    ["How each fact is known", EVIDENCE_VIEW],
    ["Each link reads as its weakest fact, so it is never labelled above what its least-supported fact is.", EVIDENCE_VIEW],
    ["Verified outside", EVIDENCE_CHAIN],
    ["Checked by code", EVIDENCE_CHAIN],
    ["Stated by a person", EVIDENCE_CHAIN],
    ["Inferred", EVIDENCE_CHAIN],
    ["Missing", EVIDENCE_CHAIN],
    ["Could not open", EVIDENCE_CHAIN],
    ["Does not match", EVIDENCE_CHAIN],
    ["Someone outside Vestiarion answered: the chain's record of the transaction, GitHub, the screening service.", EVIDENCE_CHAIN],
    ["A rule Vestiarion runs computed it: the three-way match, the guardrails, a signature, the written policy.", EVIDENCE_CHAIN],
    ["A member or the payee entered it. The page names who, and when.", EVIDENCE_CHAIN],
    ["Read, not recorded: the model's judgement, sample data, or a setting as it is today.", EVIDENCE_CHAIN],
    ["Nothing records it. Where it can still be added, the page says how.", EVIDENCE_CHAIN],
    ["A check got no answer, or a link can't be opened (deleted, private, refused or expired): it never counts as verified.", EVIDENCE_CHAIN],
    ["A check answered, and its answer contradicts the record.", EVIDENCE_CHAIN],
    ["What was agreed", EVIDENCE_CHAIN],
    ["What was delivered", EVIDENCE_CHAIN],
    ["The bill", EVIDENCE_CHAIN],
    ["The payee", EVIDENCE_CHAIN],
    ["The decision", EVIDENCE_CHAIN],
    ["People", EVIDENCE_CHAIN],
    ["The payment", EVIDENCE_CHAIN],
    ["The receipt", EVIDENCE_CHAIN],
    ["Signatures", EVIDENCE_CHAIN],
    ["No person approved it: code let the agent pay it within the workspace's rules.", EVIDENCE_CHAIN],
    ["a former member", EVIDENCE_CHAIN],
    ["the payee", EVIDENCE_CHAIN],
    ["How the agent decided, step by step", EVIDENCE_VIEW],
    ["Not checked by Vestiarion", EVIDENCE_VIEW],
    ["Checked by Vestiarion", EVIDENCE_VIEW],
    ["Can't be opened", EVIDENCE_VIEW],
    ["Its link can't be opened, so it is not counted as verified.", EVIDENCE_CHAIN],
    ["GitHub does not show it publicly: it was deleted, or its repository is private.", LINK_CHECK],
    ["Verified by", "src/components/vx/map.ts"],
    ["A person marks them received with Add details on Bills & receivables.", EVIDENCE_CHAIN],
    ["A signed entry proves who recorded what, and when. It does not prove the goods were good or the work was done.", EVIDENCE_CHAIN],
    ["Checked again in your browser", EVIDENCE_CHECK],
    ["Every entry, checked here one by one", EVIDENCE_VIEW],
    ["vestiarion-evidence/1", EVIDENCE_EXPORT],
    ["Who can see this", EVIDENCE_VIEW],
    ["Every member of this workspace, viewers included. Nobody outside it: the page needs a member's sign-in.", EVIDENCE_VIEW],
    ["Every member, as the audit export. The file names people by email, as this page does.", EVIDENCE_VIEW],
    ["A receipt's public page shows the amount, the payee's address and the transactions, and no names.", EVIDENCE_VIEW],
    ["As an owner or admin, you can share it or stop sharing it with Share receipt on Bills & receivables.", EVIDENCE_VIEW],
    ["Nothing on this page shares or changes anything: Download evidence is its only action.", EVIDENCE_VIEW],
    ["From this page, nothing: only a payment Vestiarion made on chain has a receipt, and this bill has none.", EVIDENCE_VIEW],
    ["From this page, nothing: a milestone has no receipt.", EVIDENCE_VIEW],
    [
      "Webhooks and API keys, which an owner or admin sets up in Settings, also carry the ledger outside: a webhook receives each entry written while it is set up, and an API key can read every entry, these included.",
      EVIDENCE_VIEW,
    ],
    ["A connected Slack channel and each member's own Telegram chat are told the agent's decisions, and a connected Discord channel the bills held for approval.", EVIDENCE_VIEW],
    ["Paid in a simulation: nothing moved on chain. This is its evidence as it stands.", EVIDENCE_PAGE],
    ["Paid in a simulation", EVIDENCE_VIEW],
    ["less its early-payment discount", EVIDENCE_VIEW],
    ["Import a list", EVIDENCE_CHAIN],
    ["Share receipt", RECEIPT_CONTROL],
    ["Verify hash chain", VERIFY_BADGE],
  ],
  // The evidence pack and shared receipts, for people outside the workspace (payee lock evidence EP1-EP10, receipts P3-P6, RV4-RV5).
  "guides/evidence-and-receipts": [
    // Who does what.
    ["An owner of this workspace can change it.", PAYEE_LOCK_PANEL],
    ["Counterparties", APP_NAV],
    ["Confirm address", ADDRESS_CONTROLS],
    // Receipt state, for every member, on the payee's page (counterparty page CL9).
    ["Payments", COUNTERPARTY_PAGE, 'title={payee ? "Payments" : "Payments from them"}'],
    ["Open their page", COUNTERPARTY_ROW],
    ["Receipt link stopped", COUNTERPARTY_PAGE],
    ["No receipt shared", COUNTERPARTY_PAGE],
    ["No receipt: not paid on chain", COUNTERPARTY_PAGE],
    // Opening the pack and choosing a period.
    ["Settings", APP_NAV],
    ["Security", SETTINGS_PAGE],
    ["Payee lock", PAYEE_LOCK_PANEL],
    ["Open the evidence pack", PAYEE_LOCK_PANEL],
    ["Payee lock evidence", PAYEE_LOCK_PAGE],
    ["Last 30 days", PAYEE_LOCK_PAGE],
    ["This year", PAYEE_LOCK_PAGE],
    ["All time", PAYEE_LOCK_PAGE],
    ["Show this period", PAYEE_LOCK_VIEW],
    ["That period could not be read, so this shows the last 30 days. Choose days with the From and To fields.", PAYEE_LOCK_PAGE],
    ["The evidence pack was read many times in a row. Try again in a minute.", PAYEE_LOCK_PAGE],
    // The summary.
    ["Now the payee lock is off.", PAYEE_LOCK_VIEW],
    ["Now the payee lock is on, with no wait after an address changes.", PAYEE_LOCK_VIEW],
    ["Changes to the payee lock", PAYEE_LOCK_VIEW],
    ["Address changes", PAYEE_LOCK_VIEW],
    ["Confirmed with a record", PAYEE_LOCK_VIEW],
    ["By a second person", PAYEE_LOCK_VIEW],
    ["With a payment held", PAYEE_LOCK_VIEW],
    ["Paid only after confirming", PAYEE_LOCK_VIEW],
    ["No payout address changed in this period", PAYEE_LOCK_VIEW],
    ["Changes appear here once a payee's address is changed, on Counterparties, a payee link or GitHub.", PAYEE_LOCK_VIEW],
    // Each address change.
    ["Changed", PAYEE_LOCK_VIEW],
    ["approving a payment to it", PAYEE_LOCK_REPORT],
    ["Not confirmed", PAYEE_LOCK_VIEW],
    ["How it was checked", PAYEE_LOCK_VIEW],
    ["Called them on a number we had before", PAYEE_LOCK_RULES],
    ["Not recorded", PAYEE_LOCK_VIEW],
    ["Contact on file before the change", PAYEE_LOCK_VIEW],
    ["Confirmed by a second person", PAYEE_LOCK_VIEW],
    ["Not known", PAYEE_LOCK_VIEW],
    ["(no one else could confirm it)", PAYEE_LOCK_VIEW],
    ["Payee lock wait", PAYEE_LOCK_VIEW],
    ["Lookalike warning", PAYEE_LOCK_VIEW],
    ["Held for the address", PAYEE_LOCK_VIEW],
    ["address not yet confirmed", PAYEE_LOCK_VIEW],
    ["the payee lock's wait", PAYEE_LOCK_VIEW],
    ["new payee check", PAYEE_LOCK_VIEW],
    ["No payment was held", PAYEE_LOCK_VIEW],
    ["First payment", PAYEE_LOCK_VIEW],
    ["by the agent", PAYEE_LOCK_VIEW],
    ["approved by a person", PAYEE_LOCK_VIEW],
    ["Not paid yet", PAYEE_LOCK_VIEW],
    ["Signed entries", PAYEE_LOCK_VIEW],
    ["a former member", PAYEE_LOCK_REPORT],
    ["the payee, through a payee link", PAYEE_LOCK_REPORT],
    // What insurers ask.
    ["What insurers ask, and what these records show", PAYEE_LOCK_VIEW],
    ["Before paying changed payment details, do you call or message the payee on contact details you already held?", PAYEE_LOCK_REPORT],
    ["Is each change confirmed by someone other than the person who requested or entered it?", PAYEE_LOCK_REPORT],
    ["Do you keep a record of each check: who made it, when, and how?", PAYEE_LOCK_REPORT],
    ["Are payments to changed payment details held until the change is confirmed?", PAYEE_LOCK_REPORT],
    ["Do changed payment details wait a set time before the first payment?", PAYEE_LOCK_REPORT],
    ["Do you look for payment details made to resemble a known payee's?", PAYEE_LOCK_REPORT],
    ["Can you produce these records, and can someone outside check them?", PAYEE_LOCK_REPORT],
    ["Partly", PAYEE_LOCK_REPORT],
    ["Nothing to show yet", PAYEE_LOCK_REPORT],
    [
      "Counted from these records, not a completed questionnaire. A confirmation's method and whether its contact was on file before the change are what the person confirming recorded.",
      PAYEE_LOCK_REPORT,
    ],
    // The downloads.
    ["Print or save as PDF", PRINT_BUTTON],
    ["Vestiarion payee lock evidence", PAYEE_LOCK_VIEW],
    ["Download CSV", PAYEE_LOCK_VIEW],
    ["contact_on_file_before", PAYEE_LOCK_REPORT],
    ["paid_after_confirmation", PAYEE_LOCK_REPORT],
    ["hold_entries", PAYEE_LOCK_REPORT],
    ["Download signed JSON", PAYEE_LOCK_VIEW],
    ["vestiarion-payee-lock-evidence/1", PAYEE_LOCK_EVIDENCE],
    ["Download the evidence pack", PAYEE_LOCK_PANEL],
    ["Too many downloads. Try again in a minute.", PAYEE_LOCK_ROUTE],
    ["Sign in to download this evidence.", PAYEE_LOCK_ROUTE],
    // Checking it offline.
    ["signed ledger entries this pack cites verified against the workspace", PAYEE_LOCK_VIEW],
    ["Audit log", APP_NAV],
    ["Ledger signing public key", AUDIT_PAGE],
    // Sharing a receipt.
    ["Bills & receivables", APP_NAV],
    ["Paid and closed", BILLS_VIEW],
    ["Share receipt", RECEIPT_CONTROL],
    ["Receipt shared. Copy the link now: it is shown only once.", RECEIPT_ACTIONS],
    [
      "Anyone with this link sees the amount, the payee's address and the transactions, and can check them. It shows no names.",
      RECEIPT_CONTROL,
      "Anyone with this link sees the amount, the payee&apos;s address and the transactions, and can check them. It shows no names.",
    ],
    ["The payee's chain has not minted this payout yet.", RECEIPT_FACTS],
    ["A simulated payment has nothing on chain to show.", RECEIPT_FACTS],
    ["A receipt is for a payment on chain, which a live workspace makes.", RECEIPT_ACTIONS],
    ["This invoice is not paid yet.", RECEIPT_FACTS],
    // What the payee sees.
    ["Payment receipt", RECEIPT_VIEW],
    ["Confirmed by Circle:", RECEIPT_VIEW],
    ["All three checks pass", RECEIPT_VIEW],
    ["A check does not pass", RECEIPT_VIEW],
    ["One check could not be made just now", RECEIPT_VIEW],
    ["Some checks could not be made just now", RECEIPT_VIEW],
    ["Paid to", RECEIPT_VIEW],
    ["Route", RECEIPT_VIEW],
    ["Through CCTP from", RECEIPT_VIEW],
    ["From a Circle Gateway balance", RECEIPT_VIEW],
    ["Amounts", RECEIPT_VIEW],
    ["Invoice amount", RECEIPT_AMOUNTS],
    ["for paying early", RECEIPT_AMOUNTS],
    ["Amount paid", RECEIPT_AMOUNTS],
    ["CCTP fee", RECEIPT_AMOUNTS],
    ["Gateway fee", RECEIPT_AMOUNTS],
    ["Paid by the sender, on top of the amount. None was taken from the payee's payment.", RECEIPT_AMOUNTS],
    ["Left the sender", RECEIPT_AMOUNTS],
    ["Payee received", RECEIPT_AMOUNTS],
    ["did not answer just now", RECEIPT_AMOUNTS],
    ["Signed by the paying workspace", RECEIPT_VIEW],
    ["Checked again in your browser: the body hash, the signature and the chain hash all verify.", RECEIPT_BROWSER_CHECK],
    ["This browser could not run the check.", RECEIPT_BROWSER_CHECK],
    ["Recorded when it was paid", RECEIPT_VIEW],
    ["records this transaction. Its content stays private.", RECEIPT_VIEW],
    ["Check it yourself", RECEIPT_VIEW],
    ["This receipt shows no names.", RECEIPT_VIEW],
    ["Apart from the invoice number, as the vendor wrote it, this receipt shows no names.", RECEIPT_VIEW],
    ["Save as PDF", RECEIPT_PDF],
    // A new link, or none.
    ["Receipt shared", RECEIPT_CONTROL],
    ["New link", RECEIPT_CONTROL],
    ["Stop sharing", RECEIPT_CONTROL],
    ["New link made. The earlier link no longer opens the receipt. Copy it now: it is shown only once.", RECEIPT_ACTIONS],
    ["The receipt's link no longer opens it.", RECEIPT_ACTIONS],
    ["This receipt link is no longer valid.", RECEIPT_PAGE],
    ["This receipt could not load. Try again in a moment.", RECEIPT_PAGE],
  ],
};

/**
 * Every Go live error, by code. A `Record` over the code union, so a code
 * added to `GoLiveError` does not compile here until it is listed, and then
 * fails below until the guide's table has its message.
 */
const GO_LIVE_ERRORS: Record<GoLiveErrorCode, true> = {
  invalid: true,
  key_rejected: true,
  unreachable: true,
  different_entity: true,
  not_connected: true,
  entity_secret_rejected: true,
  no_wallets: true,
  already_live: true,
  credentials_unreadable: true,
  credentials_changed: true,
  no_operating_wallet: true,
  hosted_unavailable: true,
  hosted_not_allowed: true,
  hosted_limit_reached: true,
  hosted_has_wallets: true,
  sample_data_loaded: true,
  key_network: true,
  hosted_network: true,
  mainnet_not_open: true,
  mainnet_confirmation: true,
  go_live_network: true,
  external_wallet: true,
  wallet_treasury_unfinished: true,
  wallet_recovery_undecided: true,
};

/** Copy for real users on Arc testnet names the network plainly; it never hedges it away. */
const DISCLAIMERS = [/no real money/i, /fictional/i, /simulated money/i, /no real funds/i, /play money/i, /fake (?:money|usdc|funds)/i];

const sourceFile = (file: string) => readFileSync(path.join(process.cwd(), file), "utf8");

/**
 * How many of the app's own strings a guide must quote. The two user-journey
 * guides walk a whole workflow across many screens; the export guide is
 * narrower — mostly the export format and the verifier's own output — so its
 * bar is lower, but still enough to show it is grounded in the real UI.
 */
const MIN_QUOTED: Record<GuideSlug, number> = {
  "guides/try-it": 20,
  "guides/controls": 12,
  "guides/workspace": 20,
  "guides/go-live": 20,
  "guides/shadow-mode": 20,
  "guides/report": 20,
  "guides/cash-scenarios": 20,
  "guides/currencies": 20,
  "guides/first-payment": 20,
  "guides/try-a-rule": 20,
  "guides/where-a-payment-is": 20,
  "guides/payment-exceptions": 20,
  "guides/import-bills": 20,
  "guides/payment-plan": 20,
  "guides/deals": 20,
  "guides/projects": 20,
  "guides/commissions": 20,
  "guides/pay-a-contractor": 20,
  "guides/bank-payouts": 20,
  "guides/early-payment-offers": 20,
  "guides/customer-discounts": 20,
  "guides/more-time": 20,
  "guides/vendor-documents": 20,
  "guides/walrus-records": 12,
  "guides/get-paid": 20,
  "guides/telegram": 20,
  "guides/slack": 20,
  "guides/discord": 20,
  "guides/email-invoices": 20,
  "guides/invoice-capture": 20,
  "guides/api-invoices": 10,
  "guides/api-milestones": 10,
  "guides/github": 10,
  "guides/xero": 20,
  "guides/quickbooks": 20,
  "guides/zohobooks": 20,
  "guides/hubspot": 20,
  "guides/pipedrive": 20,
  "guides/zohocrm": 20,
  "guides/asana": 20,
  "guides/linear": 20,
  "guides/jira": 20,
  "guides/google-drive": 20,
  "guides/audit-export": 5,
  "guides/evidence": 20,
  "guides/evidence-and-receipts": 20,
  "guides/apply-payments": 20,
  "guides/customer-portal": 20,
  "guides/collections": 20,
  "guides/accountants": 20,
};

describe.each(Object.entries(QUOTED) as Array<[GuideSlug, Array<readonly [string, string, string?]>]>)("the %s guide", (slug, quoted) => {
  const guide = readSource(slug);

  it("quotes some of the app's text", () => {
    expect(quoted.length).toBeGreaterThan(MIN_QUOTED[slug]);
  });

  const triples = quoted.map(([text, file, inSource]): readonly [string, string, string] => [text, file, inSource ?? text]);
  it.each(triples)("quotes %j, which %s says", (text, file, inSource) => {
    expect(guide, `${slug} should quote ${JSON.stringify(text)}`).toContain(text);
    expect(sourceFile(file), `${file} should contain ${JSON.stringify(inSource)}`).toContain(inSource);
  });

  it("names Arc testnet plainly, without disclaimers", () => {
    expect(guide).toMatch(/Arc testnet/);
    for (const disclaimer of DISCLAIMERS) expect(guide).not.toMatch(disclaimer);
  });
});

describe("the accountant console's header", () => {
  const paragraph = (file: string) => {
    const source = sourceFile(file);
    const at = source.indexOf("Every workspace you are a member of");
    expect(at, file).toBeGreaterThan(-1);
    return source.slice(at, source.indexOf("</p>", at)).replace(/\s+/g, " ").trim();
  };

  it("names bills to co-sign and addresses to confirm among what the queue holds, alike on the page and its pictures (accountant queue AQ8)", () => {
    const page = paragraph(ACCOUNTANT_PAGE);
    // And verdicts, work to accept, invoices to review and months to close (all waiting AW7).
    expect(page).toContain(
      "payments waiting for a decision or a verdict, bills to co-sign, addresses to confirm, work to accept, invoices to review, payments to book, months to close"
    );
    for (const twin of ["src/app/docs-shots/accountant/[state]/page.tsx", "src/app/docs-shots/onboarding/[state]/page.tsx"]) expect(paragraph(twin), twin).toBe(page);
  });
});

describe("the accountant client links docs (docs/superpowers/specs/2026-10-23-accountant-client-links-design.md)", () => {
  const architecture = sourceFile("ARCHITECTURE.md");
  const spec = sourceFile("docs/superpowers/specs/2026-10-23-accountant-client-links-design.md");
  const flat = (text: string) => text.replace(/\s+/g, " ");

  it("no longer calls the live slice's opener its only member, now that an accountant can come along (AC4)", () => {
    for (const [name, text] of [
      ["the report guide", readSource("guides/report")],
      ["ARCHITECTURE.md", architecture],
      ["src/lib/live-slice.ts", sourceFile("src/lib/live-slice.ts")],
      ["the report page", sourceFile("src/app/o/[slug]/report/page.tsx")],
    ] as const) {
      expect(flat(text), name).not.toMatch(/at first,? (?:the|its) only member/);
    }
    expect(flat(readSource("guides/report"))).toContain("links it for the owner who opened it (its owner; an accountant they brought along is a member too)");
  });

  it("says the live slice needs migration 0143 to bring an accountant along, and offers none before it (AC4)", () => {
    const slice = flat(architecture.split("- **Start the live slice**")[1]?.split("\n- **")[0] ?? "");
    expect(slice).not.toContain("No migration.");
    expect(slice).toContain("bringing an accountant along needs migration `0143`");
    expect(slice).toContain("Before `0143` runs, the report offers no accountant (`sliceAccountants` reads `clientLinksAvailable` first)");
    expect(flat(readSource("guides/report"))).toContain("Until the deployment has client links set up, no accountant is offered: invite them on the new workspace's **Members**.");
  });

  it("describes when a client keeps a workspace without their accountant as the join action does it (AC3)", () => {
    const guide = flat(readSource("guides/accountants"));
    const bullet = guide.split("- **If you were not added.**")[1]?.split(" - **")[0] ?? "";
    expect(bullet).not.toContain("Should the link stop working between");
    expect(bullet).toContain("A link that stopped working before your client chose **Open my workspace** opens nothing and says why.");
    expect(bullet).toContain("the link was used or revoked at that very moment, or the request failed");
    // The action reads the link again before it makes anything; only a claim that fails after that leaves a workspace.
    const action = sourceFile("src/app/join/actions.ts");
    expect(action.indexOf("joinView(await clientLinkPreview(token), user)")).toBeLessThan(action.indexOf("await createWorkspace("));
  });

  it("tells a former accountant they can still revoke an open link (AC1)", () => {
    expect(flat(readSource("guides/accountants"))).toContain(
      "If you are no longer an accountant in any workspace, you cannot make a new link, but the console still lists your links while one is open, so you can revoke it."
    );
  });

  it("matches the code in the spec: a used link names its workspace only while the accountant is still in it, and member_joined carries by (AC1, AC3, AC4)", () => {
    const text = flat(spec);
    expect(text).toContain("used (with the workspace's name while the accountant is still a member of it)");
    expect(text).toContain('`member_joined` for the accountant with `{ by, role: "accountant", clientLinkId, grantedBy }`');
    expect(text).toContain('`member_joined { by, role: "accountant", via: "live_slice", grantedBy }`');
    expect(sourceFile(CLIENT_LINKS_LIB)).toContain('detail: { by: row.accountant_id, role: "accountant", clientLinkId: row.link_id, grantedBy: input.userId }');
    expect(sourceFile("src/lib/live-slice.ts")).toContain('detail: { by: accountantId, role: "accountant", via: "live_slice", grantedBy: input.userId }');
  });
});

describe("the first-payment guide's steps", () => {
  const guide = readSource("guides/first-payment");
  const sections = [...guide.matchAll(/^## (.+)$/gm)].map((match) => match[1]);

  it("numbers every section after the sample-data tour, in order", () => {
    const steps = sections.slice(sections.findIndex((title) => /^1\. /.test(title)));
    expect(steps.length).toBeGreaterThan(1);
    steps.forEach((title, index) => expect(title, title).toMatch(new RegExp(`^${index + 1}\\. `)));
  });

  it("counts scheduling among what a cycle does, and among a card's outcomes", () => {
    expect(guide).toContain("pays, schedules, holds or flags each one");
    expect(guide).toContain('the outcome: "Settled on Arc", "Scheduled for *date*", "Held for you" or "Refused by guardrail";');
  });

  it("says the sample data's annual support plan is scheduled for its discount deadline", () => {
    const tour = guide.split("## Try it with sample data first")[1]?.split("\n## ")[0] ?? "";
    expect(tour).toMatch(/^- an annual support plan .*scheduled for its discount deadline/m);
  });

  it("gives the explorer link a settled card opens, as the app builds it", () => {
    expect(guide).toContain(`at \`${txUrl("arc-testnet", "")}\` followed by the hash`);
  });

  it("says Add billing email opens the billing email on the client's page, where the pay link control points it (counterparty page CL15)", () => {
    expect(sourceFile(PAY_LINK_CONTROL)).toContain('counterpartyPath(client.id, "billing-email")');
    expect(guide).toContain("**Add billing email**, which opens the billing email on the [client's page](/docs/guides/pay-a-contractor#one-page-for-each-contractor)");
    expect(guide).not.toContain("opens the client's row on **Counterparties**");
  });
});

describe("the Try it guide's sample outcomes", () => {
  const bullets = (text: string) => [...text.matchAll(/^- (.+)$/gm)].map((match) => match[1]);

  it("lists the same outcomes as the first-payment guide's sample-data tour", () => {
    const tour = readSource("guides/first-payment").split("## Try it with sample data first")[1]?.split("\n## ")[0] ?? "";
    const step = readSource("guides/try-it").split("## Try it with sample data instead")[1]?.split("\n## ")[0] ?? "";
    expect(bullets(tour).length).toBeGreaterThan(4);
    expect(bullets(step)).toEqual(bullets(tour));
  });
});

describe("the Go live guide's failure table", () => {
  const guide = readSource("guides/go-live");

  it.each(Object.keys(GO_LIVE_ERRORS) as GoLiveErrorCode[])("has a row for %s, with its exact message", (code) => {
    const message = new GoLiveError(code).message;
    expect(guide).toMatch(new RegExp(`^\\| ${message.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\|`, "m"));
  });
});

describe("the report guide on how often you agreed (docs/superpowers/specs/2026-10-26-autonomy-ladder-design.md)", () => {
  const guide = readSource("guides/report").replace(/\s+/g, " ");

  it("says the split counts real bills only, even where Your verdicts counts the sample data for want of a real bill (AL3)", () => {
    // Your verdicts counts sample verdicts while the workspace has no real bill (reportScope); the ladder never does.
    expect(guide).not.toMatch(/as in \*\*Your verdicts\*\*/);
    expect(guide).not.toContain("splits them by decision and by vendor");
    expect(guide).toContain("[How often you agreed](#how-often-you-agreed) splits your verdicts on real bills by decision and by vendor.");
    expect(guide).toContain("Only verdicts on real bills count. Sample data is left out, even while the report and **Your verdicts** count it for want of a real bill.");
  });
});

describe("the Slack guide on the bills waiting for approval (docs/superpowers/specs/2026-10-27-slack-review-links-design.md)", () => {
  const raw = readSource("guides/slack");
  const guide = raw.replace(/\s+/g, " ");
  const entry = sourceFile("CHANGELOG.md").split("- **Bills waiting for approval in Slack")[1]?.split("\n- **")[0].replace(/\s+/g, " ") ?? "";

  it("no longer says a busy cycle's message ends with the console count: the bills waiting for approval come after it (SR2)", () => {
    expect(guide).not.toContain("message ends with how many more decisions");
    expect(guide).toContain("A busy cycle's message says how many more decisions are in the console.");
  });

  it("says /vestiarion waiting ends with the never-approves line only when a Review link is listed (SR3)", () => {
    const row = raw.split("\n").find((line) => line.startsWith("| `/vestiarion waiting` |")) ?? "";
    expect(row).toContain('When a **Review** link is listed, the answer ends with "Opening a link never approves anything."');
  });

  it("never calls a value plain text, since Slack's own formatting marks still format in it (SR4)", () => {
    expect(entry).not.toBe("");
    for (const [name, text] of [["the guide", guide], ["the CHANGELOG entry", entry]] as const) {
      expect(text, name).not.toMatch(/shown as plain text/);
      expect(text, name).toMatch(/Slack's own formatting marks in a (?:value|name), such as `\*` or `_`, still format/);
    }
  });
});

describe("the guide on approving several bills at once (docs/superpowers/specs/2026-10-30-approve-many-design.md)", () => {
  const guide = readSource("guides/first-payment").replace(/\s+/g, " ");
  const integrators = readSource("changelog").replace(/\s+/g, " ");
  const entry = sourceFile("CHANGELOG.md").split("- **Approve several bills at once.**")[1]?.split("\n- **")[0].replace(/\s+/g, " ") ?? "";
  const runbook = readSource("guides/payment-exceptions").replace(/\s+/g, " ");

  it("says only Slack approves a bill outside the console, as each surface's commands allow: Telegram, Discord and the API approve none (AM13)", () => {
    // Discord is no surface at all: it only posts links.
    const approving = (Object.keys(SURFACE_COMMANDS) as Array<keyof typeof SURFACE_COMMANDS>).filter(
      (kind) => kind !== "console" && SURFACE_COMMANDS[kind].some((command) => command.startsWith("payable.approve"))
    );
    expect(approving).toEqual(["slack"]);
    expect(entry).not.toBe("");
    for (const [name, text] of [["the guide", guide], ["the integrators' changelog", integrators], ["the CHANGELOG entry", entry]] as const) {
      expect(text, name).not.toMatch(/(?:Telegram|Discord|the API)[^.]*approves? one bill at a time/);
      expect(text, name).toMatch(/Telegram(?:,| and) Discord(?: and the API)? approve none/);
    }
  });

  it("names the confirmation's button as it reads: Pay now, Approve and pay with a first of two approvals, Approve when none pays now", () => {
    expect(guide).not.toContain("**Pay now** approves them");
    expect(guide).toContain(
      "Its button, **Pay now** (**Approve and pay** when one of the bills is a first of two approvals, **Approve** when none pays now), approves them; no key ever pays."
    );
  });

  it("says Approve it on its own: only of what a selection never takes, as the server words its refusals", () => {
    expect(guide).not.toContain('its line says "Approve it on its own:" and why, while');
    expect(guide).toContain('For a bank payout, a payout to another chain, a bill in EURC or one with an earlier attempt, it says "Approve it on its own:" and why.');
  });

  it("says in the exceptions runbook that bills sent together are looked for by their transaction's own reference, as milestones are (AM8)", () => {
    expect(runbook).toContain(
      "A milestone the agent released, or a bill approved with others on **Approvals**, sent in one Arc transaction with others is looked for by that transaction's own reference"
    );
  });

  it("says a bill paid together has the batch in its reasoning, not at its end, which a failed balance sync's note follows (AM7)", () => {
    expect(integrators).not.toMatch(/agentReasoning[^.]* ends ` \[paid in one Arc transaction/);
    expect(integrators).toContain("includes ` [paid in one Arc transaction with 1 other bill]`");
  });
});

describe("the way into the guides", () => {
  it("is linked from the docs Overview and from the API Quickstart", () => {
    expect(readSource("")).toContain('href="/docs/guides/go-live"');
    expect(readSource("")).toContain('href="/docs/guides/try-it"');
    expect(readSource("get-started/quickstart")).toContain("Using the app rather than the API? Start with [Go live](/docs/guides/go-live).");
  });
});

describe("the Jira guide's built words (docs/superpowers/specs/2026-11-09-jira-acceptance-design.md)", () => {
  const guide = readSource("guides/jira");

  it("quotes the card's reconnect line as the connector core builds it for Jira (JR3)", () => {
    expect(guide).toContain(syncErrorWords("reconnect", "Jira", null));
  });

  it("gives the depths Jira is read to as the reader's own figures (JR8)", () => {
    expect([ATTACHMENTS_READ, REMOTE_LINKS_READ, COMMENTS_READ]).toEqual([50, 50, 50]);
    expect(guide).toContain(`Vestiarion reads at most ${ATTACHMENTS_READ} files, ${REMOTE_LINKS_READ} web links and the newest ${COMMENTS_READ} comments of an issue.`);
  });
});
