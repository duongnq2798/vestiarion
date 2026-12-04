import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { STATUS_FOR, type ApiErrorCode } from "@/lib/api/contract";
import { DOCS_TARGET } from "@/components/vx/command-items";
import { DOCS_LINK } from "@/components/vx/nav";
import { COMPACT_FOOTER_LINKS, FOOTER_COLUMNS } from "@/components/vx/SiteChrome";
import { OPERATIONS, operationById } from "@/lib/api/openapi";
import { TERM_PAGES } from "@/lib/payment-terms/pages";
import sitemap from "@/app/sitemap";
import { FREE_TOOLS } from "@/lib/free-tools";
import { CONTENT_DIR, hasSource, NOTES_LOADERS, PAGE_LOADERS, publishedPages, readSource } from "@/lib/docs/content";
import { slugifyHeadings, splitCodeSpans, stripFences } from "@/lib/docs/headings";
import { DOCS_NAV, flatPages, neighbours, slugOfPathname } from "@/lib/docs/nav";
import { publicOrigin } from "@/lib/public-origin";
import { isPageHref } from "@/lib/docs/paths";
import { ERROR_MEANINGS, referenceSectionIds } from "@/lib/docs/reference";
import { parseApiKey } from "@/lib/platform/api-keys";

/**
 * The docs' content and its navigation agree: every page in the nav has its
 * MDX, every MDX file is in the nav, and every link between pages lands on a
 * page and a heading that exist.
 */

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

/** Every MDX file under content/docs, as the slug it would be served at. */
const FILE_SLUGS = walk(CONTENT_DIR)
  .filter((file) => file.endsWith(".mdx"))
  .map((file) => path.relative(CONTENT_DIR, file).split(path.sep).join("/").replace(/\.mdx$/, ""))
  .map((slug) => (slug === "index" ? "" : slug));

const NAV_SLUGS = new Set(flatPages().map((page) => page.slug));
/** Generated from the OpenAPI operations; they need no MDX file, and may have a notes file. */
const GENERATED_SLUGS = new Set(OPERATIONS.map((op) => `api/${op.id}`));
/** Internal addresses outside /docs that a page may link to. */
const OTHER_TARGETS = new Set(["/api/v1/openapi.json", "/llms.txt", "/llms-full.txt", "/tools/verify-ledger-export.mjs", "/downloads/vestiarion-invoice-capture.zip"]);

/** Real app pages outside /docs that a docs page may link to. */
const APP_ROUTES = new Set([
  "/",
  "/login",
  "/signup",
  "/onboarding",
  "/terms",
  "/privacy",
  "/security",
  "/open",
  "/status",
  "/studios",
  "/how-it-decides",
  ...FREE_TOOLS.map((tool) => tool.path),
  ...TERM_PAGES.map((page) => `/payment-terms/${page.slug}`),
]);

/** The source without code: fenced blocks and inline code spans, where a link is an example, not a link. */
function withoutCode(source: string): string {
  return stripFences(source)
    .split(/(\n[ \t]*\n)/)
    .map((block) =>
      splitCodeSpans(block)
        .filter((piece) => !piece.code)
        .map((piece) => piece.text)
        .join(" ")
    )
    .join("");
}

/**
 * Every link target in `source`, in document order: inline links `](x)`,
 * reference definitions `[r]: x` and JSX `href="x"` or `href={"x"}`.
 */
function linkTargets(source: string): string[] {
  const text = withoutCode(source);
  const found: Array<{ at: number; target: string }> = [];
  const add = (matches: IterableIterator<RegExpMatchArray>) => {
    for (const match of matches) {
      const target = match.slice(1).find((group) => group !== undefined) ?? "";
      found.push({ at: match.index ?? 0, target: target.replace(/^<|>$/g, "") });
    }
  };
  add(text.matchAll(/\]\(\s*(<[^>]*>|[^)\s]*)/g));
  add(text.matchAll(/^ {0,3}\[[^\]]+\]:\s*(<[^>]*>|\S+)/gm));
  add(text.matchAll(/\bhref=(?:"([^"]*)"|'([^']*)'|\{\s*["'`]([^"'`]*)["'`]\s*\})/g));
  return found.sort((a, b) => a.at - b.at).map((link) => link.target);
}

/** What is wrong with each link on the page at `slug`; empty when every link lands. */
function linkProblems(slug: string, source: string, sourceOf: (slug: string) => string | null): string[] {
  const problems: string[] = [];
  for (const link of linkTargets(source)) {
    // Another site, or mail: not ours to check.
    if (/^[a-z][a-z0-9+.-]*:/i.test(link) || link.startsWith("//")) continue;
    if (!link.startsWith("/") && !link.startsWith("#")) {
      problems.push(`${link}: a relative link; docs links are absolute, /docs/…`);
      continue;
    }

    const [target, anchor] = link.split("#", 2) as [string, string | undefined];
    const pathOnly = target.replace(/\?.*$/, "");
    const trimmed = pathOnly.length > 1 ? pathOnly.replace(/\/$/, "") : pathOnly;

    let targetSlug: string;
    if (trimmed === "") {
      targetSlug = slug;
    } else if (trimmed === "/docs" || trimmed === "/docs.md") {
      targetSlug = "";
    } else if (trimmed.startsWith("/docs/")) {
      targetSlug = trimmed.slice("/docs/".length).replace(/\.md$/, "");
    } else {
      if (trimmed.startsWith("/api/") || trimmed.startsWith("/llms") || trimmed.startsWith("/tools/") || trimmed.startsWith("/downloads/")) {
        if (!OTHER_TARGETS.has(trimmed)) problems.push(`${link}: no such public document`);
      } else if (!APP_ROUTES.has(trimmed)) {
        problems.push(`${link}: not a docs page, a public document or a known app page`);
      }
      continue;
    }

    if (!NAV_SLUGS.has(targetSlug) && !GENERATED_SLUGS.has(targetSlug)) {
      problems.push(`${link}: no docs page "${targetSlug}"`);
      continue;
    }
    if (anchor === undefined) continue;
    const targetSource = sourceOf(targetSlug);
    if (GENERATED_SLUGS.has(targetSlug)) {
      // A reference page's headings are its fixed sections, then its notes' headings.
      const body = operationById(targetSlug.slice("api/".length))?.requestBody !== undefined;
      if (!referenceSectionIds(targetSource, { body }).includes(anchor)) problems.push(`${link}: no section #${anchor} on "${targetSlug}"`);
      continue;
    }
    if (targetSource === null) {
      problems.push(`${link}: "${targetSlug}" has no MDX source to check the anchor against`);
      continue;
    }
    if (!slugifyHeadings(targetSource).some((heading) => heading.id === anchor)) {
      problems.push(`${link}: no heading #${anchor} on "${targetSlug}"`);
    }
  }
  return problems;
}

const sourceOnDisk = (slug: string) => (hasSource(slug) ? readSource(slug) : null);

describe("the docs navigation", () => {
  it("lists every page once", () => {
    const slugs = flatPages().map((page) => page.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(DOCS_NAV.map((section) => section.title)).toEqual([
      "Get started",
      "Pay bills",
      "Plan and report",
      "Get paid",
      "Trust and controls",
      "Connect your tools",
      "Developers",
      "API reference",
      "Webhooks",
      "Changelog",
    ]);
  });

  it("lists the endpoint overview, then one generated page per operation in table order, titled with its summary", () => {
    const api = DOCS_NAV.find((section) => section.title === "API reference")!;
    expect(api.pages.map((page) => [page.slug, page.title])).toEqual([
      ["api", "Endpoint overview"],
      ...OPERATIONS.map((op) => [`api/${op.id}`, op.summary]),
    ]);
    expect(api.pages.find((page) => page.slug === "api/get-counterparty")?.description).toBe(
      "One counterparty, with up to 20 recent compliance screenings, newest first."
    );
  });

  it("groups the pages by what a reader is doing, a business's path first and the developers' after (docs clarity N1, docs redesign D2)", () => {
    const pagesOf = (title: string) => DOCS_NAV.find((section) => section.title === title)!.pages.map((page) => [page.slug, page.title]);
    const groupsOf = (title: string) => DOCS_NAV.find((section) => section.title === title)!.pages.map((page) => page.group);
    expect(pagesOf("Get started")).toEqual([
      ["", "Overview"],
      ["guides/try-it", "See your first decision"],
      ["guides/workspace", "Find your way around a workspace"],
      ["guides/shadow-mode", "Run alongside how you pay today"],
      ["guides/go-live", "Go live"],
    ]);
    expect(pagesOf("Pay bills")).toEqual([
      ["guides/first-payment", "Your first payment"],
      ["guides/pay-a-contractor", "Pay a contractor for delivered work"],
      ["guides/early-payment-offers", "Pay early for a discount"],
      ["guides/more-time", "Ask a supplier for more time"],
      ["guides/vendor-documents", "Ask a vendor for a missing document"],
      ["guides/bank-payouts", "Pay a vendor's bank account in Mexico"],
      ["guides/import-bills", "Import your bill list"],
      ["guides/email-invoices", "Add invoices by email"],
      ["guides/where-a-payment-is", "Know where a payment is"],
      ["guides/payment-exceptions", "When a payment does not settle"],
      ["guides/supplier-status", "Show a supplier when it will be paid"],
      ["guides/walrus-records", "Keep bill records on Walrus"],
      ["guides/get-paid", "Get paid as a freelancer"],
    ]);
    expect(groupsOf("Pay bills")).toEqual([
      "Pay",
      "Pay",
      "Pay",
      "Pay",
      "Pay",
      "Pay",
      "Add bills",
      "Add bills",
      "Follow a payment",
      "Follow a payment",
      "For the people you pay",
      "For the people you pay",
      "For the people you pay",
    ]);
    expect(pagesOf("Plan and report")).toEqual([
      ["guides/payment-plan", "Plan the next two weeks of payments"],
      ["guides/cash-scenarios", "Plan for clients paying late"],
      ["guides/projects", "Give each project its own budget"],
      ["guides/currencies", "Work in your own currency"],
      ["guides/report", "Read your workspace report"],
      ["guides/accountants", "Work across clients as an accountant"],
    ]);
    expect(pagesOf("Get paid")).toEqual([
      ["guides/deals", "Turn a signed deal into a collection schedule"],
      ["guides/customer-portal", "Share a statement with a customer"],
      ["guides/collections", "Chase what customers owe"],
      ["guides/customer-discounts", "Get paid sooner when cash is short"],
      ["guides/apply-payments", "Apply money received to invoices"],
      ["guides/commissions", "Pay commissions on money received"],
    ]);
    expect(pagesOf("Trust and controls")).toEqual([
      ["guides/controls", "How payments are controlled"],
      ["guides/try-a-rule", "Try a limit before you change it"],
      ["guides/evidence", "Why a payment was paid"],
      ["guides/evidence-and-receipts", "Share the evidence pack and receipts"],
      ["guides/audit-export", "Verify an audit export"],
      ["research/model-vs-policy", "When the model and the policy disagree"],
      ["research/quality-lab", "The Quality Lab"],
      ["contracts", "Contracts on Arc"],
    ]);
    expect(pagesOf("Connect your tools")).toEqual([
      ["guides/integrations", "Every integration at a glance"],
      ["guides/xero", "Bring bills in from Xero"],
      ["guides/quickbooks", "Bring bills in from QuickBooks Online"],
      ["guides/zohobooks", "Bring bills in from Zoho Books"],
      ["guides/google-drive", "Bring bills in from Google Drive"],
      ["guides/hubspot", "Bring deals in from HubSpot"],
      ["guides/pipedrive", "Bring deals in from Pipedrive"],
      ["guides/zohocrm", "Bring deals in from Zoho CRM"],
      ["guides/asana", "Accept contractor work from Asana"],
      ["guides/linear", "Accept contractor work from Linear"],
      ["guides/jira", "Accept contractor work from Jira"],
      ["guides/github", "Show payments on GitHub"],
      ["guides/slack", "Get the agent's decisions in Slack"],
      ["guides/telegram", "Get the agent's decisions in Telegram"],
      ["guides/discord", "Get bills waiting for approval in Discord"],
      ["guides/invoice-capture", "Capture invoices from Chrome"],
    ]);
    expect([...new Set(groupsOf("Connect your tools"))]).toEqual(["All tools", "Accounting", "Files", "Sales and CRM", "Delivered work", "Team chat", "Your browser"]);
    expect(pagesOf("Developers").slice(0, 4)).toEqual([
      ["get-started/quickstart", "Developer quickstart"],
      ["get-started/sdk", "TypeScript SDK"],
      ["get-started/cli", "Command-line interface"],
      ["get-started/authentication", "Authentication"],
    ]);
    expect([...new Set(groupsOf("Developers"))]).toEqual(["Start", "Guides", "Conventions", "AI agents"]);
    // A group is a run: once a section moves on from a group, it never comes back to it.
    for (const section of DOCS_NAV) {
      const runs = section.pages.map((page) => page.group).filter((group, index, all) => group !== all[index - 1]);
      expect(new Set(runs).size, section.title).toBe(runs.length);
      // A section either groups all its pages or none.
      expect(new Set(section.pages.map((page) => page.group === undefined)).size, section.title).toBe(1);
    }
  });

  it("folds only the long reference lists in the sidebar", () => {
    expect(DOCS_NAV.filter((section) => section.folded).map((section) => section.title)).toEqual(["API reference", "Webhooks"]);
  });

  it("lists the MCP server right after the AI integration page", () => {
    const section = DOCS_NAV.find((candidate) => candidate.title === "Developers")!;
    expect(section.pages.slice(-2).map((page) => [page.slug, page.title])).toEqual([
      ["ai-integration", "AI integration"],
      ["ai-integration/mcp", "MCP server"],
    ]);
  });

  it("gives every page a title and a description", () => {
    for (const page of flatPages()) {
      expect(page.title.trim(), page.slug).not.toBe("");
      expect(page.description.trim(), page.slug).not.toBe("");
    }
  });

  it("links each page to the ones before and after it, across sections", () => {
    const pages = flatPages();
    expect(neighbours("").prev).toBeUndefined();
    expect(neighbours("").next?.slug).toBe(pages[1].slug);
    // The learning order: the first decision, the workspace, shadow mode, going live, then paying.
    expect(neighbours("guides/try-it").next?.slug).toBe("guides/workspace");
    expect(neighbours("guides/workspace").next?.slug).toBe("guides/shadow-mode");
    expect(neighbours("guides/shadow-mode").next?.slug).toBe("guides/go-live");
    expect(neighbours("guides/go-live").next?.slug).toBe("guides/first-payment");
    // Paying bills: the kinds of payment, the ways bills come in, following a payment, then the payee's side.
    expect(neighbours("guides/first-payment").next?.slug).toBe("guides/pay-a-contractor");
    expect(neighbours("guides/bank-payouts").next?.slug).toBe("guides/import-bills");
    expect(neighbours("guides/email-invoices").next?.slug).toBe("guides/where-a-payment-is");
    expect(neighbours("guides/where-a-payment-is").next?.slug).toBe("guides/payment-exceptions");
    expect(neighbours("guides/get-paid").next?.slug).toBe("guides/payment-plan");
    expect(neighbours("guides/report").next?.slug).toBe("guides/accountants");
    expect(neighbours("guides/accountants").next?.slug).toBe("guides/deals");
    expect(neighbours("guides/commissions").next?.slug).toBe("guides/controls");
    // How payments are controlled, trying a limit first, why one payment was paid, the evidence pack and receipts
    // shared outside, then checking the whole ledger.
    expect(neighbours("guides/controls").next?.slug).toBe("guides/try-a-rule");
    expect(neighbours("guides/try-a-rule").next?.slug).toBe("guides/evidence");
    expect(neighbours("guides/evidence").next?.slug).toBe("guides/evidence-and-receipts");
    expect(neighbours("guides/evidence-and-receipts").next?.slug).toBe("guides/audit-export");
    expect(neighbours("contracts").next?.slug).toBe("guides/integrations");
    expect(neighbours("guides/integrations").next?.slug).toBe("guides/xero");
    expect(neighbours("guides/invoice-capture").next?.slug).toBe("get-started/quickstart");
    expect(neighbours("ai-integration/mcp").next?.slug).toBe("api");
    expect(neighbours(pages[pages.length - 1].slug).next).toBeUndefined();
    expect(neighbours("no-such-page")).toEqual({});
  });
});

describe("isPageHref", () => {
  it("is true for a page of this site, and false for a document, another site or an anchor", () => {
    for (const href of ["/docs", "/docs/webhooks", "/docs/api/list-invoices#errors", "/", "/login", "/docs/x?y=1"]) expect(isPageHref(href), href).toBe(true);
    for (const href of ["/docs.md", "/docs/api/list-invoices.md", "/docs/webhooks/verify.md#node", "/llms.txt", "/llms-full.txt", "/api/v1/openapi.json", "/api/v1/status", "https://example.com/docs", "//example.com", "#top", "mailto:a@b.test"]) {
      expect(isPageHref(href), href).toBe(false);
    }
  });
});

describe("slugOfPathname", () => {
  it("reads the docs slug from a pathname, and nothing outside /docs", () => {
    expect(slugOfPathname("/docs")).toBe("");
    expect(slugOfPathname("/docs/")).toBe("");
    expect(slugOfPathname("/docs/get-started/quickstart")).toBe("get-started/quickstart");
    expect(slugOfPathname("/docs/webhooks/verify/")).toBe("webhooks/verify");
    expect(slugOfPathname("/docsfoo")).toBeNull();
    expect(slugOfPathname("/o/acme/docs")).toBeNull();
    expect(slugOfPathname("/")).toBeNull();
  });
});

describe("every docs page has its MDX", () => {
  const written = flatPages().filter((page) => !GENERATED_SLUGS.has(page.slug));
  it.each(written.map((page) => [`/docs${page.slug ? `/${page.slug}` : ""}`, page.slug] as const))("%s has its MDX file", (_name, slug) => {
    expect(hasSource(slug), `content/docs/${slug || "index"}.mdx`).toBe(true);
  });

  it("publishes every page in the nav, so none is left out of search, the Markdown views, llms.txt or the sitemap", () => {
    expect(publishedPages().map((page) => page.slug)).toEqual(flatPages().map((page) => page.slug));
  });
});

describe("the Errors page", () => {
  it("lists every error code with its status and the meaning the reference pages use", () => {
    const source = readSource("get-started/errors");
    for (const code of Object.keys(STATUS_FOR) as ApiErrorCode[]) {
      expect(source, code).toContain(`| ${STATUS_FOR[code]} | \`${code}\` | ${ERROR_MEANINGS[code]} |`);
    }
  });
});

describe("the sitemap", () => {
  it("lists the landing page, the open numbers, the status page, the page for studios, how the agent decides, the free tools, each followed by its own pages, every published docs page in nav order, then the terms, the privacy page and the security page, each as an absolute URL", () => {
    const origin = publicOrigin();
    const urls = sitemap().map((entry) => entry.url);
    // The free tools come from their one list (free tool attribution TA5): the address checker, the payment terms
    // calculator (its term pages follow it), the vendor check, the bill list check, the payout batch check, the invoice
    // details check, then the quiz.
    expect(FREE_TOOLS.map((tool) => tool.path)).toEqual(["/check-address", "/payment-terms", "/check-vendor", "/check-bills", "/check-payouts", "/check-invoice", "/would-you-pay"]);
    expect(urls).toEqual([
      `${origin}/`,
      `${origin}/open`,
      `${origin}/status`,
      `${origin}/studios`,
      `${origin}/how-it-decides`,
      `${origin}/check-address`,
      `${origin}/payment-terms`,
      ...["2-10-net-30", "1-10-net-30", "2-10-net-60", "3-10-net-30", "net-30", "net-60", "net-30-eom"].map((term) => `${origin}/payment-terms/${term}`),
      `${origin}/check-vendor`,
      `${origin}/check-bills`,
      `${origin}/check-payouts`,
      `${origin}/check-invoice`,
      `${origin}/would-you-pay`,
      ...publishedPages().map((page) => `${origin}${page.slug ? `/docs/${page.slug}` : "/docs"}`),
      `${origin}/terms`,
      `${origin}/privacy`,
      `${origin}/security`,
    ]);
    for (const url of urls) expect(url).toMatch(/^https?:\/\/[^/]+\//);
    expect(new Set(urls).size).toBe(urls.length);
  });
});

describe("every MDX file", () => {
  it("is a page in the nav", () => {
    expect(FILE_SLUGS.filter((slug) => !NAV_SLUGS.has(slug))).toEqual([]);
  });

  it("has a loader, so the bundler compiles it, and every loader has its file", () => {
    expect(FILE_SLUGS.filter((slug) => !GENERATED_SLUGS.has(slug)).sort()).toEqual(Object.keys(PAGE_LOADERS).sort());
  });

  it("of a reference page's notes has a notes loader, and every notes loader has its file", () => {
    expect(FILE_SLUGS.filter((slug) => GENERATED_SLUGS.has(slug)).sort()).toEqual(Object.keys(NOTES_LOADERS).map((id) => `api/${id}`).sort());
  });

  it.each(FILE_SLUGS.map((slug) => [slug || "index"] as const))("%s leaves the page title to the nav: no `#` heading", (name) => {
    const slug = name === "index" ? "" : name;
    expect(withoutCode(readSource(slug))).not.toMatch(/^ {0,3}# /m);
  });

  it.each(FILE_SLUGS.map((slug) => [slug || "index", slug] as const))("%s links only to pages and headings that exist", (_name, slug) => {
    expect(linkProblems(slug, readSource(slug), sourceOnDisk)).toEqual([]);
  });
});

const SRC_DIR = path.join(process.cwd(), "src");
const TSX_FILES = walk(SRC_DIR).filter((file) => file.endsWith(".tsx"));
const relative = (file: string) => path.relative(process.cwd(), file).split(path.sep).join("/");

/**
 * The docs links a component writes as a literal: `href="/docs…"` or
 * ``href={`/docs…`}`` with nothing interpolated. A link built at run time
 * cannot be checked here, and is left to the page it is built from.
 */
function tsxDocsLinks(source: string): string[] {
  return [...source.matchAll(/\bhref=(?:"(\/docs[^"]*)"|\{\s*`(\/docs[^`]*)`\s*\})/g)]
    .map((match) => match[1] ?? match[2])
    .filter((target) => !target.includes("${"));
}

describe("docs links written in components", () => {
  const found = TSX_FILES.map((file) => [relative(file), tsxDocsLinks(readFileSync(file, "utf8"))] as const).filter(([, links]) => links.length > 0);

  it("are found where the app links into the docs", () => {
    const files = found.map(([file]) => file);
    for (const file of ["src/components/docs/TryIt.tsx", "src/components/ApiKeysPanel.tsx", "src/components/WebhooksPanel.tsx", "src/app/docs/api/[operation]/page.tsx"]) {
      expect(files, file).toContain(file);
    }
  });

  it.each(found)("%s links only to pages and headings that exist", (_file, links) => {
    expect(linkProblems("", links.map((link) => `<a href="${link}">`).join("\n"), sourceOnDisk)).toEqual([]);
  });

  it("include the console's Docs link and the palette's Developer docs", () => {
    expect(linkProblems("", [DOCS_LINK.href, DOCS_TARGET.href].map((link) => `<a href="${link}">`).join("\n"), sourceOnDisk)).toEqual([]);
  });

  it("include the site footer's, full and compact", () => {
    const hrefs = [...FOOTER_COLUMNS.flatMap((column) => column.links), ...COMPACT_FOOTER_LINKS]
      .map((link) => link.href)
      .filter((href) => href.startsWith("/"));
    expect(hrefs.filter((href) => href.startsWith("/docs")).length).toBeGreaterThanOrEqual(6);
    expect(linkProblems("", hrefs.map((link) => `<a href="${link}">`).join("\n"), sourceOnDisk)).toEqual([]);
  });

  it("are read from both forms of literal, and not from a built one", () => {
    expect(tsxDocsLinks('<Link href="/docs/webhooks">a</Link> <a href={`/docs/api#errors`}>b</a> <a href={`/docs/api/${id}`}>c</a> <a href="/login">d</a>')).toEqual([
      "/docs/webhooks",
      "/docs/api#errors",
    ]);
    expect(linkProblems("", '<a href="/docs/nope">', sourceOnDisk)).toEqual(['/docs/nope: no docs page "nope"']);
  });
});

describe("an example API key", () => {
  /** A whole key, not a placeholder such as `vxk_<prefix>_<secret>` or `vxk_...`. */
  const KEY = /vxk_[a-z2-7]{8}_[A-Za-z0-9_-]+/g;
  const EXAMPLE_KEY = "vxk_example2_NotARealKey_ExampleOnly_NotARealKey_Example";

  it("is well-formed, and plainly invented", () => {
    expect(parseApiKey(EXAMPLE_KEY)).toEqual({ prefix: "example2", secret: EXAMPLE_KEY.slice("vxk_example2_".length) });
  });

  it("is the one invented key wherever the docs or the app write a whole key", () => {
    const files = [...walk(CONTENT_DIR), ...walk(SRC_DIR)].filter((file) => /\.(mdx?|tsx?)$/.test(file));
    const keys = files.flatMap((file) => [...readFileSync(file, "utf8").matchAll(KEY)].map((match) => `${relative(file)}: ${match[0]}`));
    expect(keys.length).toBeGreaterThan(0);
    for (const key of keys) expect(key.slice(key.indexOf(": ") + 2), key).toBe(EXAMPLE_KEY);
  });
});

describe("the link check", () => {
  const sources: Record<string, string> = {
    "": "## Start here\n",
    "webhooks/verify": "## Node\n\n## Example\n\n## Example\n",
  };
  const sourceOf = (slug: string) => sources[slug] ?? null;

  it("accepts pages, generated pages, public documents and existing anchors", () => {
    const page = [
      "[home](/docs) [verify](/docs/webhooks/verify#example-2) [same](#start-here)",
      `[ref](/docs/api/${OPERATIONS[0].id}) [md](/docs/webhooks/verify.md) [spec](/api/v1/openapi.json)`,
      '<a href="/llms.txt">llms</a> <Link href="/docs/webhooks/verify#node">node</Link> <a href={"/docs"}>docs</a>',
      "[console](/onboarding) [home](/) [site](https://www.vestiarion.xyz/x) [mail](mailto:a@b.test) [by ref][r]",
      "Code is not a link: `[in code](/docs/nope)` and ``[also](errors)``.",
      "```md\n[in code](/docs/nope)\n```",
      "",
      "[r]: /docs/webhooks/verify#node",
    ].join("\n");
    expect(linkProblems("", `## Start here\n\n${page}`, sourceOf)).toEqual([]);
  });

  it("checks an anchor into a reference page against its fixed sections, and its notes' headings when it has notes", () => {
    const [plain, noted] = [OPERATIONS[0].id, OPERATIONS[1].id];
    const withNotes = (slug: string) => (slug === `api/${noted}` ? "## Watermark cursor\n" : sourceOf(slug));
    const page = [
      `[a](/docs/api/${plain}#parameters) [b](/docs/api/${plain}#code-samples) [c](/docs/api/${plain}#response) [d](/docs/api/${plain}#errors)`,
      `[e](/docs/api/${noted}#notes) [f](/docs/api/${noted}#watermark-cursor)`,
      `[g](/docs/api/${plain}#notes) [h](/docs/api/${plain}#nowhere)`,
    ].join("\n");
    expect(linkProblems("", page, withNotes)).toEqual([
      `/docs/api/${plain}#notes: no section #notes on "api/${plain}"`,
      `/docs/api/${plain}#nowhere: no section #nowhere on "api/${plain}"`,
    ]);
  });

  it("reports a missing page, a missing anchor and an unknown public document", () => {
    const page = "[a](/docs/nope) [b](/docs/webhooks/verify#example-3) [c](/api/v1/status) [d](#nowhere)";
    expect(linkProblems("", page, sourceOf)).toEqual([
      '/docs/nope: no docs page "nope"',
      '/docs/webhooks/verify#example-3: no heading #example-3 on "webhooks/verify"',
      "/api/v1/status: no such public document",
      '#nowhere: no heading #nowhere on ""',
    ]);
  });

  it("reports a relative link: docs links are absolute", () => {
    expect(linkProblems("", '[a](errors) [b](../webhooks) <Link href="verify">c</Link>', sourceOf)).toEqual([
      "errors: a relative link; docs links are absolute, /docs/…",
      "../webhooks: a relative link; docs links are absolute, /docs/…",
      "verify: a relative link; docs links are absolute, /docs/…",
    ]);
  });

  it("reports a root link outside /docs, /api and /llms that is not a known app page", () => {
    expect(linkProblems("", "[a](/o/acme/settings) [b](/login) [c](/pricing)", sourceOf)).toEqual([
      "/o/acme/settings: not a docs page, a public document or a known app page",
      "/pricing: not a docs page, a public document or a known app page",
    ]);
  });

  it("checks the target of a reference definition", () => {
    expect(linkProblems("", "[a][r]\n\n[r]: /docs/nope\n", sourceOf)).toEqual(['/docs/nope: no docs page "nope"']);
  });
});
