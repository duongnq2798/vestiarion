import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/actions/walrus-records", () => ({ setWalrusRecordsAction: vi.fn() }));

import { WalrusRecordLinks } from "@/components/WalrusRecordLinks";
import WalrusRecordsPanel, { walrusRecordsSentence } from "@/components/WalrusRecordsPanel";
import { walrusRecordsViewOf } from "@/lib/walrus/read";

/**
 * Where bill records on Walrus show (docs/superpowers/specs/2026-12-04-walrus-records-design.md WR4, WR7): the line that
 * links a bill's invoice record and payout receipt, the view the public pages build from a database function's answer,
 * and the Settings section that says what becomes public before an owner turns it on.
 */

const INVOICE_BLOB = "M4hsZGQ1oCktdzegB6HnI6Mi28S2nqOPHxK-W7_4BUk";
const RECEIPT_BLOB = "R4hsZGQ1oCktdzegB6HnI6Mi28S2nqOPHxK-W7_4BUk";
const DIGEST = "8xTq1d3P7kSxZbM5eYQhW2RtNv4uJcLmA9gHfKpE6oD";
const TX = `0x${"1f".repeat(32)}`;

describe("walrusRecordsViewOf", () => {
  it("keeps the stored records a function answers, and nothing malformed", () => {
    expect(
      walrusRecordsViewOf({
        network: "testnet",
        invoice: { blobId: INVOICE_BLOB, suiDigest: DIGEST, storedAt: "2026-12-05T10:00:00Z" },
        receipt: { blobId: RECEIPT_BLOB, suiDigest: DIGEST, storedAt: "2026-12-05T10:01:00Z", txHash: TX },
      })
    ).toEqual({
      network: "testnet",
      // A record that names no network (before 0152) is on the bill's.
      invoice: { blobId: INVOICE_BLOB, suiDigest: DIGEST, storedAt: "2026-12-05T10:00:00Z", network: "testnet" },
      receipt: { blobId: RECEIPT_BLOB, suiDigest: DIGEST, storedAt: "2026-12-05T10:01:00Z", network: "testnet", txHash: TX },
    });
    expect(
      walrusRecordsViewOf({
        network: "testnet",
        invoice: { blobId: INVOICE_BLOB, suiDigest: DIGEST, storedAt: "", network: "testnet" },
        receipt: { blobId: RECEIPT_BLOB, suiDigest: DIGEST, storedAt: "", network: "mainnet", txHash: TX },
      })?.receipt?.network
    ).toBe("mainnet");
    expect(walrusRecordsViewOf({ network: "devnet", invoice: { blobId: INVOICE_BLOB, suiDigest: DIGEST, network: "devnet" }, receipt: null })).toMatchObject({
      network: "testnet",
      invoice: { network: "testnet" },
    });
    expect(walrusRecordsViewOf({ invoice: { blobId: "javascript:alert(1)", suiDigest: DIGEST }, receipt: null })).toBeNull();
    expect(walrusRecordsViewOf(null)).toBeNull();
  });
});

describe("WalrusRecordLinks", () => {
  it("links each stored record to the aggregator and its Sui transaction, in a new tab", () => {
    const html = renderToStaticMarkup(
      <WalrusRecordLinks
        records={{
          network: "testnet",
          invoice: { blobId: INVOICE_BLOB, suiDigest: DIGEST, storedAt: "" },
          receipt: { blobId: RECEIPT_BLOB, suiDigest: DIGEST, storedAt: "", txHash: TX },
        }}
      />
    );
    expect(html).toContain("Stored on Walrus");
    expect(html).toContain(`href="https://aggregator.walrus-testnet.walrus.space/v1/blobs/${INVOICE_BLOB}"`);
    expect(html).toContain(`href="https://aggregator.walrus-testnet.walrus.space/v1/blobs/${RECEIPT_BLOB}"`);
    expect(html).toContain(`href="https://suiscan.xyz/testnet/tx/${DIGEST}"`);
    expect(html).toContain(">Invoice record<");
    expect(html).toContain(">Payout receipt<");
    expect(html.match(/rel="noopener noreferrer"/g)).toHaveLength(4);
  });

  it("shows the invoice record alone before the bill is paid, and nothing when neither is stored", () => {
    const one = renderToStaticMarkup(<WalrusRecordLinks records={{ network: "testnet", invoice: { blobId: INVOICE_BLOB, suiDigest: DIGEST, storedAt: "" }, receipt: null }} />);
    expect(one).toContain(">Invoice record<");
    expect(one).not.toContain("Payout receipt");
    expect(renderToStaticMarkup(<WalrusRecordLinks records={{ network: "testnet", invoice: null, receipt: null }} />)).toBe("");
  });

  it("links each record on the network it was stored on, for a bill added on testnet and paid after the move to mainnet", () => {
    const html = renderToStaticMarkup(
      <WalrusRecordLinks
        records={{
          network: "testnet",
          invoice: { blobId: INVOICE_BLOB, suiDigest: DIGEST, storedAt: "", network: "testnet" },
          receipt: { blobId: RECEIPT_BLOB, suiDigest: DIGEST, storedAt: "", network: "mainnet", txHash: `0x${"1f".repeat(32)}` },
        }}
      />
    );
    expect(html).toContain(`href="https://aggregator.walrus-testnet.walrus.space/v1/blobs/${INVOICE_BLOB}"`);
    expect(html).toContain(`href="https://aggregator.walrus-mainnet.walrus.space/v1/blobs/${RECEIPT_BLOB}"`);
    expect(html).toContain(`href="https://suiscan.xyz/mainnet/tx/${DIGEST}"`);
  });
});

describe("WalrusRecordsPanel (WR4)", () => {
  it("says what becomes public, and offers the switch to an owner where the deployment is set up", () => {
    const html = renderToStaticMarkup(<WalrusRecordsPanel orgSlug="pinecrest" status={{ on: false, since: null, ready: true }} available canChange />);
    expect(html).toContain("Bill records on Walrus");
    expect(html).toContain("Off: no bill records are stored on Walrus.");
    expect(html).toContain("never the document itself");
    expect(html).toContain("public to anyone who has its link");
    expect(html).toContain("Records on Walrus");
  });

  it("offers nothing without the deployment's publication, before the migration, or to a member who is not an owner", () => {
    expect(renderToStaticMarkup(<WalrusRecordsPanel orgSlug="p" status={{ on: false, since: null, ready: true }} available={false} canChange />)).toContain(
      "Not set up on this deployment."
    );
    expect(renderToStaticMarkup(<WalrusRecordsPanel orgSlug="p" status={{ on: false, since: null, ready: false }} available canChange />)).toContain(
      "Not available in this workspace yet."
    );
    expect(renderToStaticMarkup(<WalrusRecordsPanel orgSlug="p" status={{ on: true, since: "2026-12-04T08:00:00Z", ready: true }} available canChange={false} />)).toContain(
      "An owner of this workspace can change it."
    );
  });

  it("says since when records are on", () => {
    expect(walrusRecordsSentence(true, "2026-12-04T08:00:00Z")).toBe("On since 2026-12-04: each bill added gets an invoice record on Walrus, and a receipt once it is paid.");
  });
});
