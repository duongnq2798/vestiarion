# Bill records on Walrus (2026-12-04)

## Why

A paid bill is a record two parties care about: the business that paid and the payee who was paid. Today both read it
from Vestiarion: the bill page, the shared receipt (`/receipt/[token]`) and the payee link (`/payee/[token]`). The Arc
transaction proves the money moved, but not what it was for. If Vestiarion were gone, the payee would have a transfer and
no bill to match it against.

Walrus stores content addressed by its own hash, and Morse (a headless CMS on Sui and Walrus) keeps an on-chain index of
what a publisher stored. Writing each bill's record there gives both sides one copy that neither of them, nor Vestiarion,
can change afterwards, and that either can read without an account.

## What

**WR1. Two records per bill, both JSON.** Vestiarion never keeps an invoice's file: it reads it, keeps its SHA-256 and
drops it (`src/lib/invoice-document/provenance.ts`). The records keep that promise. They hold what the bill row and the
payment already hold, and the document's hash, never the document.

- **Invoice record** (`vestiarion.invoice-record/v1`), written once the bill is added: the bill's id, the workspace's
  name, the payee's name, the vendor's invoice number, amount, currency, due date, the document's kind and SHA-256 when it
  was read from one, the network the workspace pays on, and when it was recorded. Anyone holding the PDF can hash it and
  compare.
- **Payout receipt** (`vestiarion.payout-receipt/v1`), written once the payout is confirmed: the bill's id, the invoice
  record's Walrus blob id, the amount and token paid, the payee's address, the chain, the Arc transaction hash and its
  explorer link, when it was paid, and when it was recorded.

The receipt names the invoice record's blob id, so one link leads to both. Keys are written in a fixed order and the
JSON is the same bytes for the same facts, so a record can be rebuilt and compared.

**WR2. Written through Morse.** One Morse publication per deployment, with two collections in blob mode, `invoices`
and `receipts`. Each record is one entry, published directly (unencrypted entries go straight to `public_head`). The
entry is named by the bill's id (invoice record) or by the payment's id (receipt). The SDK
(`@arcadiasystems/morse-sdk` 0.11, with the exact `@mysten/sui`, `@mysten/walrus` and `@mysten/seal` versions it pins)
uploads the bytes and adds the entry in two Sui transactions, and returns the Walrus blob id, the blob's Sui object id,
the entry id and the transaction digest.

**WR3. Off unless the deployment is set up.** `walrusSettingsFromEnv()` reads:

- `MORSE_PRIVATE_KEY`: the Sui key (`suiprivkey1...`) that holds the publication's PublisherCap and pays SUI gas and
  WAL storage.
- `MORSE_PUBLICATION_ID`, `MORSE_PUBLISHER_CAP_ID`: made once with the `morse` CLI.
- `MORSE_NETWORK`: `testnet` only for now. Mainnet storage costs real SUI and WAL and is refused until it is chosen.
- `MORSE_EPOCHS`: how many Walrus epochs to keep each blob, 1 to 53, default 53 (on testnet an epoch is about a day).

Without all three values, nothing is written and no Walrus line is shown. The key is never logged.

**WR4. Off unless the workspace turns it on.** Everything on Walrus is public for as long as it is stored. A blob is
addressed by its own hash, so it cannot be changed; Morse takes only deletable blobs, so the deployment's key could
delete one before it expires, and Vestiarion never does. A workspace turns records on in Settings (`approval_policies.walrus_records`, default off), where the
panel says plainly what becomes public: the payee's name and address, the amounts, the invoice number and the
transaction. Only bills added and payouts confirmed after it was turned on are written.

**WR5. One row per record.** Migration 0151 adds `walrus_records`: the workspace, the bill, the payment (receipts
only), the kind (`invoice` or `receipt`), the status (`pending`, `stored` or `failed`), the blob id, the blob's object id,
the Morse entry id, the Sui digest, the network, the number of attempts, the last error, and when it was stored. A unique
key on the workspace, kind and subject (the bill for an invoice record, the payment for a receipt) is the claim: a run
inserts a `pending` row before it uploads, so two runs never write the same record twice. A `pending` row older than ten
minutes can be taken again; a `failed` row is tried again up to three times. Members can read their workspace's rows;
only the server writes them.

**WR6. One sweep writes them.** `storeWalrusRecords()` runs for the workspace in scope:

- from the agent's cycle, beside the payment notices stage;
- right after a person adds a bill or pays one, through `after()`, like `sendNoticesSoon`.

It writes the invoice records the workspace owes (payable bills added since it turned records on), then the receipts
(confirmed payments on Arc, with a 0x transaction hash, for those bills). A receipt waits for its invoice record, and
writes it first when it is missing. A sandbox writes none. A run writes at most a few records, newest first, so a slow
Walrus never holds a cycle up. Each stored record adds a best-effort ledger entry, `walrus_record_stored`, with the blob
id and digest, so the evidence export carries it too.

**WR7. Both sides can see it.** The bill page, the shared receipt and the payee link show a "Stored on Walrus" line once
a record is stored: the invoice record and the receipt, each linking to the blob on the Walrus aggregator
(`https://aggregator.walrus-testnet.walrus.space/v1/blobs/<blobId>`) and to its Sui transaction. The public pages read
the rows through a security-definer function keyed by their token, like the receipt itself.

**WR8. Docs.** A guide page explains what is written, what becomes public, how to turn it on and how to check a record
by hand. `.env.example`, `ARCHITECTURE.md` and `CHANGELOG.md` are updated in the same change.

## Not now

- The invoice file itself: kept off Walrus, as it is kept out of Vestiarion.
- Encrypted records: Morse publishes only unencrypted entries; Seal-encrypted ones stay drafts.
- Mainnet storage, receivables, milestones, and payouts to other chains.

## Plan

1. `src/lib/walrus/`: settings, record builders, links, the Morse writer behind an injected factory. Tests.
2. Migration 0151 (`walrus_records`, `approval_policies.walrus_records`, the two token functions). The partner runs it.
3. The sweep, its cycle stage and the `after()` hooks. Tests.
4. Settings panel, bill page line, receipt and payee page lines.
5. Guide, `.env.example`, `ARCHITECTURE.md`, `CHANGELOG.md`.
6. A live run on a test workspace: a bill added, paid on Arc testnet, both records read back from the aggregator.
