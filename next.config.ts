import createMDX from "@next/mdx";
import type { NextConfig } from "next";
import { legacyRedirects } from "./src/lib/auth/org-paths";
import { cspHeaders } from "./src/lib/security/csp";

const nextConfig: NextConfig = {
  // An invoice document of up to 4 MB is read through a Server Action
  // (src/app/actions/invoice-document.ts), with room for the multipart
  // overhead. The action refuses a larger file itself.
  experimental: {
    serverActions: {
      bodySizeLimit: "5mb",
    },
  },
  // The guides' walkthrough videos (public/docs/videos/) are served as public
  // files and read by no server code. The screenshot sizes' file reads name
  // public/docs/guides/ only (src/lib/docs/screenshots.ts), so the docs routes
  // trace just those PNGs; this keeps the MP4s out should a read ever reach
  // further.
  outputFileTracingExcludes: {
    "/*": ["public/docs/videos/**"],
  },
  // unpdf is loaded from node_modules rather than bundled, so each function
  // that reads a PDF carries the package itself: the cycle parses a vendor's
  // document in a worker thread whose script imports it by name
  // (src/lib/invoice-document/pdf-worker.ts, document checks DK3).
  // The Morse SDK and Walrus's client are loaded from node_modules too: ESM-only, and the Walrus client reads its WASM
  // encoder from its own package at run time, which a bundle would leave behind (src/lib/walrus/morse.ts).
  serverExternalPackages: ["unpdf", "@arcadiasystems/morse-sdk", "@mysten/walrus", "@mysten/walrus-wasm"],
  async redirects() {
    return legacyRedirects();
  },
  // Each docs page's Markdown view, `/docs.md` and `/docs/<slug>.md`, is served
  // by src/app/docs-md: the App Router has no suffix on a catch-all segment.
  // An array is applied after the pages, so a real page always wins; no docs
  // slug has a dot, and a `.md` that is not a page answers 404 from the route.
  // The route sends `X-Robots-Tag: noindex` itself; this covers the 404 Next
  // answers for a `/docs-md/…` path that is not a page, before the route runs.
  //
  // `/tools/:path*` is the standalone ledger verifier (audit-export fix
  // round 2): served as a download rather than run inline in the browser
  // tab someone reached it from, and not sniffed into running as anything
  // other than the plain script it is.
  async headers() {
    return [
      {
        // The Content Security Policy (CSP enforce design CE1-CE3): enforced in a production build but for form-action,
        // report-only beside it, and all of it report-only in development and for the docs screenshot pages. Browsers
        // report to /api/csp-report.
        source: "/:path*",
        headers: cspHeaders(),
      },
      { source: "/docs-md/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
      {
        // The Chrome extension's consent page (invoice capture design C13): never inside another site's frame, where a
        // click on Allow could be borrowed, and its address, which carries the request, never sent on as a referrer.
        source: "/extension/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "Referrer-Policy", value: "same-origin" },
        ],
      },
      {
        source: "/tools/:path*",
        headers: [
          { key: "Content-Disposition", value: "attachment" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
      {
        // The SDK's tarballs (TypeScript SDK design R2): fetched by npm, downloaded by a person, never run in a tab.
        source: "/sdk/:path*",
        headers: [
          { key: "Content-Disposition", value: "attachment" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
      {
        // The CLI's tarballs, the same way: the file npm publishes, also installable from here.
        source: "/cli/:path*",
        headers: [
          { key: "Content-Disposition", value: "attachment" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
      {
        // The n8n node package's tarballs, the same way (n8n node N10).
        source: "/n8n/:path*",
        headers: [
          { key: "Content-Disposition", value: "attachment" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
      {
        // The Postman collections and environment (scripts/lib/postman.ts): keyless JSON that Postman imports by its
        // URL, from the desktop app or the browser, so any origin may read it.
        source: "/postman/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      { source: "/docs.md", destination: "/docs-md" },
      { source: "/docs/:path+\\.md", destination: "/docs-md/:path+" },
    ];
  },
};

// The docs' MDX in `content/docs` is imported by the /docs pages, not routed,
// so `pageExtensions` stays the default. Plugins are named by string, the
// form Turbopack can pass to its MDX loader: remark-gfm for tables. Code is
// highlighted by the `pre` component in mdx-components.tsx, not a plugin.
const withMDX = createMDX({
  options: {
    remarkPlugins: ["remark-gfm"],
  },
});

export default withMDX(nextConfig);
