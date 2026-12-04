import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { ComponentType } from "react";
import type { MDXProps } from "mdx/types";
import { operationById } from "@/lib/api/openapi";
import { slugifyHeadings, type Heading } from "./headings";
import { flatPages, type NavPage } from "./nav";
import { referenceHeadings } from "./reference";

/**
 * The docs pages' MDX, in `content/docs`: `""` is `index.mdx`, and
 * `get-started/quickstart` is `get-started/quickstart.mdx`.
 */

export const CONTENT_DIR = path.join(process.cwd(), "content", "docs");

/** The file a slug's page is written in. */
export function sourcePath(slug: string): string {
  return path.join(CONTENT_DIR, `${slug || "index"}.mdx`);
}

/** The page's raw MDX. Throws when the file does not exist. */
export function readSource(slug: string): string {
  return readFileSync(sourcePath(slug), "utf8");
}

export function hasSource(slug: string): boolean {
  return existsSync(sourcePath(slug));
}

/** Whether `slug` is a generated API reference page, `api/<operation id>`. */
export function isReferenceSlug(slug: string): boolean {
  return slug.startsWith("api/") && operationById(slug.slice("api/".length)) !== undefined;
}

/**
 * The pages that are served, in nav order: every generated reference page,
 * and every other page whose MDX is written. The nav also lists pages still
 * to be written; the Markdown views, `llms.txt`, search and the sitemap
 * leave those out, so none of them points at a 404.
 */
export function publishedPages(): NavPage[] {
  return flatPages().filter((page) => isReferenceSlug(page.slug) || hasSource(page.slug));
}

type MdxModule = { default: ComponentType<MDXProps> };

/**
 * One loader per MDX file. Each import is a literal the bundler can see, so
 * every page is compiled at build time; a page added to `content/docs` needs
 * its line here too, which the content test checks.
 */
export const PAGE_LOADERS: Record<string, () => Promise<MdxModule>> = {
  "": () => import("../../../content/docs/index.mdx"),
  "data-delivery": () => import("../../../content/docs/data-delivery.mdx"),
  contracts: () => import("../../../content/docs/contracts.mdx"),
  "guides/try-it": () => import("../../../content/docs/guides/try-it.mdx"),
  "guides/workspace": () => import("../../../content/docs/guides/workspace.mdx"),
  "guides/go-live": () => import("../../../content/docs/guides/go-live.mdx"),
  "guides/shadow-mode": () => import("../../../content/docs/guides/shadow-mode.mdx"),
  "guides/first-payment": () => import("../../../content/docs/guides/first-payment.mdx"),
  "guides/try-a-rule": () => import("../../../content/docs/guides/try-a-rule.mdx"),
  "guides/where-a-payment-is": () => import("../../../content/docs/guides/where-a-payment-is.mdx"),
  "guides/payment-exceptions": () => import("../../../content/docs/guides/payment-exceptions.mdx"),
  "guides/import-bills": () => import("../../../content/docs/guides/import-bills.mdx"),
  "guides/pay-a-contractor": () => import("../../../content/docs/guides/pay-a-contractor.mdx"),
  "guides/bank-payouts": () => import("../../../content/docs/guides/bank-payouts.mdx"),
  "guides/early-payment-offers": () => import("../../../content/docs/guides/early-payment-offers.mdx"),
  "guides/customer-discounts": () => import("../../../content/docs/guides/customer-discounts.mdx"),
  "guides/more-time": () => import("../../../content/docs/guides/more-time.mdx"),
  "guides/vendor-documents": () => import("../../../content/docs/guides/vendor-documents.mdx"),
  "guides/supplier-status": () => import("../../../content/docs/guides/supplier-status.mdx"),
  "guides/walrus-records": () => import("../../../content/docs/guides/walrus-records.mdx"),
  "guides/get-paid": () => import("../../../content/docs/guides/get-paid.mdx"),
  "guides/telegram": () => import("../../../content/docs/guides/telegram.mdx"),
  "guides/email-invoices": () => import("../../../content/docs/guides/email-invoices.mdx"),
  "guides/invoice-capture": () => import("../../../content/docs/guides/invoice-capture.mdx"),
  "guides/payment-plan": () => import("../../../content/docs/guides/payment-plan.mdx"),
  "guides/slack": () => import("../../../content/docs/guides/slack.mdx"),
  "guides/discord": () => import("../../../content/docs/guides/discord.mdx"),
  "guides/api-invoices": () => import("../../../content/docs/guides/api-invoices.mdx"),
  "guides/api-milestones": () => import("../../../content/docs/guides/api-milestones.mdx"),
  "guides/github": () => import("../../../content/docs/guides/github.mdx"),
  "guides/integrations": () => import("../../../content/docs/guides/integrations.mdx"),
  "guides/xero": () => import("../../../content/docs/guides/xero.mdx"),
  "guides/quickbooks": () => import("../../../content/docs/guides/quickbooks.mdx"),
  "guides/zohobooks": () => import("../../../content/docs/guides/zohobooks.mdx"),
  "guides/google-drive": () => import("../../../content/docs/guides/google-drive.mdx"),
  "guides/hubspot": () => import("../../../content/docs/guides/hubspot.mdx"),
  "guides/pipedrive": () => import("../../../content/docs/guides/pipedrive.mdx"),
  "guides/zohocrm": () => import("../../../content/docs/guides/zohocrm.mdx"),
  "guides/asana": () => import("../../../content/docs/guides/asana.mdx"),
  "guides/linear": () => import("../../../content/docs/guides/linear.mdx"),
  "guides/jira": () => import("../../../content/docs/guides/jira.mdx"),
  "guides/evidence": () => import("../../../content/docs/guides/evidence.mdx"),
  "guides/evidence-and-receipts": () => import("../../../content/docs/guides/evidence-and-receipts.mdx"),
  "guides/audit-export": () => import("../../../content/docs/guides/audit-export.mdx"),
  "guides/report": () => import("../../../content/docs/guides/report.mdx"),
  "guides/cash-scenarios": () => import("../../../content/docs/guides/cash-scenarios.mdx"),
  "guides/currencies": () => import("../../../content/docs/guides/currencies.mdx"),
  "guides/apply-payments": () => import("../../../content/docs/guides/apply-payments.mdx"),
  "guides/deals": () => import("../../../content/docs/guides/deals.mdx"),
  "guides/commissions": () => import("../../../content/docs/guides/commissions.mdx"),
  "guides/projects": () => import("../../../content/docs/guides/projects.mdx"),
  "guides/customer-portal": () => import("../../../content/docs/guides/customer-portal.mdx"),
  "guides/collections": () => import("../../../content/docs/guides/collections.mdx"),
  "guides/accountants": () => import("../../../content/docs/guides/accountants.mdx"),
  "guides/controls": () => import("../../../content/docs/guides/controls.mdx"),
  "research/model-vs-policy": () => import("../../../content/docs/research/model-vs-policy.mdx"),
  "research/quality-lab": () => import("../../../content/docs/research/quality-lab.mdx"),
  "get-started/quickstart": () => import("../../../content/docs/get-started/quickstart.mdx"),
  "get-started/sdk": () => import("../../../content/docs/get-started/sdk.mdx"),
  "get-started/cli": () => import("../../../content/docs/get-started/cli.mdx"),
  "get-started/authentication": () => import("../../../content/docs/get-started/authentication.mdx"),
  "get-started/postman": () => import("../../../content/docs/get-started/postman.mdx"),
  "get-started/n8n": () => import("../../../content/docs/get-started/n8n.mdx"),
  "get-started/zapier": () => import("../../../content/docs/get-started/zapier.mdx"),
  "get-started/errors": () => import("../../../content/docs/get-started/errors.mdx"),
  "get-started/pagination": () => import("../../../content/docs/get-started/pagination.mdx"),
  "get-started/limits": () => import("../../../content/docs/get-started/limits.mdx"),
  api: () => import("../../../content/docs/api.mdx"),
  webhooks: () => import("../../../content/docs/webhooks.mdx"),
  "webhooks/payload": () => import("../../../content/docs/webhooks/payload.mdx"),
  "webhooks/verify": () => import("../../../content/docs/webhooks/verify.mdx"),
  "webhooks/retries": () => import("../../../content/docs/webhooks/retries.mdx"),
  "webhooks/security": () => import("../../../content/docs/webhooks/security.mdx"),
  "webhooks/guarantees": () => import("../../../content/docs/webhooks/guarantees.mdx"),
  "ai-integration": () => import("../../../content/docs/ai-integration.mdx"),
  "ai-integration/mcp": () => import("../../../content/docs/ai-integration/mcp.mdx"),
  changelog: () => import("../../../content/docs/changelog.mdx"),
};

/** The compiled page, or null when no MDX file is registered for `slug`. */
export async function loadPage(slug: string): Promise<{ Content: ComponentType<MDXProps> } | null> {
  const load = Object.hasOwn(PAGE_LOADERS, slug) ? PAGE_LOADERS[slug] : undefined;
  if (!load) return null;
  const mod = await load();
  return { Content: mod.default };
}

/**
 * One loader per notes file, `content/docs/api/<id>.mdx`, keyed by operation
 * id: what a reference page says beyond its schema. A reference page renders
 * its notes only when it has a loader here; the content test checks that
 * every notes file has one and every loader its file.
 */
export const NOTES_LOADERS: Record<string, () => Promise<MdxModule>> = {
  "get-status": () => import("../../../content/docs/api/get-status.mdx"),
  "list-ledger-entries": () => import("../../../content/docs/api/list-ledger-entries.mdx"),
  "verify-ledger": () => import("../../../content/docs/api/verify-ledger.mdx"),
};

/** The MDX of an operation's notes, `content/docs/api/<id>.mdx`, or null when it has none. */
export function notesSource(id: string): string | null {
  return Object.hasOwn(NOTES_LOADERS, id) ? readSource(`api/${id}`) : null;
}

/** The `##` and `###` headings a published page renders, with their anchors: its MDX's, or a reference page's sections and notes. */
export function pageHeadings(slug: string): Heading[] {
  if (!isReferenceSlug(slug)) return slugifyHeadings(readSource(slug));
  const id = slug.slice("api/".length);
  return referenceHeadings(notesSource(id), { body: operationById(id)?.requestBody !== undefined });
}

/** The compiled notes for an operation's reference page, and their source; null when it has none. */
export async function loadNotes(id: string): Promise<{ Content: ComponentType<MDXProps>; source: string } | null> {
  const load = Object.hasOwn(NOTES_LOADERS, id) ? NOTES_LOADERS[id] : undefined;
  if (!load) return null;
  const mod = await load();
  return { Content: mod.default, source: readSource(`api/${id}`) };
}
