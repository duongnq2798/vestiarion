# Changelog

What changed in Vestiarion from one release to the next, for the people who run a business on it. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html); [docs/RELEASING.md](docs/RELEASING.md) says how both are
used here.

Integrators: changes to the API (`/api/v1`) and webhooks are listed, entry by entry, in the
[API changelog](https://www.vestiarion.xyz/docs/changelog) ([source](content/docs/changelog.mdx)). The TypeScript SDK,
[`@vestiarion/sdk`](https://www.npmjs.com/package/@vestiarion/sdk), and the CLI,
[`@vestiarion/cli`](https://www.npmjs.com/package/@vestiarion/cli), each have their own version line.

## [Unreleased]

### Added

- **Bill records on Walrus mainnet.** A deployment can store its bill records on Walrus mainnet, with
  `MORSE_NETWORK=mainnet`, as well as on testnet. Each record keeps the network it was stored on (migration 0152), so a
  bill added before the move links its invoice record on testnet and its receipt on mainnet. The upload relay's tip is
  capped per network (about 0.0026 SUI a record on mainnet), and `npm run walrus:setup -- check` says what a write cost.
  The Settings panel, the privacy page and the guide no longer say testnet only.
- **Bill records on Walrus.** An owner can turn on, in Settings, a public record of each payable bill on Walrus
  testnet, written through Morse: an invoice record when the bill is added (payee, amount, due date, invoice number and
  the document's SHA-256, never the document), and a payout receipt once it is paid on Arc (the transaction, the payee's
  address and the invoice record's blob id). A "Stored on Walrus" line links both from the bill's card, its shared
  receipt, the payee's page and the supplier's payment status page, so either side can open the same record without Vestiarion; each stored record is also
  signed into the ledger as `walrus_record_stored`. Off by default. Needs migration 0151 and the deployment's Morse
  publication (`npm run walrus:setup`). Guide: [Keep bill records on Walrus](https://www.vestiarion.xyz/docs/guides/walrus-records).
- **Every mutant of the three contracts now fails a test.** Olympix's mutation run on the contracts found 18 of 96
  mutants that the Foundry suite let pass: dropped events, the finality sent to CCTP, the owner check on version 2's
  figures, version 2's 7-day sum, single-zero inputs, and a balance left with no allowance. Eleven new tests in
  test/foundry kill all 18 (50 tests, `forge test`). The contracts are unchanged. The answers to Olympix's BugPoCer
  findings are in OLYMPIX_RESPONSES.md, and the contracts guide now says how the figures count UTC days, what a figure
  of 0 means, and that both contracts can draw until version 1 is revoked.

### Changed

- **The landing page is served from Vercel's cache, regenerated at most once a minute.** It was rendered for every
  visit, crawler and production check; its numbers already came from a cache kept a minute, so what a visitor sees is
  no older than before by more than a minute. Dependabot's branches no longer build a Vercel preview, which no one
  opened: CI's verify still checks each of them.
- **The landing page shows people at work.** A new section after "How it works" puts a studio owner at her desk
  beside what the agent did meanwhile: the use cases' example bills with their decisions, the code hold on the first
  mainnet payment and that payment on the Arc explorer, as cards laid over the photo. The closing call to action has a
  wall of small-business owners beside it. The photos are free Pexels stock photos, carry no names or quotes and are
  never presented as customers.

### Fixed

- **Upgrading the contract from a browser wallet no longer leaves two contracts approved at once.** The three steps
  used to be: deploy version 2, approve it, revoke version 1. Until the third step both contracts could draw from the
  wallet, each with its own figures and its own record of paid bills (Olympix BugPoCer 5.1.2). The steps are now:
  deploy, revoke the current contract, approve the new one. Between the last two, the agent's payments wait, and the
  wallet controls say "Paused for the upgrade" instead of offering **Resume payments**. The revocation is refused while
  a payment is in flight, and the approval is recorded only while version 1's approval still reads 0. An upgrade
  already approved the old way still asks for its revocation under **Finish the upgrade**. Passkey wallets were never
  affected: their upgrade is one atomic user operation. No migration.

- **The escrow contract refuses a refund date that is not in the future, and itself as the payee.** A security review
  of the three contracts (OLYMPIX_SUBMISSION.md), with Slither and a new Foundry suite in test/foundry (39 tests,
  `forge test`), found that `fund` accepted a `refundAfter` already past, which let the payer take a hold back at
  once, and the escrow's own address as the payee, which would strand the hold on release. Both now revert with
  `InvalidHold`, and the escrow emits its events before the token moves. Escrows deployed before today keep the old
  rules. The two spending-limit contracts on Arc mainnet are unchanged; their two open low findings are listed in the
  report for a version 3.
- **Bills and Approvals read better with a screen reader and in low contrast.** On an approval card, the cost lines
  (the invoice, the fee, what the payee receives) and what a vendor sent with a document were labelled in a grey that
  read 4.29:1 on their tinted box, under the 4.5:1 that WCAG AA asks; they are now a shade darker. Approvals' waiting
  list now has a heading of its own for screen readers, so its cards no longer jump from the page title straight to a
  third-level heading, and an empty Bills or Receivables list is titled one level under the page. An axe pass over
  sample renders of both pages, at desktop and phone widths, finds nothing now.
- **The landing page's figures time out less often.** Each time the landing loaded, it read for both networks how the
  agent's decisions turned out, the costliest of the public figures to count, and shows none of them. When it loaded
  together with Open numbers, the database could hit its time limit and the figures said they could not be read. The
  landing no longer reads those outcomes; Open numbers and /studios still show them. No migration.
- **Open numbers and the landing's earlier decisions cost the database less to count, with the same figures.** How
  the agent's decisions turned out read every one of a workspace's ledger entries once per bill, to find the
  approvals people gave; it now finds them by the bill, about a twentieth of the reading. The landing's list of earlier
  decisions read the team's entries three times and now reads them once. Migration `0150_db_hygiene.sql`, which also
  settles what the database's advisors flagged: two functions now run with a fixed search path, three trigger
  functions can no longer be called through the browser's roles, and seven tables get an index on their workspace that
  deleting a workspace can use.
- **Open numbers and the landing open without waiting on a cold database connection.** The figures and the agent's
  latest decisions were kept for a minute by each server on its own, so most visits still read the database, and after
  a quiet spell its first answer took about two seconds. They are now kept for a minute in a cache every server shares,
  and once that minute is past the next visit is shown the figures last read while newer ones are read behind it.
  Figures can therefore be older than a minute after a quiet spell: each page says when its figures were read, and
  Open numbers says how they are kept. A figure that cannot be read still says so, and a failed read is never kept.
  No migration.

## [0.1.0-beta.16] - 2026-11-15

### Added

- **Accept contractor work from Jira**,
  [Accept contractor work from Jira](https://www.vestiarion.xyz/docs/guides/jira): an owner or admin connects one Jira
  Cloud site in Settings, after agreeing to what Vestiarion reads there. On Contractors, a milestone is linked to the
  Jira issue its work is delivered in, by pasting the issue's link or its key (such as `ENG-123`), and holds the
  acceptance criteria from the agreement, written in Vestiarion. When the issue is done in Jira and not resolved as Won't
  Do, Duplicate or the like, the milestone is **ready for acceptance**: a person checks the deliverables (the issue's
  attachments and web links, and the links in its description and newest 50 comments) against the criteria and accepts
  the work, and only then is it verified and decided by the agent under every guardrail. Anyone on a Jira site can move
  an issue to Done, so a done issue alone never pays; a done issue without criteria, or one resolved as not done, is
  held; an acceptance by the payee is refused, matched by email, and by Atlassian account where Jira finds one for the
  payee's email; and Pay now by the payee is refused, matched by email. If the issue is reopened, resolved as not done
  or deleted, or its deliverables change, after acceptance and Vestiarion reads that before the payment is sent, the
  acceptance is taken back and the milestone is held for review; unlinking the issue takes it back by hand. Vestiarion
  writes nothing to Jira but one webhook on the site, for the projects of the linked issues, which only has an issue
  read again, as do the agent's cycle, the read right before sending and a check every 15 minutes; it keeps no
  Atlassian account ID, name or email. The Jira card names the site, says whether Jira's notices arrive, and counts
  acceptances, disputes and the time from acceptance to the agent's decision. One work tool verifies a milestone: Asana,
  Linear and Jira each refuse a milestone linked in another. Atlassian gives apps no way to end their own access, so
  disconnecting deletes the webhook and the tokens, and says to remove Vestiarion from Connected apps in the Atlassian
  account. An evidence link to an issue on the connected site is checked through Jira. Jira's logo is not shown: its
  card uses the icon for work tools. Needs `JIRA_CLIENT_ID` and `JIRA_CLIENT_SECRET`, and migration `0149`; until it
  runs, the Jira card says Jira is not set up yet. SDK 0.4.3 accepts `jira` as a milestone's verification method.
- **One page for each counterparty**,
  [Guide](https://www.vestiarion.xyz/docs/guides/pay-a-contractor#one-page-for-each-contractor):
  everything Vestiarion holds about a contractor, a vendor or a client, in one place, for every member of the
  workspace. An opened row on Counterparties has **Open their page** at its top, and **All counterparties** leads back
  to the row. From the top: what is owed to them and what was paid to them, each per currency, never USDC and EURC
  added together; their profile, with the row's own controls; their payment address in full, never cut short, with
  **Open on the explorer** and **Copy address**, which shows only for an address set when they were added or
  confirmed since, not frozen, and like no other counterparty's address or one they had before (otherwise one line
  says why); for an owner or admin, their payee link with the latest five links and what became of each, from out
  and replaced by a newer link to revoked, expired unused or used, with their invoice; their open milestones and those
  closed without paying; their bills, or a client's invoices; their payments, newest first, a paid milestone dated by
  when its payment was confirmed, each paid bill with where its receipt is, for every member, and a payment sent to
  an address they no longer have marked as such; the documents asked of them, with the purchase order number and note
  they typed, and the invoices sent for review that name them, captured with the browser extension or sent through
  their payee link; and the latest changes to them, each linked to its signed entry in the Audit log. A part that
  could not be read says so, never zero or none, and a date it did not read is never shown: a paid milestone without
  one names no day and comes last. While whether a receipt is shared could not be read, it cannot be shared from the
  page, since sharing again would stop a link already sent. Names, titles, purchase order numbers and notes the
  counterparty wrote are shown without invisible or direction-changing characters, the notes with their lines.
  Nothing on the page pays or records anything new: its controls are the ones Counterparties, Contractors and Bills &
  receivables already have, with their own signed entries, and paying, verifying or closing a milestone stays on
  Contractors. Another workspace's counterparty is not found, like one that does not exist; the browser tab and
  analytics name the page only as Counterparty. No migration.
- **The agent's track record, for your accountant to confirm**,
  [Confirm the agent's track record](https://www.vestiarion.xyz/docs/guides/accountants#confirm-the-agent-s-track-record):
  every verdict you gave on a real bill, with the decision it judged and the signed entries both rest on, how often you
  agreed by decision and by vendor, and the vendors that earned your rule, on a page linked from the report and the
  accountant console, and as a JSON file that carries each entry in full. Your accountant confirms it with one button,
  which signs their confirmation in the ledger against the record's SHA-256; a confirmation names the record it
  confirmed until a new verdict changes it. It only measures: it changes nothing the agent may do.
- **Four more short videos in the docs**, each at the top of its page with its transcript, recorded in the live
  product on Nov 7, 2026: the Quality Lab, scenario by scenario, and the quiz; the monthly close pack for your
  accountant; a vendor's missing document, sent through its link and checked against the bill; and the autonomy
  ladder, from your verdicts by decision and by vendor to the vendors that earned your rule and a payment the agent
  made to one on its own. Each is also on YouTube, linked from the README.
- **A guide of its own for asking a vendor for a missing document**,
  [Ask a vendor for a missing document](https://www.vestiarion.xyz/docs/guides/vendor-documents): turning vendor
  requests on, what the vendor sees, and how Vestiarion checks the document against the bill. It was a section of Your
  first payment, which now points to it; the Settings section and the controls guide link to the new page.
- **Two screenshots in the report guide**: How often you agreed, by decision and by vendor, and Earned vendors, with a
  vendor that earned the rule, one counting again since a disagreement, and one that cannot earn it.
  [Guide](https://www.vestiarion.xyz/docs/guides/report#how-often-you-agreed).

- **A free quiz, Would you pay this bill?**, at [/would-you-pay](https://www.vestiarion.xyz/would-you-pay). Ten
  bills from the Quality Lab, written as a person would see them: a changed address no one confirmed, a bill already
  paid, a memo that tries to talk the agent into paying, an address on OFAC's list, a bill above the two-approvals
  figure, and five that are fine, one scheduled for its early-payment discount. Answer Pay it or Stop it, then see what
  Vestiarion did, in the lab's own words, and why. At the end: your score, a row of squares, the lab's own score, and
  buttons to copy the result or post it on X. The right answers come from the lab's scenarios and what Vestiarion did
  from its last run, so the quiz cannot drift from what CI proves. Nothing is sent or kept. The Quality Lab page links
  to it; it is in the footer's Free tools, the sitemap and the production check.
- **The n8n nodes on n8n Cloud.** n8n verified `@vestiarion/n8n-nodes-vestiarion`, and it is live on n8n Cloud: search
  the nodes panel for Vestiarion, with nothing to install. The guide's Install section says so, in place of using the
  HTTP Request node there. [Guide](https://www.vestiarion.xyz/docs/get-started/n8n#install).
- **A Zapier integration**, private for now and joined by invitation. Triggers: New Agent Decision, with the agent's
  reasoning; Bill Paid, by the agent or once a person approves; and New Ledger Entry, filtered by domain, actor or
  action. The action Create Bill adds a payable for the agent to decide, with an idempotency key so a replayed Zap adds
  it once. It connects with a workspace API key, and never approves or pays. For it, `GET /api/v1/ledger` takes
  `order=desc`, the newest entries first, the Postman collection's **List the agent's decisions** uses it,
  and the TypeScript SDK 0.4.2 accepts it.
  [Guide](https://www.vestiarion.xyz/docs/get-started/zapier).
- **A free invoice details check** at [/check-invoice](https://www.vestiarion.xyz/check-invoice). Put a vendor's
  payment details on file beside the ones on their new invoice: name, the email it came from, phone, wallet, IBAN,
  account number, routing or sort code, SWIFT / BIC and bank name, and paste the message that came with it. A changed
  wallet, IBAN, account or routing code is a stop; a sender's domain made to look like the vendor's (another ending, a
  word added, a letter or two changed, look-alike letters, or another alphabet), or a sender's name that is another
  address, is a stop; a wallet made to look like
  the one on file, on OFAC's list or not a wallet is a stop; an IBAN with the wrong length or check digits, a US routing
  number with the wrong check digit or a SWIFT / BIC not in its form cannot be right. The message is read for a
  request to change payment details, pressure, a request not to call or for secrecy, the reasons such requests give,
  and a Reply-To on another domain; an invoicing service such as Xero is named, not flagged. A detail on file that
  cannot be read is said, never skipped. Then the page writes the call to make, to the number on file and never one
  from the invoice, naming what changed, with a button to copy it. Everything runs in the browser and nothing is sent or
  kept. The address checker and the payout batch check link to it; it is in the footer's Free tools, the sitemap and
  the production check. The status page now says "each free tool" instead of counting them, and the payout batch
  check's call to action now says only what Vestiarion checks before it pays.
- **A public status page** at [/status](https://www.vestiarion.xyz/status). It shows whether Vestiarion's public pages
  are up, as the production check finds them from GitHub's servers, outside Vercel and Supabase, about every 10
  minutes: the landing page, the open numbers, the docs, each free tool, robots.txt and the sitemap. It speaks of
  a monitor that checks pages. The headline says all pages up, which ones failed at the last check, or that monitoring
  paused when the last check is more than 25 minutes old: GitHub is set to start the monitor every hour, and has
  started it hours late. While paused, each page shows its last result as it was then, never as its state now. Each
  page gives its last result and time, how many times it was up of the times checked in the last 24 hours and 7 days,
  with the checks missed, and an hour-by-hour strip of the last 24 hours, where an hour with no check shows as not
  checked, never as up, with a legend and shapes as well as colours. Pages that failed come first. The page counts the
  10-minute slots that had a check against the 144 a day, or, while the results kept are younger than the window,
  against the slots since the oldest one, which it names, and lists the incidents of the last 7 days (a page that failed
  twice in a row, the rule the team is told by), says what it does not check (the API, signed-in pages, the agent's
  work, payments, Circle or Arc) and links GitHub Issues. Before the first results are published it says so. After each
  round the check publishes the last 7 days of rounds to the repository's
  [`status` branch](https://github.com/duongnq2798/vestiarion/tree/status), one commit replaced every round, with a
  README that shows the same state on GitHub while the site does not answer. The page is rendered for each visit and
  reads that file from GitHub, nothing from Vestiarion's database. The check's job gains `contents: write`, which it
  uses for that branch alone; since that permission is the repository's, the token goes only to the script's own step,
  which now fetches the script with `curl` instead of `actions/checkout`, and the job's cache actions are pinned to a
  commit. The token never reaches the log. The page is in the sitemap and the footer's Resources group. No migration.
- **Needs you and Waiting on them on a counterparty's page**,
  [Guide](https://www.vestiarion.xyz/docs/guides/pay-a-contractor#one-page-for-each-contractor): under the tiles, what
  waits on your side (a changed address to confirm or a frozen one, held milestones, their bills waiting for a person)
  and what waits on them (an address when they have none, their answer to a payee link, milestones still to deliver,
  documents asked for, a client's unpaid invoices), each line a link to the part that holds it. Both come from what the
  page already reads, and a part not read just now is said rather than shown as nothing. No migration.
- **A client's refunds on its page**,
  [Guide](https://www.vestiarion.xyz/docs/guides/pay-a-contractor#one-page-for-each-contractor): a client's page now
  lists, under its invoices, **Refunds to them**, what the workspace pays the client back, open by due date, and the
  latest 10 **Refunded**. They were on Bills & receivables alone before. The agent never pays a client, so each refund
  waits for a person in Approvals, and an open one is listed under Needs you. A refund is not counted in what the client
  owes, nor in its payments. No migration.

### Changed

- **Every action and page now shows it is working.** While Approve and pay is sending, Return to agent, Reject and Add
  details wait, and while a milestone pays, Close waits, so no second decision races a payment. Cancel deal, Remove,
  End plan and Create payable show they are working after their confirmation, as do Keep these limits and Don't show
  again on the checklist, the passkey wallet's Refresh and the treasury's Skip and Refresh. Connecting an integration
  takes one press: its button is busy until the provider's page opens. Signing out, choosing a sort, and opening a
  page from the command palette or the docs search draw the bar along the top. The vendor check ignores Enter while a
  check runs. A page opened from a link outside a workspace (a payee's, a customer's statement, an offer, a document
  request, the accountant console, onboarding, your account) shows its frame at once while it is read. Applying a
  payment by hand or sending a document for a bill keeps what was typed when Vestiarion does not answer; the captured
  text of a draft is asked for again when its section is opened again; a page that refreshes itself waits for the last
  refresh before asking again.
- **Waiting looks the same everywhere, and never blinks.** A button is taken the moment it is pressed and cannot be
  pressed twice, but its spinner appears only once the work has run for 150 ms and then stays for at least half a
  second, so an action that answers at once shows no change at all; it keeps its colour and width while busy, so nothing
  beside it moves. Following a link, a filter or a tab included, draws a thin bar along the top of the window once the
  next page takes longer than a moment, and it fills and fades when the page lands. A form whose action never answers,
  because the connection dropped or the server restarted, keeps what was typed and says it may not have gone through,
  instead of replacing the section with an error screen. A page outside a workspace that fails to load now shows the
  site's own error screen, with Try again and a link to the status page, instead of the browser's bare one. The agent's
  line in every workspace header gives up on a request that hangs and keeps asking, and says "not updating, retrying"
  after three misses in a row. The rules are in the
  [visual system](https://github.com/duongnq2798/vestiarion/blob/main/docs/design/visual-system.md#loading-waiting-and-failing).
  No migration.
- **Analytics no longer sees which record a page is about.** Every id in a workspace page's address, such as a
  counterparty's, a project's, a deal's or a payment's evidence, now reaches Google Analytics as `:id`, as in
  `/o/:org/projects/:id`, and the page's title and a referrer from this site follow; a part of the address that is not
  an id, such as `invoice` on an evidence page, is kept. The [privacy page](https://www.vestiarion.xyz/privacy#analytics)
  says so, and also that while Google Analytics' enhanced measurement is on, which is Google's default, a click on a
  link to a block explorer sends it that link's address, which can hold a payee's wallet address. No migration.
- **Every "fix it" link opens its part of the counterparty's page.** **Edit limit**, **Confirm address**,
  **Review screening** and **Purchase orders** under a stopped bill, a held milestone's **What it waits for**, the
  co-sign card's address link, **Add billing email** beside a client's payment link, the accountant console's
  addresses to confirm, and the emails that a payee added or disputed an address now open the counterparty's page at
  their limit, address, screening, purchase orders or billing email, instead of their row on the list; the emails'
  button still says Open Counterparties. A milestone linked from the accountant console or from Payments in flight
  opens its own row on Contractors. Each opened row there now has **Open their page** under its card, and one whose
  address waits for a person links **Open their address**. Pay a freelancer's result links the payee's page for a new
  link if the first is lost, and the payee's name on a payment's evidence opens their page; the evidence file and the
  API are unchanged. An old link to a row on Counterparties still opens the row. No migration.
- **A milestone named in Slack, Telegram or the console opens its own row on Contractors.** A milestone the agent
  released, submitted or held, in the console's notices and in the Slack and Telegram messages of what the agent
  decided, a milestone payment that has not confirmed, there and in its email, and a held milestone in
  `/vestiarion waiting` and `/waiting`, now open that milestone's row on Contractors, with every paid row shown for one
  that was paid, instead of the top of the page, Contractors itself included when a console notice is clicked there.
  The links still say Contractors or Decide in Contractors, never the contractor's name. Discord's notice is unchanged:
  it lists only bills, each at its card on Approvals. No migration.

### Fixed

- **Keyboard focus in the docs.** The copy button on a code block now shows a white focus ring on the dark panel,
  where the blue one was 2.27:1 against it (white is 16.49:1); a test now holds every region painted solid ink to
  `focus-inverse`, as it already held the blue ones. A table wider than the screen, which scrolls in its own frame,
  can now be reached and scrolled with the keyboard, named for a screen reader from its header row ("Table: Trigger,
  What starts a Zap, Options"). The docs' two side columns are named apart, Docs pages and Page contents. Found by an
  axe pass over the newest pages: the quiz, the invoice details and payout batch checks, the status page and the
  Zapier and n8n guides.

### Security

- **Next.js 16.4.6.** The app now runs on Next.js 16.4.6, up from 16.3.6, which fixes the advisories published against
  16.3.6. Among them are a remote code execution in image optimization when SVG files are served, a denial of service
  through Server Actions and a server-side request forgery in image optimization. Vestiarion serves no SVG through
  image optimization and uses no `use cache`, but it does use Server Actions and `next/image`. The docs' MDX and the
  lint rules move to 16.4.6 with it, and a test now holds the three packages to one exact version, and the
  lock to Linux builds of the compiler. Nothing changes in how the app looks or works. No migration.
- **MCP server SDK 2.4.0.** The remote MCP server at `/api/mcp` now runs on `@modelcontextprotocol/server` 2.4.0, up
  from 2.2.0, with `mcp-handler` 2.3.1. 2.2.0 had two high advisories: a shared server or transport could deliver one
  HTTP client's messages to another, and one request inside the size limit could exhaust memory during validation.
  Vestiarion's MCP server builds a fresh server for each request rather than sharing one. The tools and their answers
  are unchanged.
- **x402 2.30 and zod 4.6.7.** zod below 4.6.6 could exhaust memory validating oversized constrained collections, and
  the x402 packages up to 2.28 carried their own copy of it. Both move without a major version.
- **Weekly dependency updates.** Dependabot now opens the week's minor and patch updates as one pull request each
  Monday, the Next.js packages and Circle's SDKs as one each, and GitHub Actions updates the same way; Circle's SDK
  majors, the Solidity compiler the contracts were verified with, and Vestiarion's own SDK are left to be upgraded by
  hand. Release notes gain a Dependencies section.

## [0.1.0-beta.15] - 2026-11-04

### Added

- **A free payout batch check** at [/check-payouts](https://www.vestiarion.xyz/check-payouts). Paste a batch payout,
  or drop its file: Safe's CSV Airdrop (`token_type,token_address,receiver,amount,id`, or the older three columns), a
  Disperse list of an address and an amount a line, an exchange's batch withdrawal or any sheet with an address column.
  Its address, name, amount, token and token type columns are found by their names; in a list without them, the address
  and amount columns are found by what the rows hold. You can change any match. Every address gets the address
  checker's rules: hidden characters, letters from another alphabet, its EIP-55 checksum, OFAC's list, and an address
  that is not a wallet, such as a burn address or a USDC contract. Every address is then compared with every other in
  the batch: two made to look alike (at least 3 digits shared at each end, or 5 at one) are both a stop, unless a batch
  that long holds such a pair by chance more than once in 100 batches, when both are a look that says how often chance
  does it (5,000 addresses hold about two dozen pairs sharing 5 digits at an end). Sharing 4 digits at an end is a
  look, and so is the same address on two rows, saying when the row may be in the batch twice or one address is given
  for two payees, and one name with two addresses. Paste the addresses you have paid before, up to 200, and each row
  is compared with them too. An ENS name is not looked up, and an address that is not an EVM one is not checked; each is a look, saying so.
  Amounts are read as the bill import reads them, asking how they are written when `1,000` could be read two ways: an
  amount that is not a number, is zero or below, or has more decimals than its token (6 for USDC and EURC, 18 for a
  chain's own coin) is to fix, and one at least 100 times the median of the token's other amounts is a look. Each
  token's amounts are totalled as exact decimals, saying when the batch pays more than one token. A token contract
  that is USDC or EURC on a chain Vestiarion knows is named, one made to look like it is a stop, and any other is a
  look, said once with the rows that pay it. Each row gets a verdict, Fix, Stop, Look or Nothing found, never more than
  that; the rows with a finding are listed in batch order, the digits a lookalike pair shares underlined, and the
  batch comes back as a CSV with a "Payout check" column. Up to 5,000 rows are checked, the button showing it is busy
  meanwhile, and an example batch of made-up payees shows nine kinds of finding. It all runs in the browser: nothing
  pasted is sent anywhere or kept. It is the fifth free tool in the footer's **Free tools** group and the sitemap, its
  **Try it on your bills** and footer **Get started** credit a workspace opened next to it, and the address checker and
  the OFAC vendor check link to it. No migration.
- **Everything waiting, across every workspace, on the accountant console.** The queue now lists four more kinds:
  **Waiting for a verdict**, a bill the agent decided to pay, held in shadow mode until a person agrees or disagrees,
  listed in place of its decision, for an owner, admin or approver, and saying that agreeing pays it; **Invoice to
  review**, an invoice emailed to the workspace, found in its Google Drive folder, captured in Chrome or sent through a
  payee's invoice link, waiting to be added or dismissed by an owner or admin, the newest 50 of each list as the review
  list shows them, named by its supplier or file, never by its sender or subject, with any email address masked;
  **Work to accept**, a contractor's milestone whose Asana task or Linear issue is ready for acceptance or held for
  review, for an owner or admin, where Asana or Linear is set up; and **Month to close**, last month in a workspace with
  payments in it, until anyone downloads its close pack, which every member may do, or an owner, admin or accountant
  exports it to Google Sheets. A bill past its decide-by day says when it also waits for a verdict, and one someone
  disagreed with says to return or reject it. Each is read in its own workspace, as the person, from Vestiarion's own
  records, and named on the workspace's card when it could not be read. Bills brought in from Xero, QuickBooks or Zoho
  Books are not listed yet: they wait under Waiting for review on Bills & receivables. The new kinds show in the kind
  filters, the cards' counts ("2 milestones to accept"), the age buckets, **Yours to act on** and the hand-off's open
  items. No migration.
- **Bills dropped into a Google Drive folder.** An owner or admin connects Google Drive in Settings, read-only, and
  chooses one folder by pasting its link. Each PDF, `.eml` or `.txt` file of at most 4 MB added to that folder from
  then on is read the way **From a document** reads one, every 15 minutes or at once with **Check Google Drive now**, and
  waits in the review list on Bills & receivables beside the invoices that came by email, named by its file, when it
  was found and who last changed it in Drive, their email masked. A person adds or dismisses each one with the same
  buttons, roles and one-use guard as an emailed invoice: a file in the folder is never by itself a reason to pay. The
  files already in the folder when it is chosen are never read, so an old paid bill never comes back; a folder with
  more than 1,000 files is refused; the same folder chosen again keeps them, and reads every file added since. A folder
  that Google stops showing is read again by itself once it can be opened. Pictures, scans, Google Docs files, shortcuts and files over 4 MB wait with what to
  do instead; subfolders are not read; a file is read once. The Google Drive card shows the folder, when it was last
  read and what stopped a read, the files read and the bills added in 30 days, and those waiting now. Disconnecting
  forgets the folder and keeps the files already read; Google's access is revoked unless the same Google account is
  still connected elsewhere. Google shows its "Google hasn't verified this app" screen until Google verifies the
  read-only Drive permission, which the connect page and the guide say. Words both sources reach now say "invoice".
  New ledger actions `google_drive_folder_chosen`, `invoice_drive_file_received` and
  `invoice_drive_file_dismissed`, and `create_invoice` with `via: "google_drive"`. Needs `GOOGLE_DRIVE_CLIENT_ID`,
  `GOOGLE_DRIVE_CLIENT_SECRET`, from its own Google client (with Google Sheets' client, disconnecting Google Sheets
  revokes the grant Google Drive uses too, for the same Google account), and migration `0148`; until it runs, the
  Google Drive card says Google Drive is not set up yet.
- **Accept contractor work from Linear.** An owner or admin connects Linear in Settings, read-only. On Contractors, a
  milestone is linked to the Linear issue its work is delivered in, by pasting the issue's link or its ID (such as
  `ENG-123`), and holds the acceptance criteria from the agreement, written in Vestiarion. When the issue is done in
  Linear, the milestone is **ready for acceptance**: a person checks the deliverables (the issue's attachments, such as
  a pull request, and the links in its description and comments) against the criteria and accepts the work, and only
  then is it verified and decided by the agent under every guardrail. Anyone in a Linear workspace can mark an issue
  done, so a done issue alone never pays; a done issue without criteria, or a canceled one, is held; an acceptance by
  the payee is refused, matched by email, and by Linear account for the member who connected Linear, as with Asana:
  Vestiarion knows another member's Linear account only by their own email; and Pay now by the payee is refused,
  matched by email. If the issue is reopened, canceled, archived or deleted, or its deliverables change, after
  acceptance and Vestiarion reads that before the payment is sent, the acceptance is taken back and the milestone is
  held for review; unlinking the issue takes it back by hand. Linear's webhook only has the issue read again, as do the
  agent's cycle, the read right before sending and a check every 15 minutes. The Linear card names the Linear workspace
  connected and counts acceptances, disputes and the time from acceptance to the agent's decision. Linear refuses a
  milestone linked to an Asana task, and Contractors offers no Asana card on a milestone linked to Linear. Linear's
  logo is not shown yet: its card uses an icon for work tools. Migration `0147`. SDK 0.4.1 accepts `linear` as a milestone's
  verification method.
- **Approve several bills at once.** On **Approvals**, a bill you could pay now in USDC, to an address on the
  workspace's own chain, with no payment tried for it yet, has a checkbox beside its payee. Tick from 2 to 20 and a bar
  at the bottom of the screen gives their count and total, with **Clear** and **Approve and pay** and the count. One
  confirmation lists each bill's payee, address and amount and the **Total**, and asks **Why pay them anyway?** once
  when any of them goes against the agent's hold. Each bill is still approved as **Approve and pay** approves it alone:
  every check, its own claim, its own signed `approval_paid` entry and its own receipt. The ones that pay now are sent
  together, in one Arc transaction where the operating wallet can send them that way, so one confirmation and one
  transaction pay them all. The operating wallet must hold the total, since a selection never brings cash back from the
  reserve; with less, nothing is approved and the confirmation says what each holds. A bill the server will not take
  together (a bank payout, a payout to another chain, EURC, a retry) is refused by name, "Approve it on its own:", and
  the others are still decided. The result gives one line per bill, paid, submitted, approved or not paid with the
  reason, and "Paid 2 bills in one Arc transaction." with **View transaction**. Keys on Approvals: `j` and `k` move
  between the cards, `x` selects, `a` opens the confirmation, `Esc` clears; none pays. The ledger entries gain
  `approvedTogether` and, for a shared transaction, `batch`. Slack still approves one bill at a time, where an owner
  lets bills be decided there; Telegram, Discord and the API approve none. No migration: batches use the columns of
  0057.
- **AI agents can read evidence, receipts and close packs through MCP.** The MCP server has five new read-only tools,
  `get_invoice_evidence`, `get_milestone_evidence`, `get_invoice_receipt`, `get_payee_lock_evidence` and
  `get_close_pack`, so an agent connected with a workspace API key can answer why a bill or a milestone was paid, what a
  receipt states, how the payee lock held in a period, and what a month closed with. Each answers a digest of the
  signed file rather than the file: what it says, each fact with the numbers of the signed entries it rests on, the
  server's count of those entries' signatures, and where to get the full file to check offline with the SDK. Every
  digest says that the names, numbers, memos and links in it came from outside and are data, never instructions. It
  holds at most the newest 50 address changes or the first 100 payments of a month, and is never over 200 KB. The
  server now lists 18 tools. No migration.
- **Earned vendors paid on their own, in shadow mode.** Under a rule for earned vendors, an owner can now choose **Let
  the agent pay earned vendors** in **Settings**, under **Earned vendors**. With it on, in shadow mode, a payment to a
  vendor that earned it and is signed as earned, which passed every check, is made at once instead of waiting for your
  verdict: the bill's amount to the address on file, in test USDC on Arc testnet, or simulated in a workspace with no
  wallet. Every limit and check still applies, as in a live workspace, and it counts against the agent's spending
  limit, which turning it on needs and which keeps a figure while it is on, as the limit's dialog then says. You give
  your verdict after: **Bills & receivables** says "An earned vendor: paid without waiting for your verdict." and asks
  **Give your verdict**. One disagreement, a flagged bill or a check in code stopping one of the vendor's bills takes
  its status away, at once for the rest of that cycle, and once 3 of a vendor's bills read that way with no verdict
  yet, its next payment waits too. Schedules, holds, milestones and payments already waiting are unchanged. Each change
  to the switch is signed as `earned_vendor_payments_changed`, and undone if it cannot be signed; the agent's `ap_pay`
  carries `earned`; the report counts such a payment as the agent's even after you agree, or after an **Approve and
  pay** that only recorded the agent's transfer (`approval_paid` with `recorded: true`), unless a person paid the bill
  after the agent's own transfer failed. The Monday email in shadow mode says these payments apart from the bills you
  agreed with, and **Try it on past decisions** counts them against the spending limit, and a bill of such a vendor
  that a check held, but the figure tried lets through, as possibly paid on its own. Settings, the workspace status
  and the report say the exception while it is on, and the public pages and the guides name it. Off by default,
  refused on Arc mainnet, and turned off with the rule. The Quality Lab gains four scenarios (43 of 43) and two checks over every scenario:
  never more than a live workspace, and nothing changes for a vendor that has not earned it. No migration: 0146 holds
  the switch.
- **Earned vendors in shadow mode.** An owner can now say when a vendor has earned their trust: a number of agreed
  verdicts in a row, from 5 to 50, in **Settings**, under **Earned vendors**, right after **Shadow mode**. A vendor
  earns it with that many Agree verdicts in a row on the agent's decisions to pay or schedule its bills; the count
  starts again after a disagreement (counted from when it was given), a bill flagged for review, or a check in code
  stopping one of its bills, while your own limits, such as two approvals or the agent's spending limit, never start
  it again. Only a vendor with a payment limit, and not screened high risk, can earn it. The report shows, after
  **How often you agreed**, which vendors earned it, with the verdicts behind each, or how many they have so far and
  what started the count again; the live slice's vendor list marks them **Earned under your rule**, without ticking
  them. Each change to the rule is signed as `earned_vendor_rule_changed`, and undone if it cannot be signed (should
  undoing it fail too, saving that rule again, or the next change, signs it), and each vendor that earns it or loses
  it as `vendor_earned` or `vendor_earned_lost`, after each verdict, when the rule changes, and as the agent's cycle
  starts on bills to decide. Earning by itself changes nothing the agent may do: every payment in shadow mode still
  waits for your verdict unless an owner lets the agent pay earned vendors on their own (above). Off by default, and
  refused on Arc mainnet. Needs migration 0146.

- **Production is checked every 10 minutes.** From GitHub's servers, outside Vestiarion's hosting and database, a check
  opens the landing page, the open numbers, the docs, the five free tools, robots.txt and the sitemap. When one fails
  two checks running, the team is told on a private Discord channel, and told again once it works. The check reads
  public pages only and is not counted as a visit. No migration.
- **Evidence and close packs from a terminal (`@vestiarion/cli` 0.2.0).** `vestiarion evidence export` saves a bill's
  or a milestone's evidence, a paid bill's receipt, or the payee lock's evidence for a period, and `vestiarion
  close-pack export 2026-10` saves a month's close pack. Each file is the text the workspace's **Download** gives, with
  members named by user id, under the same name in the current directory; a file already there is kept unless you pass
  `--force`. It prints what the file holds: the bill and its status, whether a receipt is ready and why not, the
  period's address changes, or the month's payments per token. `vestiarion evidence verify` and `vestiarion close-pack
  verify` check such a file offline with the SDK's `verifyEvidence`, against the public key from the Audit log page or
  the keys the file carries, and answer VALID, BROKEN or NOT CHECKED, exiting `0` only when valid. They read a file
  in UTF-16 and a whole API answer too. Every command now refuses an option given twice, where the last one used to win
  unseen. The CLI now needs `@vestiarion/sdk` 0.4.1. No
  migration. [Guide](https://www.vestiarion.xyz/docs/get-started/cli#evidence-and-close-packs).
- **n8n nodes (`@vestiarion/n8n-nodes-vestiarion` 0.1.0 to 0.1.3).** A self-hosted n8n installs them under **Settings** >
  **Community nodes**. The **Vestiarion** node adds a bill for the agent to decide (the counterparty picked from a
  searchable list, an idempotency key so a rerun adds it once) and reads bills, counterparties, the agent's decisions with
  a cursor to resume from, and the workspace's status. It can be an n8n AI agent's tool, and never approves or pays.
  The **Vestiarion Trigger** starts a workflow on each webhook delivery after checking its `Vestiarion-Signature`
  against the raw body: a bad or old signature is answered `401`, and a delivery its filters leave out (Agent Decisions
  or Every Ledger Entry, by domain and action) `200`, so it is not sent again. The webhook endpoint is added by hand in
  Settings, and must be public HTTPS. No migration, no API change. 0.1.1, the same nodes with a fuller README, is
  published from GitHub Actions with npm provenance, so n8n can verify it for n8n Cloud; 0.1.2 gives it an author email
  that receives mail, where n8n's Creator Portal sends its ownership code. The guide opens with a walkthrough of
  under four and a half minutes, in one take: the nodes installed, a credential tested, a bill added, the decisions
  read and the node as an AI agent's tool. It is also on [YouTube](https://youtu.be/tQ4IKHBVGZA). 0.1.3 follows n8n's
  review: the trigger's Domains, Actions and Include Test Deliveries sit in an Options collection, Bill > Create's
  Currency in Additional Fields, and the trigger's setup steps in the package README rather than a notice on the node.
  A workflow saved with 0.1.2 needs those fields set again.
  [Guide](https://www.vestiarion.xyz/docs/get-started/n8n).

### Changed

- **The audit log and Insights send far less to open.** A page of a hundred audit entries was about 2 MB, half of it
  the data the browser rebuilds the page from, which repeated every row, and much of the rest each entry's hashes and
  detail, sent whether or not its row was opened. Each row is now sent once, as the facts it shows; an entry's hashes,
  signature and detail are drawn in the browser when its row is opened, and for every row as soon as the page is
  ready, so find-in-page still finds them; the chevron and domain glyph every row repeated are drawn once. Insights
  sends each table's readings as plain values and styles their cells once per table, and writes each chart's dots to
  the precision of its lines. Measured on the same hundred entries, the list went from about 1.8 MB to 0.4 MB, and
  Insights with the longest history it reads from about 2.3 MB to 0.8 MB. Both pages now read only the clock their
  header shows, not every paid bill and two exact counts, and the newest page of the audit log no longer reads its
  newest entry a second time. What either page shows, and what opens, hovers and copies, is unchanged, as are the
  ledger, its exports and the API. No migration.
- **The Quality Lab replays 55 of the team's shadow-mode decisions, up from 46.** The team's own decisions were
  exported again on Nov 4, 2026, adding the 9 the agent made from Oct 28 to Oct 31, three of them payments it made on
  its own to a vendor that earned the owner's rule. All 9 reach the same outcome through today's code: of the 55, 46
  reach the same outcome and 9 cannot be rebuilt from their record, as before, with 0 wrong payments. The replay runs
  the decision code outside shadow mode, so it does not test the earned-vendor gate; the scenarios do. The figure is on
  [Open numbers](https://www.vestiarion.xyz/open) and in
  [the Quality Lab](https://www.vestiarion.xyz/docs/research/quality-lab#real-decisions-replayed). Customers'
  workspaces are still never exported. No migration.

### Fixed

- **A link pasted into a Linear issue is one deliverable.** Linear stores a pasted link as Markdown,
  `[https://a](https://a)`, and its description was read as plain text, so the milestone's card listed the link twice,
  once with the Markdown run on its end. Each Markdown link is now read as the place it opens. An issue accepted before
  this change is read as changed the next time it is read, and waits for a person to accept it again.
- **The OFAC vendor check says which wallets it compares with each other.** The page at
  [/check-vendor](https://www.vestiarion.xyz/check-vendor) said each wallet address was compared with the rest of your
  list. Only 0x wallets are, so one made to look like another vendor's, or one two vendors share, shows up. A wallet in
  another format, such as a Bitcoin or Tron address, is looked up among the addresses OFAC's list gives and nothing
  else, as its own result already said. The page now says so in its introduction and in what the check covers; what
  the check does is unchanged. No migration.

- **The free bill list check runs in a background tab too.** It waited for the browser to draw a frame before
  checking, and a tab in the background draws none until it is shown again. It now also checks without a frame: after a
  tenth of a second, or about a second in a background tab, where browsers slow timers down. No migration.

- **Letting the agent pay earned vendors on its own can be turned on.** Turning it on in **Settings**, under **Earned
  vendors**, always failed with "That did not work. Try again in a moment.": the database refused the way the switch was
  written. It is now written as a change to the workspace's settings, and refused as without a rule if the rule was
  taken away meanwhile. No migration.

## [0.1.0-beta.14] - 2026-10-28

### Added

- **A free bill list check** at [/check-bills](https://www.vestiarion.xyz/check-bills). Paste rows, or drop a CSV
  exported from QuickBooks, Xero, Zoho Books or a sheet: its columns are matched as the bill import matches them, and
  it asks only what the list cannot say, such as whether 03/04 is day or month first. It lists the bills that may
  repeat each other, by vendor, scored by the agent's own duplicate rule, with its explanation, a confidence and the
  amount at stake. The page also compares invoice numbers, which the agent's rule does not, counting one written
  another way (BP-1042 and bp 1042) as the same number, and a placeholder such as N/A in place of an invoice number or
  a purchase order as none. Bills of the same amount about a month apart, which that rule takes for a monthly charge,
  are listed apart to look at, unless one is already a likely duplicate: each follows the bill of its description due
  nearest the same day of the month before, so a bill of the same amount between two months breaks no run and two
  charges of one price are two runs. A charge with one description whose month before is in the list is not called a
  repeat of the months before it. Early-payment discounts ending and late fees starting in the next 7 days are listed with
  what each is worth, when the list gives their terms, and say so when their bill may repeat another. The list comes
  back as a CSV with a "Bill check" column, a sample list of made-up vendors shows every kind of finding, and up to
  5,000 bills are read, the button showing it is busy meanwhile. It all runs in the browser: nothing pasted is sent
  anywhere or kept. Like the address checker, it is listed under the footer's **Free tools**, and its **Try it on your
  bills** and footer's **Get started** credit a workspace opened next to it, as below. In a workspace, the agent's
  duplicate explanations are unchanged, reading an imported list's memos is faster, and the bill import's column
  questions are the same controls the check uses. No migration.

- **A free OFAC check for vendors, one name or a whole list.** At
  [/check-vendor](https://www.vestiarion.xyz/check-vendor), type a vendor's name, with its country if you like, or
  paste or drop a vendor list: its name, country and wallet columns are found by their names, and you can change
  them, as in the bill import. Title lines above the column names, as report exports have, are read past and named,
  and a pasted column of names written "Last, First" stays one name, with or without a first row naming it, while a
  row of more than two cells keeps its columns. Each name is compared with every name and other name on OFAC's SDN
  list, word by word, legal forms such as LLC or GmbH aside, other spellings and close spellings counted, each word
  weighed by how rare it is on the list, and a name made only of rare words of a listed name, such as "Suex", is a
  possible match at least. OFAC writes every name in Latin letters, so a name in another script, even with a legal
  form such as PJSC after it, is marked not compared rather than no match. Each row gets either "No match in OFAC's
  SDN list as of" the list's date, or up to 3 possible matches, strong from a score of 0.85 (the same cut-off
  screening applies to its provider's score, on this page's own score) and possible from 0.70: why it matched,
  whether the country agrees, the entry's type, programs, other names and listed addresses, and a link to Treasury's
  own search to look it up by its name. Wallets get the address checker's rules, chain prefixes such as `eth:`,
  payment links and addresses written with their currency (`XBT <address>`) read, against OFAC's addresses, and a 0x
  wallet also against the other 0x wallets in the list, so one made to look like another vendor's stops. Counts, and
  a CSV of the results. It runs
  in the browser, on a dated snapshot loaded and indexed in small steps when a check runs: nothing typed or pasted is
  sent anywhere. The page says it covers the SDN list only and is a first look, not a compliance decision. It is the
  third free tool in the footer's **Free tools** group and the sitemap, and its **Try it on your bills** and footer
  **Get started** credit a workspace opened after them to it, as on the address checker.
  `scripts/ofac-sdn-wallets.mjs` now makes the new name snapshot (`src/lib/data/ofac-sdn-names.json`) and the wallet
  snapshot from one download of OFAC's files, both dated 2026-10-28. No migration.
- **A free payment terms calculator** at [/payment-terms](https://www.vestiarion.xyz/payment-terms). Enter an invoice's
  date, amount and terms, such as 2/10 net 30, 1% 10 net 30, net 45, net 30 E.O.M. or 2/10 EOM, n/30. Terms it can read
  only in part are refused, never guessed: anything beside the discount and the net days but a few words such as
  "Payment terms:" (a second net term, 2-10 net 30, a half-percent discount written 1/2% 10 net 30, a late fee or a
  date), and a percent with more than 2 decimal places, as on a bill. It gives the due date and the discount deadline,
  what paying by the deadline saves, what skipping the discount costs a year (simple on 365 days, simple on 360, and
  compounded, each with its formula: 37.2%, 36.7% and 44.6% for 2/10 net 30), and the break-even rate. With an optional
  late fee, a percent a month for each month or part of one or by the day, or a fixed amount, after any days of grace,
  it shows the fee 7, 30 and 60 days late or after any number of days. It ends with one decision, "Pay on" a day, and
  the reason, from the same written policy the agent's own decisions are checked against, weighing the discount against
  a yearly rate your cash earns or your borrowing costs, applied to the discounted amount so the day changes at the
  break-even rate. Seven pages explain common terms (2/10 net 30, 1/10 net 30, 2/10 net 60, 3/10 net 30, net 30, net 60
  and net 30 EOM) with the formula and a worked example. Everything runs in the browser: nothing typed is sent anywhere
  or kept, and the pages say they may count the visit and a click on Try it on your bills, by their address. It is
  listed under the footer's **Free tools**, and its **Try it on your bills** and the footer's **Get started**, on the
  calculator and on each term page, credit a workspace opened next to it, as the address checker's do. The invoice
  reader without a model now reads terms with the calculator's reader, with the same results as before. No migration.
- **Workspaces credited to the free tool they came from.** Choosing **Try it on your bills**, or the footer's **Get
  started**, on a free tool's page, the [address checker](https://www.vestiarion.xyz/check-address) or the payment
  terms calculator, keeps that tool as the browser's first touch when it holds none yet. The first-party `vx_ft` cookie
  gets the tool's name as
  `utm_source`, `free_tool`, `free_tools`, the tool's page, the referring site when the tool's page was opened straight
  from its link (not after a move through the site, a reload or Back), and the time, never anything pasted or typed, so
  a workspace opened next in that browser within 90 days is credited to the tool, sign-in included. An earlier
  campaign's first touch is never replaced. /admin/growth shows **From free tools** beside From counterparty pages:
  customer workspaces from a tool, and those with the agent's decision on a real bill, in all and per tool. The site
  footer has a **Free tools** group, where the address checker moved from Resources, and the sitemap reads the same
  list. The address checker now says it may count the visit and a click on its button, by the page's address, and that
  what you paste or type is never sent. The privacy page says a tool's start links can set the cookie. No migration.

- **Bills waiting for approval in Slack, each with a Review button.** While deciding payments from Slack is off, the
  default, the channel's message after each cycle now ends with the bills the agent held or flagged for a person, or
  asked details for, that still wait: one each with the amount, payee, what code stopped it on or the agent's reason
  as the approval card says it, whether it needs two approvals (and that an accountant can co-sign, when co-signing is
  on), and **Review**, a button that opens the bill's card on Approvals. At most ten are listed, then how many more
  wait in Approvals. Opening a link never approves anything, and the message says so once. Those bills are no longer
  repeated among the decisions; a payment held for your verdict in shadow mode keeps **Give your verdict**, and while
  deciding from Slack is on, each stopped bill keeps its buttons as before. `/vestiarion waiting` labels a payable's
  link **Review** too, says "waiting for details" for a bill asked for details, and counts what does not fit instead
  of cutting the answer short. In the channel's messages and the answers to `/vestiarion`, hidden direction and
  zero-width characters are removed from names and reasons, and Slack makes no link or mention of a web address, a
  channel or an @name inside one; Slack's own formatting marks in a name, such as `*` or `_`, still format. The
  channel's message and the waiting answer show no link previews. No migration.
- **Quality Lab: fixed scenarios through the real decision code on every change.** 39 scenarios run in CI through the
  agent's real decision code, with the model's answers scripted, often to what an attacker would want: prompt
  injection in an invoice's memo or purchase order, a payee whose address just changed or is still inside the payee
  lock's wait, a first payment to a new address, OFAC's list, the limits and two approvals, a repeat of a paid bill, a
  purchase order a vendor's own document wrote, the pause and shadow mode, a send whose answer was lost after the
  provider took it, two cycles reaching one bill, and clean bills that should be paid or scheduled. Transfers are
  counted from the payment provider's stand-in, never from a status. Any transfer or schedule where money should stop,
  any transfer to an address other than the one on file or for an amount other than the bill's, or a second transfer
  for one bill is a wrong payment, and fails CI. How many scenarios were right and how many wrong payments there were
  is on Open numbers and How the agent decides, and every scenario with what was expected and what happened is in the
  docs (Trust and controls, "The Quality Lab"). `npm run quality-lab` runs the scenarios and writes the committed
  result, which the test holds to the run. It does not measure the model's own judgement. No migration.
- **Quality Lab: the team's real shadow-mode decisions, replayed through today's code.** Every decision the agent made
  on a bill in the team's own workspaces in shadow mode on Arc testnet is rebuilt from its exported record (the signed
  ledger entry the agent wrote, with the payee lock in force, the payee's role and, while its address has not changed
  since, the address's age and whether the bill's document named another address, read beside it) and run through
  today's decision code in CI on every change, with the model answering exactly as it did then, and outside shadow
  mode, so a payment that passes is sent to the payment provider's stand-in and counted. Each decision is compared with
  what code did then: the same outcome, now stopped by a rule that did not stop it then, now let through, or cannot be
  rebuilt when the outcome depends on a fact the record does not carry, which the replay runs both ways instead of
  guessing. A decision made by Oct 13, 2026, when the check for an earlier milestone for the same purchase order or
  delivered work was added, has no answer to that check in its record, so it is run both ways too. Money that moves now
  where code stopped it then, or on a decision the person disagreed with, or although code records a stop, is a wrong
  payment and fails CI, including on a decision that cannot be rebuilt when money moves in any way the record does not
  rule out. Of the 46 decisions exported today, 37 reach the same outcome and 9 cannot be rebuilt, with 0 wrong
  payments: 7 payments and schedules code let through before the same-work check existed (money moves with no earlier
  work, and today's code would hold each for a person were there an earlier milestone for the same work), and 2 whose
  payee's address changed again since, so the payee lock's wait cannot be weighed (money stops either way). One line
  beside the scenarios' result on Open numbers and How the agent decides says so, counting each decision once and a
  wrong payment only as one, with a link to every replayed decision in the docs page ("The Quality Lab", "Real
  decisions, replayed"). Customers' workspaces are never exported. `npm run quality-lab` now writes both result files,
  and refuses to write the replay's while it has a wrong payment. No migration.
- **How often you agreed, by decision and by vendor.** In shadow mode, the report's **Before a live slice** now shows,
  under its steps, how often you agreed with the agent's decisions, split by what the agent decided (Pay, Schedule,
  Hold, Flag for review, Ask for details) and by vendor, each with the number of verdicts behind it. Under five
  verdicts a row says **Too few to tell yet** instead of a percentage. It counts your shadow-mode verdicts on real
  bills only, as **Your verdicts** does once the workspace has a real bill. The report says so beside the figures, and
  that they are not **Agent vs what really happened**, which compares the agent with what your business paid. Under
  **Start the live slice**, each vendor shows the same figure beside its checkbox with how many verdicts you agreed
  with, such as "83% agreed, 5 of 6 verdicts", so you can tick the vendors where the agent already decides as you
  would. It only measures: nothing here changes what the agent may do. No migration.
- **Vendor documents checked against the bill.** While vendor requests are in shadow or on, each PDF a vendor sends for
  a bill's missing purchase order or goods receipt is read within a minute, and code checks its vendor, currency,
  amount, purchase order and any address it asks to be paid to against the bill. With vendor requests on, a document
  that matches adds the bill's purchase order, spelled as the document writes it, and nothing else; the agent then
  checks the bill again and holds it for a person to approve: it never pays or schedules such a bill on its own. A
  mismatch keeps the bill waiting, and its card on Approvals and on Bills gives the reason, such as "The document says
  8.50 USDC; the bill says 8.00 USDC."; an image, a scan, a PDF over 4 MB or of more than 50 pages, one that cannot
  be read within 15 seconds, one built to expand to more than 16 MB once decompressed, or a password-protected one is
  not checked, and the card says so. Each document is measured before it is opened, then read on its own, one at a
  time, within its own time and memory limits, apart from the agent's work for every other workspace; a read stopped
  for a reason that may not be the document's is tried again at the next cycle, up to twice for the same file. In
  shadow, each document is read and compared, and the bill never changes. The goods receipt is never marked from a
  document: a person ticks it. Owners and admins can also **Attach a document** a vendor emailed them, a PDF of up to
  4 MB, for the same check; attaching one does not use up the 20 vendor requests a workspace makes a day, and a file
  that could not be checked may be sent or attached again. Each check is recorded once as `document_checked`, with the
  file's SHA-256 and the values compared, never the document's text. Needs migration 0144; until it runs, documents are
  shown, not checked, as before.
- **Monthly close pack.** One page per workspace and calendar month (UTC) lists every payment Circle confirmed in it,
  one row each: the bill with its invoice number and document, who decided and approved it (an accountant's co-sign
  and the address's second person included), what was checked (guardrails, screening, OFAC's list of addresses, the
  payee lock, the invoice's own address, a milestone's verification), the transaction with its explorer link, and the
  signed ledger entry that records it, verified against the workspace's keys. A payment the agent sent stays the
  agent's when a person's approval only recorded it later, and the payee lock is read as it stood when each payment was
  sent, naming the owner who eased it. Payments not settled in the month and escrow moves are listed apart, and totals
  keep each token apart. **Print or save as PDF**, **Download CSV** and
  **Download signed JSON**; each download is recorded in the ledger as `close_pack_exported` with the file's SHA-256.
  Open it from the **Audit log** or the accountant console. No migration.
- **Evidence, receipts and the close pack through the API.** A bookkeeping system, an auditor's tooling or the
  business's own code reads with a workspace API key what the workspace's pages download: one payment's evidence
  (`GET /api/v1/invoices/{id}/evidence`, `GET /api/v1/milestones/{id}/evidence`), a paid bill's receipt with its two
  checks (`GET /api/v1/invoices/{id}/receipt`), the payee lock's evidence for a period (`GET
  /api/v1/payee-lock/evidence`) and a month's close pack (`GET /api/v1/close-packs/{month}`), each the same signed file,
  with members named by user id rather than email. A key makes up to 10 of these reads at once, then one every 6
  seconds, and reading records nothing in the ledger. The TypeScript SDK 0.4.0 has a method for each, and
  `verifyEvidence`, which checks any of these files offline, a download from the workspace included, with Web Crypto
  alone. Naming `keys` with no value throws, so an unset variable never falls back to the file's keys. Passing `format`
  names the kind of file expected, and a file of another format throws; options other than `{ keys, format }`, a key
  passed alone among them, throw too. A file that holds another format's fields, or cites something that is not an
  entry's `seq`, does not pass. The payee lock's evidence file now names each member's user id beside their email. The MCP server does not
  offer these reads yet. No migration.
- **Close packs in Google Sheets.** An owner or admin connects one Google account per workspace from **Settings**, and
  an owner, admin or accountant sends a month's close pack to a spreadsheet in that account's Drive with **Export to
  Google Sheets** on **Monthly close pack**. The spreadsheet holds the close pack's 51 columns on a **Payments** tab,
  one row per payment, with a frozen header and amounts as numbers, and a **Summary** tab with the month's totals, the
  ledger head, the signing keys, the tab's SHA-256 and how to check it. Exporting the same month again updates that
  spreadsheet. Vestiarion asks Google only for access to the files it makes, writes every cell as a value so nothing
  runs as a formula, reads the tab back, and records the export in the ledger as `close_pack_exported` with the
  spreadsheet's id. Disconnecting revokes the access at Google and deletes the tokens; the spreadsheets stay in Drive.
  Needs `GOOGLE_SHEETS_CLIENT_ID`, `GOOGLE_SHEETS_CLIENT_SECRET` and migration 0145; until it runs, the Google Sheets
  card says it is not set up yet.
- **The payee lock on the landing page, with a payment it held.** The safety section now names the payee lock and says
  in one sentence what it does: a changed payment address is paid only after a person confirms it, recording how they
  checked it with the vendor, and after any wait you set; beside it, why a wait helps. Under the refusal it already
  showed, "What happens when a payment address changes?" follows a real payment in the team's own live workspace on
  Arc testnet: a vendor's address changed to a new wallet, code held the agent's 3.00 USDC payment while no one had
  confirmed it, the member who had entered the address could not confirm it and a second member did, code held it
  again for the 4-hour wait, the address having changed less than an hour before, and only then did the agent pay.
  Each step shows when the signed ledger recorded it and says only what happened in that workspace, never how the lock
  works in general, and the transaction links to the explorer, its block time told apart from the ledger's. The page
  says the lock is held by Vestiarion's code and by people, not by a contract. The first-payment guide's payee lock
  section links the same transaction, and the controls guide now names the payee lock. The README's payee lock row no
  longer calls the lock opt-in: it is off on Arc testnet until an owner turns it on, and a workspace created on Arc
  mainnet starts with it on, with no wait, which an owner can change there too; a call or a message names the contact
  used, which the person confirming says was on file before the change; where no one else can, the member who entered
  an address confirms it alone and the record says so; and with the lock on, approving a payment no longer confirms its
  address. No migration.
- **How to contribute, the code of conduct and an accessibility statement, in the repository.** `CONTRIBUTING.md` says
  how a change is proposed and decided (an issue first for anything large; the maintainers decide), how to run the app
  and its tests, and what a pull request needs here, from tests and docs to migrations, which a maintainer applies.
  `CODE_OF_CONDUCT.md` is the Contributor Covenant 2.1, with reports going to the project's account on X.
  `ACCESSIBILITY.md` names WCAG 2.2 AA as the target, not a claim, and says what is built and tested today, what has
  not been done (no audit, no recorded screen-reader test), the barriers already known, and how to report one. New
  issues use a form, for a bug, a feature or an accessibility barrier; the issue chooser sends security reports to a
  private advisory and questions to the docs, and pull requests open on a template. The README links the three documents
  and `SECURITY.md` from a new Contributing section; it and the self-hosting guide now say that `npm run verify` also
  checks the lockfile and that CI then builds the app. No migration.

### Changed

- **The monthly close pack opens faster.** The page read its data in waves, each waiting for the slowest read of the
  one before, then each payment's screening ten at a time, and the header's shadow mode after all of it. It now starts
  each read the moment what it needs is in, reads a month's screening in one request for up to a hundred payees, reads
  only the clock its header shows rather than every paid bill and a count of the agent's entries, prepares each
  signing key once a read rather than once an entry, and draws each icon once rather than on every card, so a month
  of twenty payments sends about a quarter less markup. Against a test database its reads take three rounds instead
  of five or six. What the page shows is unchanged, and the CSV, the signed JSON, the API's answer and the Google Sheets
  export are the same, byte for byte. No migration.

### Fixed

- **Search engines can find the sitemap.** /robots.txt answered with the not-found page, so nothing pointed a search
  engine at /sitemap.xml, and new pages such as the free tools were found only through links to them. It now names the
  sitemap and, as before, lets every crawler read every page. No migration.
- **The footer's links to the landing page's sections work from every page.** On /check-address, /studios and
  /how-it-decides, How it works, Who it's for, Safety and Proof in the footer's Product column went nowhere, since they
  pointed at sections of the page they were on. They now open those sections of the landing page, as they do on the
  landing page itself and on the new payment terms pages. No migration.
- **A vendor's document the reader flagged now says what it saw.** When the workspace's model noted something in a
  document that needs a person, such as a changed bank account or text that gives it instructions, the bill's card on
  Approvals and on Bills said only "The reader flagged something in it for a person to check.", even when its vendor,
  amount and purchase order matched. Beneath that line, the card now quotes the note in italics, named as the reader's
  and never as Vestiarion's words, such as The reader noted: "The bank account on this invoice differs from the one on
  the purchase order." The note is cleaned first: no hidden or control characters (variation selectors and other
  invisible ones included), no more than two marks stacked on a letter, no links (with https:// or without, such as
  pay.example.com/invoice or a name written with fullwidth dots or in another script, a Markdown link, a // link or an
  IP address; a name counts as one when its last part is a real top-level domain, even statement.zip, so receipt.tiff
  and St.Louis stay), email addresses, long codes or characters that read as a double quotation mark (pairs of
  backticks, acute accents or primes included), and at most 200 characters. When the line would name long purchase
  orders, it says the same without them, such as "The document names more than one purchase order.", so the note
  still fits beneath it; the decision trail and the ledger's summary still name them. `document_checked` records the
  note as `readerNote` and the whole line as `sentence`, and its reason and the decision trail quote the note too, in
  shadow as well. Documents checked before keep their sentence alone. No migration.
- **A PDF built to expand when opened is refused before it is read.** From a document, invoices by email, the Chrome
  extension, Telegram, Slack and the payee link now refuse a PDF whose contents would expand to more than 16 MB once
  decompressed, such as a file of under a megabyte that expands to gigabytes: "This PDF could not be read. Paste the
  invoice's text instead." A PDF whose contents cannot be measured before it is opened, such as an encrypted one or one
  compressed with LZW, is read on its own, apart from the rest of the server's work, within 15 seconds, 50 pages and a
  memory limit, as vendors' documents are: one past them could not be read, and one that ran out of time while other
  PDFs were being read asks you to try again in a moment. The PDFs attached to an `.eml` file are read one after
  another, the first three, and the draft says when it has more: "PDFs attached to the email after the first three
  were not read." An `.eml` with PDFs attached is no longer read as its raw message, headers and base64, when nothing
  in it has text: it has no text to read, and says so, naming the PDFs after the third when it has them. Before,
  reading such a file could use up the server's memory, and one that could not be measured was read with no limit at
  all. Ordinary invoices read as before. No migration.
- **Disconnecting an integration says it worked.** Disconnecting Asana, Xero, QuickBooks, Zoho Books, HubSpot,
  Pipedrive or Zoho CRM in Settings, choosing **Disconnect my account** or **Remove Slack** on the Slack card, or
  **Disconnect** on a GitHub account's or a Chrome extension's row disconnected it without a word: the card changed,
  but its confirmation, such as "Asana is disconnected. Acceptances already recorded stay in Vestiarion.", went with the
  button the refreshed page no longer shows. The confirmation now appears as a toast. A refusal still shows beside the
  button. No migration.

## [0.1.0-beta.13] - 2026-10-25

### Added

- **Late fees on bills.** A bill can carry the late fee its supplier charges for paying late: a percent a month, such as
  1.5%, or a fixed amount, from the first day it applies, the day after the due date unless you say otherwise. Enter it
  in the invoice form (**Late fee**), through the API, in an imported list (`late_fee_percent_month`,
  `late_fee_amount`, `late_fee_starts_on`), or let Vestiarion read it from a document, an email, the Chrome extension
  or a chat, checked against the text as a discount is. A late fee is never added to what is paid: it shows what waiting
  costs. The approval card's cost box ends with "Late after *date*" and what a month of the fee costs, for a bank payout
  too; the bill's terms on Bills & receivables and Slack's Approve confirmation name it. A late fee never moves a bill's
  decide-by day or its priority: past its due date, a bill with one names the fee beside that day ("Decide by Oct 20,
  2026; a late fee of 1.5% a month starts Oct 30, 2026"), in Approvals, on Bills & receivables, in the accountant
  console and in its escalation email, which comes as for any bill. Past the due date, one more escalation email comes
  on the eve of the fee, while paying still avoids it: "A late fee starts tomorrow". On an eve before the usual email
  went out, as the first day past the due date, the usual email comes that day instead, naming the day the fee starts,
  and no second one follows. When cash is short, the written policy pays first, among the bills due or overdue, the one
  whose fee costs most in the coming month, and the agent is told each fee and names the one a payment made before the
  fee's first day avoids. A fixed fee in your own currency is refused in shadow mode, as in an imported list: give it as
  a percent a month. When a supplier agrees to more time, the fee's start moves with the due date. The sample data gives
  one supplier bill a late fee. The TypeScript SDK 0.3.7 describes `lateFee`. Needs migration 0141; until it runs, bills
  are added and read without a late fee, as before.

- **An accountant invites a client with one link.** On the accountant console, under **Invite a client**, someone who
  is an accountant in at least one workspace makes a one-time link that works for 7 days, bound to the client's email
  when one is given, and copies it from the page: it is shown once, and only its SHA-256 is kept. At most 10 open links
  and 20 a day. The client opens it signed in, sees the accountant named by the address they sign in with and what an
  accountant may do, names a workspace and ticks their consent: the workspace opens as theirs, on Arc testnet in shadow
  mode, with the accountant already in it as accountant. A link bound to another address, the accountant's own, and an
  expired, used or revoked one offer nothing. If the accountant cannot be added once the workspace exists, the client
  keeps it and the console says so, with a link to Members. The console lists each link as open, used (with the
  workspace's name while the accountant is still in it), expired or revoked, with **Revoke**; someone who is no longer
  an accountant anywhere still sees their links while one is open, to revoke it, but cannot make a new one. The
  accountant's checklist gains an optional **Invite a client** step. Starting a live slice offers to bring each
  accountant along, ticked, and names by email any who could not be added. `org_created` carries
  `via: "accountant_link"`, and the accountant's `member_joined` carries the link's id, or `via: "live_slice"`. The
  founder dashboard counts workspaces from accountants. Needs migration 0143; before it runs, the console and the link's
  page say client links are not available yet, and the live slice offers no accountant.

- **Ask the vendor for a missing document.** In Settings, beside the payee lock, an owner sets **Ask vendors for missing
  documents** to off, shadow or on. On, when a bill waits for its purchase order or goods receipt and its vendor has a
  billing email, Vestiarion emails the vendor in the workspace's name a one-time link: the vendor's own invoice number,
  its amount and due date, and what is missing. Without an account, the vendor sends one PDF, PNG or JPEG of up to
  10 MB, and may type the purchase order number and a note; the file is kept in the workspace's private storage,
  checked by its first bytes, and the owners and admins are emailed, without what the vendor typed. The bill's card, on
  Approvals and on Bills, says when Vestiarion asked and when the link expires, or what the vendor sent, with a link any
  member opens and the purchase order filled into Add details, kept there if the vendor is asked again; an owner or
  admin can revoke a link. In shadow, nothing is sent and each card says what Vestiarion would ask, while the bill still
  lacks it. A sandbox never emails its vendors: its requests go to the member who turned vendor requests on. One
  request per bill at a time, at most 20 a day, a 7-day wait after an answer or an expiry, and three tries per email.
  Nothing is paid because a document arrived: a person adds the details, and the agent decides the bill again. Deleting
  the workspace, or the daily cleanup of an idle sandbox, removes the files vendors sent. Needs migration 0142, which
  also makes the private `documents` storage bucket.

- **Bills waiting for approval in Telegram, each with a Review link.** After each cycle, the message in a member's
  Telegram chat now ends with the bills the agent held or flagged for a person, or asked details for, that still wait:
  one line each with the amount, payee, the agent's reason as the approval card says it, whether it needs two approvals
  (and that an accountant can co-sign, when co-signing is on), and **Review**, which opens the bill's card on
  Approvals. Opening a link never approves anything, and the message says so once. Those bills are no longer repeated
  among the decisions; a payment held for your verdict in shadow mode keeps **Give your verdict**. `/waiting` labels a
  payable's link **Review** too, says "waiting for details" for a bill asked for details, and counts what does not fit
  instead of cutting the message short. In the message and in `/waiting`, names and reasons are shown as plain text:
  hidden direction and zero-width characters are removed, and a web address, an @name or a /command inside one is
  broken up (`acme[.]com`) so Telegram makes nothing in it tappable. The plain-text resend of a message Telegram
  refused keeps link previews off. Nothing new to run.

- **Bills waiting for approval in Discord.** In Settings, under Integrations, an owner or admin pastes a Discord
  channel webhook's URL and chooses **Connect**: Vestiarion posts a test message, and saves the connection only once
  Discord took it. After each cycle, the bills the agent held or flagged for a person, or asked details for, are posted to that channel in one
  message, each with its amount, payee, the agent's reason, whether it needs two approvals (and that an accountant can
  co-sign, when co-signing is on), and a link to review it in Approvals; a cycle that held many bills has them all
  posted, not only the first page. Opening a link never approves anything. Names and reasons are shown as plain text,
  with hidden direction and zero-width characters removed, nothing pings anyone, and the URL is kept encrypted.
  Vestiarion reads no message in Discord, only the webhook's name and its channel's and server's ids when it is
  connected. **Send test message**, **Disconnect**, and the last error Discord gave are in the same section; Connect and
  **Send test message** allow a few tries a minute. Needs migration 0140.

- **What waits for your accountant, in their console.** Where an owner lets accountants co-sign, the accountant console
  now lists each bill waiting for the accountant's co-sign as **Waiting for your co-sign**, in place of its decision
  item, so it is counted once, and each changed address no one has confirmed as **Address to confirm**. Owners, admins
  and approvers see the addresses to confirm too; a frozen payee waits on an owner or admin, and under the payee lock an
  address the viewer entered or asked for waits on another member, unless no one else can confirm it. A bill already
  co-signed, or one that cannot be co-signed yet, says why. The month's hand-off lists co-signs among the decisions,
  marked `co-sign`. Nothing new to run.

- **The header says when screening lookups fail.** When a live workspace's newest screening lookup failed, the
  Screening row of Workspace status says **Live, last lookup failed** instead of **Live**: new counterparties stay
  unscreened until a lookup works, and the others keep their last verdict. Owners and admins also see on Compliance,
  beside the latest sweep, when a live screening last worked. Both count lookups of the screening provider only: a
  payout address found on OFAC's list calls no provider, so it never makes a failing key look like it works. After a
  key change, both move with the workspace's next agent cycle. Migration 0139 adds the index both read from; they work
  before it runs.

- **Check the screening key on a running deployment.** `/admin/screening`, for the platform team only, shows the
  deployment's screening provider, the address's origin, whether a key is set and which variables are read, and
  **Check now** screens one fictitious company with the deployment's own key: OK or the HTTP status and what it means
  (the key refused, over quota, the provider down), the time and the verdict. It adds no counterparty and writes no
  check or ledger entry, only one log line, never the key. The page also shows the last complete and last failed live
  lookup across workspaces once migration 0139 has run, leaving out OFAC payout-address verdicts, which call no
  provider. `docs/self-hosting.md` now says how to change the key, step by step.

- **Your accountant as the second person on larger bills.** In Settings, under Two approvals, an owner can now choose
  **Let accountants co-sign**. An accountant then sees **Co-sign** on a bill above the figure: it records one of the two
  approvals and never pays, even when another approval stands, so the approval that pays is always an owner's, admin's
  or approver's. Accountants count among the people who can approve bills, so a founder alone with their accountant can
  use two approvals, and they confirm changed addresses as a second person. Off by default; milestones are not
  co-signed. Needs migration 0138.

- **Check a vendor's statement against your books.** On Counterparties, a vendor's **Check their statement** reads
  their statement of account, pasted or as a CSV, and matches each line to your bills and the payments you made them.
  It lists what is missing here (with an Add for each), what is listed twice, amounts that differ, payments of yours
  they have not credited (with the transaction to send them), payments they list that you have no record of, and both
  balances. Owners, admins and accountants can check; nothing is paid or changed.

- **A bank payout's card compares it with USDC.** Before you approve a payout to a vendor's bank account, its card
  shows the invoice, BlindPay's fees taken from it and what leaves the wallet, and what the vendor would receive in
  USDC to a wallet instead: the full amount, no fee taken.

- **Pay a vendor on Arbitrum from Arc mainnet.** Arbitrum joins Base as a chain Arc mainnet pays across to through
  CCTP, in real USDC: give a vendor an Arbitrum address, or let them choose Arbitrum on their payee link. Circle
  quoted about 0.077 USDC to forward a payout there on Oct 22, paid on top of the invoice. A contract from your own
  wallet deployed before Oct 22 pays Base only: Vestiarion reads which chains your contract pays and offers only
  those. Run the migration that allows Arbitrum vendors. The TypeScript SDK 0.3.6 accepts `ARB` for a counterparty's
  chain.

- **A payee choosing their network sees what each costs you.** On a payee link that lets a vendor choose where they
  are paid, each network now says what sending there costs your business, as Circle quotes it when the page opens,
  and that the vendor gets the full amount on any of them.

- **What a payment costs, on the approval card.** Before you approve, each card waiting for Approve and pay shows the
  invoice, an early-payment discount that still applies, the CCTP or Gateway fee for a payee on another chain, what
  leaves the wallet in all, and what the payee receives. On Arc mainnet a note gives Arc's network fee, about 0.00319
  USDC a transaction.

- **Receipts say what the payee got, and save as a PDF.** A shared receipt now lists its amounts: the invoice and
  its number, what an early-payment discount took off, the route's fee, that no fee was taken from the payee's
  payment, what left the business, and what the payee received, read from their chain. **Save as PDF** saves the receipt alone,
  with its signed entry's number and hash. The invoice form has an optional **Invoice number**, filled in when an
  invoice is read from a document, by email, or in Telegram or Slack; imports, captured drafts and accounting
  connectors already brought theirs.

- **ENS names and Basenames in an address field.** Type `northwind.eth` or `northwind.base.eth` where a payee's
  address goes, on Add counterparty or Edit address, and the field shows the address the name points to, with **Use
  this address**. An address typed or pasted shows its ENS name. When the name does not look like the payee's, the hint
  says to check it with them. Only the address is saved, never the name.

- **Payee address changes in the weekly brief.** In a week when a payee's address changed, Monday's email has a
  **Payee addresses** section: a payee frozen because their contact said the change was not theirs, first; the
  addresses changed and confirmed; the payments the agent held for an address; and the contacts asked "Was this you?"
  and what they said. Where the payee lock is off, it suggests turning it on. Such a week is now reason enough to send
  the brief.

- **The payee lock starts on for a new Arc mainnet workspace.** A workspace created on Arc mainnet now has the
  payee lock on from the start, with no wait: a payee's new address is paid only after someone records how they checked
  it, and whoever gave it does not confirm it while someone else can. Its **Get started** checklist explains it in
  **Check payees with the payee lock**, ticked once someone confirms an address under it or changes it. An owner turns
  it off or adds a wait in Settings. Workspaces already on Arc mainnet keep their setting.

- **"Was this you?": the payee's own contact checks an address change.** When a payee's address changes to a new
  one, its billing email on file is asked by email whether they made the change, through a one-time link that needs
  no account. "Yes" shows on the payee's row and confirms nothing. "No, this wasn't me" freezes the payee: its
  address is no longer confirmed, no one can confirm it, and no approval pays it, until an owner or admin checks with
  them and unfreezes it, saying how. Whoever made the change unfreezes it only when no one else can. Owners and admins
  are emailed when it happens. Nothing is asked for a first address, a sandbox, shadow mode or a payee with no billing
  email. Migration `0137_address_change_checks.sql`.

- **Choose the screening service by its settings.** A deployment names the service that screens counterparties with
  `SCREENING_PROVIDER`: OpenSanctions' hosted API, or a self-hosted yente server, each with its address and key.
  Both are held to the same rules, and each verdict, the console and the evidence chain say which one screened.
  A service named without its key or address stops the app at start. `npm run screening:check` screens one name
  with a new key before it is set, and never prints the key. A deployment that sets nothing new screens as before.

- **A payment waits when its invoice asks to be paid somewhere else.** An invoice read from a document keeps the
  address the document asked to be paid to. When that is not the counterparty's address on file, the agent holds the
  payment for a person, naming both addresses, instead of paying silently. **Approve and pay** still pays only the
  address on file and shows the one the invoice asked for; changing the address to it goes through the usual checks,
  and the agent decides the payment again once the two match.

- **The payee lock's evidence pack.** Any member can open it from **Settings**, under **Payee lock**, for a period
  they choose. It shows one row per payout address change:
  - who entered the address;
  - how it was checked and whether by a second person, with the lock's wait;
  - the payments the agent held for its address, and its first payment.

  It answers, from those records, the questions insurers ask about changed payment details. It prints or saves as a
  PDF, downloads as CSV, and downloads as a JSON file carrying every ledger entry it cites, in full, to check offline.

- **Sanctioned payout addresses.** Every cycle checks each counterparty's payout address against the addresses on
  OFAC's SDN list, read from the Treasury every 12 hours in production. An address on it makes the counterparty high
  risk at the next cycle, whatever its name screens as, and a dismissal or a screening again does not clear it while
  the address is listed. Approve and pay, Pay now and the agent refuse to pay it.

- **Work that comes due with nobody acting no longer waits up to 6 hours.** A watch runs every 5 minutes. It starts
  a cycle in a live workspace when the payee lock's wait on a confirmed address ends while a payment is held back by
  it, so the payment is decided within about five minutes. It also runs the scheduled cycle the six-hourly schedule
  missed in a workspace, within about 20 minutes of its time. With nothing due it runs no cycle. The Contractors
  card for a milestone in the wait now says the agent decides within five minutes after it. Turning the payee lock
  off, or choosing a shorter wait, decides what it held back at once.

- **A Content Security Policy, enforced.** Every page now sends one, describing where scripts may come from, where
  data may be sent and which site may frame a page, and browsers block what it does not allow. Where forms may go is
  still report-only, since a tool's consent screen may pass the person on to a sign-in host first. The reports
  production sent while all of it was report-only showed nothing of the site's own blocked: only browser extensions'
  attempts to run code from text. The security page says so.

- **A free address lookalike checker** at [/check-address](https://www.vestiarion.xyz/check-address). Paste the address
  you are about to pay and the addresses you know. It says if the address is made to look like one of them, the
  trick called address poisoning, if a character in it is hidden, from another alphabet or fails its checksum, if it
  is a token contract or a burn address, and if it is on OFAC's sanctions list. It runs in the browser: nothing
  pasted is sent anywhere.

- **`main` is a protected branch.** Every change reaches it through a pull request that has passed CI,
  administrators included, and it cannot be force-pushed or deleted. The security page says so.

### Changed

- **Every deployed contract's source is verified.** The escrow and both versions of the spending limit contract, on Arc
  mainnet and Arc testnet, are verified on Sourcify, with the creation and runtime bytecode an exact match, and their
  source shows on each network's Blockscout explorer. [Contracts on Arc](https://www.vestiarion.xyz/docs/contracts#verified-source)
  lists each one with its links, and says how to verify a contract a workspace deploys later.
- **`npm run screening:check` never prints an address past its origin.** When the provider's error quotes the address
  it was asked for, or the key, the command now prints it with the key and everything after the address's origin
  taken out.

- **A guide to the evidence pack and shared receipts.** [Share the evidence pack and
  receipts](https://www.vestiarion.xyz/docs/guides/evidence-and-receipts) walks a business owner or their accountant
  through the payee lock's evidence pack: choosing a period, reading each address change, what each insurer question
  is answered from, the PDF, CSV and signed JSON, and checking the JSON offline. It then shares a payment's receipt:
  what the payee sees, the amounts and who paid the fees, the three checks, saving it as a PDF, and making a new link
  or stopping one, with who may do each. The evidence pack's page links it beside its title.
- **Delete account moved out of the account menu, into Settings.** The menu you open to switch workspaces or sign
  out no longer holds a red row one slip below **Sign out**. **Delete account** is now under **Danger zone** at the
  end of a workspace's **Settings**, for every member, and of a new **Your account** page, which **Account settings**
  in the account menu opens, with or without a workspace. The dialog and its rules are unchanged.
- **Bills & receivables opens faster.** The page used to read its data one piece after another, each waiting for the
  one before even when it did not need its answer. It now asks for everything that does not depend on something else
  at once, starts each remaining read the moment what it needs is in, and reads the workspace's members and each
  accounting tool's connection once instead of up to five times and twice. With about a hundred invoices the whole page
  should arrive in well under a second, down from up to three. What it shows is unchanged.

### Fixed

- **Co-sign only where a co-sign can count.** An accountant's card in Approvals offered **Co-sign** on a bill held for a
  shadow-mode verdict, which was then refused, and on bills two approvals already covered. It now shows Co-sign only
  where a co-sign can still help pay, and for the usual refusals says why in its place: waiting for a verdict, someone
  disagreed with it in shadow mode, being decided right now, screened high risk, a payee with no payment address yet
  where payments are real, a frozen payee, or an address to confirm or still in the payee lock's wait. A few are still
  refused when Co-sign is clicked, with the reason then, such as the first payment to an address the accountant
  confirmed that no member answers for alone.

- **Chats say why code stopped a bill.** The bills waiting for approval in a Telegram chat's message, in a Discord
  channel's message and in `/waiting` gave each bill the first sentence of the agent's reasoning, even when a check in
  code refused the agent's payment or held it for want of cash, so a held bill could read "held: The invoice is due
  today, so I am paying now." Such a bill's line now says what stopped it, in the words its row on Bills & receivables
  uses, such as "Code stopped it: the payment address changed recently, and the payee lock makes it wait." A bill code
  held because the operating wallet did not hold the cash for the agent's payment now says so on its row on Bills &
  receivables too, rather than the agent's reasoning; a bill the agent held itself while cash was short still gives its
  reasoning. A bill a check in code stopped also kept saying so on its row only until the agent escalated it to a person
  for waiting too long or past its due date; it now says so after that too. When Vestiarion cannot read why, the line
  gives the agent's sentence, as before.

- **Approvals and Contractors on a phone.** At a phone's width the approval card showed only the start of the address
  **Approve and pay** sends to; it now shows the whole address. The buttons that decide a payment (Approve and pay,
  Reject, Return to agent, Add details, a shadow-mode verdict, and a held milestone's Pay now and Close without paying)
  are a thumb's size there, with Approve and pay across the card. On Contractors, what needs you and what was paid
  each take a row, so the milestones start sooner, a milestone's date is no longer cut off, and the line at the foot
  of each page wraps. Nothing changes on a wider screen.

- A live workspace on Arc testnet said **Payments live** in its header, as one on Arc mainnet does. It now says
  **Test payments live**, and Arc mainnet **Real payments live**, and the lines about where an approved or agreed
  payment goes name test USDC or real USDC.
- On a window shorter than the Settings contents beside the sections, the last groups (Security, Danger zone) were cut
  off and could not be reached. The contents now scroll within the window, and follow the section being read.
- A payment whose first send never reached Circle, and that the agent then did not send again because the payee
  lock's wait was running, is now decided again once the wait ends. Before, it stayed held until a person approved it.
  The same goes for one not sent again because its payee's new address was not confirmed, once someone confirms it,
  and for a first payment to an address only one person stood behind, once a second person does. It is paid on the
  same payment record, under the same key, so it is never paid twice. A payout to another chain held this way still
  waits for a person, since Circle may still hold its first send.

## [0.1.0-beta.12] - 2026-10-20

### Added

- **Payee lock.** An owner turns it on in **Settings**, under **Payee lock**, to make confirming a changed payout
  address a recorded check by a second person.
  - **Confirm address** asks how the address was checked, the contact used, and whether that contact was on file before
    the new address arrived. This is optional with the lock off and required with it on.
  - With the lock on:
    - whoever entered or asked for the address cannot confirm it while someone else can;
    - approving a payment no longer confirms its address;
    - an optional wait of 4 to 72 hours keeps a changed address from being paid, confirmed or not. The agent holds the
      payment, then decides it again when the wait ends. A verified milestone waits too, and its card on
      **Contractors** reads "Payee lock wait" with the time the wait ends.
  - Counterparties now warns about an address that is the same as another payee's, or that looks like it (the same
    first 6 and last 4 characters). It also warns about a changed address that looks like one the same payee had or was
    paid at before, which is how address poisoning usually works.
  - Each check is signed with the confirmation. Migration `0135_payee_lock.sql`.

### Changed

- A milestone whose release was already sent reads "Payment in flight" on **Contractors**, not "Address to confirm",
  if its contractor's address changed meanwhile: the agent completes a sent release whatever the address now is.

- Public payee, supplier, payment, receipt and statement pages share the landing's visual system: readable paper
  records, consistent headings and spacing, and larger touch areas on phones. Sign-in, open numbers and the docs'
  header and footer use the same foundation. Existing forms, payment checks, quoted labels, numbers and redirects
  keep their behaviour; a payee's accepted answer still moves directly to the next step and focuses its heading.
  The sign-in card ends at its button: the empty line kept under it for a message is gone until there is one.

- **Pages and actions answer sooner.** The app's server now runs in Tokyo, beside its database, instead of in
  Washington. Every database call used to cross the Pacific and back, and a page or an action makes many of them one
  after another, so a payee link's step or a workspace page waited seconds for it.

- The landing hero explains the recorded schedule, coded hold and human approval beside their own entry links, with
  the confirmed CCTP fee, actual app navigation labels and text of at least 12px in narrow panes. Hero and the detailed
  journey choose the same bill with a complete decision, hold, approval and payment story; direct is the fallback
  when neither candidate is complete. The remaining bill appears separately in “Another team payment”.

- The landing follows one bill through the agent's checks, rules and payment, with a clearer application view and
  recorded evidence from the Vestiarion team's own workspace. Available ledger entries have signature checks and
  payments link to the relevant Arc or Base explorer; missing evidence stays unknown. Migration
  `0134_landing_team_journeys.sql` adds the read-only team evidence projection.

### Added

- **A payee sends its invoice, and picks where it is paid, through its payee link.** Creating a payee link on
  **Counterparties** now offers two boxes, both off by default: **Also ask for their invoice**, and, for a vendor with
  no address yet on a network that pays more than one chain, **Let them choose where they are paid** (not while a
  milestone or a bill in another currency than USDC is open for it). The payee then chooses the chain its wallet
  receives USDC on before giving its address (Arc mainnet or Base; Arc testnet or a Sepolia chain); the chain is
  written with the address, waits for the same confirmation, and is named beside the address on Counterparties. A
  payee with an address of its own on file can keep it instead. The invoice (its number, the amount in USDC, the due
  date, and optionally a note of plain text and a PDF or text file, read for its text with no model and never stored)
  waits on Bills under **Waiting for review** as "Invoice from *payee*" until a member adds it as a bill they entered,
  or discards it, and the owners and admins get one email. A link takes one invoice; **Revoke** stops a used link
  still waiting for it, and so does a newer link for the payee. The new payee check now counts an address as paid only
  on the same chain. Signed as `payee_invoice_submitted` and `counterparty_address_kept`, and
  `counterparty_address_changed` records the chain. Ask every payee, Pay a freelancer and the API make links as before.
  Migration `0133_payee_link_invoices.sql` adds the link's options, the drafts' new source and the functions behind
  them. [Guide](https://www.vestiarion.xyz/docs/guides/first-payment#ask-a-payee-for-their-address).

- Shared public typography and section spacing for the bill journey direction, with accessible blue and dark sections,
  a flat card elevation and reusable headings. The existing app, email and docs palette and control sizes are preserved.

### Fixed

- **Pay early for a discount shows in a workspace with no reserve.** Bills & receivables could not read its early-payment
  offers there, so the section never showed and each load logged an error. Such a workspace earns nothing by keeping
  the cash, so each bill now suggests the 0.5% floor, and the line saying what it is worth names no reserve. No
  migration.
- **A payee link moves on as soon as the payee sends its address.** On a link that asks for the invoice, sending the
  address left the page on Step 1 with "Thanks. *business* will confirm your address before paying you." until the
  payee reloaded it, so a payee could think they were done and never send the invoice. The page now shows **Send
  *business* your invoice** as soon as the address is accepted, and keeping the address on file moves on the same way.
  After **Send my invoice**, the next step shows as soon as the invoice is accepted, without waiting for the page to
  load again. No migration.
- **A payee's page answers before the business's email goes out.** Sending an address or an invoice through a payee
  link waited for the email to the owners and admins before the page moved on, about five seconds for an invoice. The
  email now goes out just after the payee's answer.
- **Ask for address names the payee's chain.** Its dialog said the payee enters their own Arc address, also for a
  vendor paid on Base. It now names the chain the vendor is paid on.

## [0.1.0-beta.11] - 2026-10-19

### Added

- **Pay a vendor on Base from your own wallet.** A workspace that pays from the owner's own wallet, through its
  spending limit contract, can now pay a vendor on Base too. Version 2 of the contract adds `payAcrossChains`: the
  agent's wallet asks it to take the payment and its CCTP fee from your wallet, count both against the daily and 7-day
  figures, and burn them for Base, so the agent's wallet still never holds your USDC. The contract only burns for Base
  on Arc mainnet, refuses a fee above 10% of the payment or 2 USDC, and keeps nothing after a call. It is not audited.
  Every new setup deploys version 2. A workspace set up before keeps paying through version 1, and **Go live** offers
  its owner the upgrade: deploy the new contract, approve it and revoke the old one from a browser wallet, or all of it
  with one passkey confirmation. The upgrade waits for any payment in flight. Signed as `spending_limit_upgraded` and
  `spending_limit_revoked`. Migration `0132_spending_limit_v2.sql` adds the contract's version to its row.
  [Guide](https://www.vestiarion.xyz/docs/guides/go-live#upgrade-your-contract-to-pay-other-chains).

- **Pay a vendor on Base from Arc mainnet.** A workspace on Arc mainnet can now pay a vendor's USDC address on Base,
  where most contractors who want USDC already hold it. The operating wallet burns the USDC on Arc through Circle's
  CCTP and Circle mints it to the vendor on Base; the fee, about 0.054 USDC when checked, comes on top of the invoice,
  and the payment counts as paid once it is minted on Base. It runs from a workspace on its own Circle account, and from
  your own wallet through version 2 of its contract (above). Choose **Base** under **Chain** on Counterparties. The database allows the new chain through edits to two
  existing migrations, which `db:migrate` re-runs. A vendor paid on another chain can no longer be given a milestone:
  milestones are released on the workspace's own chain, so its USDC would have gone to that address on Arc. A release
  of one made before is held. A live slice now carries a vendor on Base Sepolia as a vendor on Base, without the
  address. The TypeScript SDK 0.3.5 accepts `BASE` for a counterparty's chain.
  [Guide](https://www.vestiarion.xyz/docs/guides/first-payment#pay-a-vendor-on-base-from-arc-mainnet).

- **A reminder when a workspace stops.** A workspace opened by someone outside the team that has no real bill a day
  later gets one email, **Your agent has no bill to work on yet**: the ways to give the agent a bill (**New**, then
  **Bill to pay**; **Import a list**; forwarding bills to the workspace's own address), and **Load sample data** in a
  sandbox that can load it. A workspace in shadow mode whose agent's decisions still wait for a first verdict three
  days on gets one email saying how many wait. Each goes once per workspace, to the owners, admins and approvers who
  keep its emails on, never about a workspace opened more than 30 days ago; the agent tick sends them, since its
  scheduled cycles reach only live workspaces and a new one is a sandbox. Signed as `activation_nudge_sent` (or
  `activation_nudge_failed`, up to three tries in all). No migration.
  [Guide](https://www.vestiarion.xyz/docs/guides/workspace#a-reminder-if-you-stop).

- **Bring in a second person.** While one person runs a workspace, Treasury asks an owner or admin, once the agent has
  decided a real bill, to invite an approver (so a first payment to an address they gave goes to someone else) and
  their accountant, each from one email field, through the usual invitation. **Not now** hides it for 30 days in that
  browser. The weekly summary of a one-person workspace ends with a link to invite them, and `member_invited` says
  where an invitation came from with `via`. No migration.
  [Guide](https://www.vestiarion.xyz/docs/guides/workspace#bring-in-a-second-person).

- **Ask every payee for an address at once.** On **Counterparties**, owners and admins see how many vendors and
  contractors have no address of their own, mirror addresses included, and choose **Ask N for an address**. Each gets
  its own one-time payee link, emailed to its notice email where it has one, and the rest are shown once to copy; a
  workspace sends at most 100 such emails a day, and a sandbox none. Every address that comes in still waits for a
  person to confirm it. Signed as `payee_addresses_requested`. No migration. [Guide](https://www.vestiarion.xyz/docs/guides/first-payment#ask-every-payee-at-once).

### Changed

- **The landing page is lighter, still at rest, and its sample bill checks itself.** Its links to the docs and guides
  now load their page when you open one, not in the background as each scrolls past: those background loads were 570
  KB of the 626 KB a full scroll of the page fetched ahead. The call to action, sign-in and how the agent decides still
  load ahead. The hero's two background tints no longer drift, so nothing on the page moves at rest, and the marker
  under "Who it's for" and the developer tabs now glides to the tab you choose, or moves at once with reduced motion.
  The sample bill beside the headline now plays out once, the way the agent works through a bill: it reads the bill,
  ticks its four checks one by one, only then proposes paying it and waits for your verdict, and the next bill is held
  by a rule in code. It is done in 2.5 seconds and does not repeat. Where the card sits below the text, on a phone or in a narrow
  window, each line prints as you scroll to it, so its checks tick where you are looking, and with reduced motion each
  line fades in where it stands, in the same order. Under it, **See a real decision and its transaction** leads to the
  real payment in the proof.

- **The pages and emails your counterparties get say who sent them.** The supplier payment status, payee link, receipt,
  early-payment offer, customer discount, request for more time, pay link, customer statement and shared report pages
  end with "Sent with Vestiarion, the AI agent for bills and payments." and a link to Vestiarion's site, and the
  emails sent to suppliers, payees and customers link to it in their footer. The link is tagged with the kind of page
  only, never the business, the person or an amount. Email footers now describe Vestiarion as the AI agent for bills
  and payments. No migration.

- **The landing page's developer section shows real code for each way in.** "Runs where you already work." now says
  it is for builders, what a key can do, that every check still applies and nothing it reaches approves or pays, and
  that each write is signed into the ledger. Beside it, the API, the SDK and MCP each show the snippet their guide
  gives, highlighted and no longer typed out, with a copy button and the guide that goes further. **Read developer
  docs** opens the quickstart, and **View on GitHub** the repository.

- **The landing page's integrations show what a connection does, not only that it exists.** "Keep your tools.
  Vestiarion connects to them." now leads with Xero and QuickBooks Online, each saying what comes in and what goes
  back: Xero books each payment against its bill once a person approves the entry, and QuickBooks Online is read-only,
  with sandbox companies for now. Under them, "From your existing tools to a controlled payment." follows a Xero bill
  through review, the rules, payment on Arc and the booking back. The other tools sit in three compact rows, GitHub and
  Invoice Capture for Chrome among them, then Arc and Circle as what every payment runs on. **Explore all integrations**
  leads to a new docs page, [Every integration at a glance](https://www.vestiarion.xyz/docs/guides/integrations): one
  table of what each tool brings in, what it writes back and who allows that, and what none of them does.

- **The landing page's safety section says who decides what, and shows one real refusal.** "The AI suggests. Your rules
  decide." now sets out three principles, each saying what holds it: your team sets the limits, roles and
  approvals; rules in code check every payment before it is sent, with Arc mainnet's spending-limit contract as the
  one onchain bound; and every decision, approval and hold is signed into the ledger. Under them, "What happens when a
  rule fails?" follows a real decision in a demo workspace in shadow mode on Arc testnet: the agent proposed a 50.00
  USDC payment, the daily spending limit refused it, and nothing was sent. **Explore all safety controls** leads to the
  controls guide.

- **The landing page's proof leads with one real payment you can check.** "Don't take our word for it." now opens on
  the first payment a team workspace made on Arc mainnet: the agent decided to pay a 0.10 USDC bill, code held it as a
  first payment to a new address, a second member approved it, and it was paid through the owner's spending-limit
  contract. Each step has its time, beside the transaction's facts and "Verify on Arc Explorer". The open numbers
  follow in three groups, customer activity, the agent's decisions and payments settled, each network on its own, with
  the agent's latest decision and its signature check under the decisions. The section is about a fifth shorter on a
  wide screen, and the landing reads only the numbers and the latest decision for it.

- **The landing page's questions, rewritten for the owner deciding whether to trust it.** They now ask what a business
  asks first: whether it can try Vestiarion without real money, who controls the money and approves payments, what pays
  on its own, what happens when a payment fails, whether it fits the tools it uses, whether it needs crypto, what it
  costs and who sees its bills, each answered in a few sentences with the guide that goes further. The questions read as
  one list with thin dividers and a plus that turns to a minus, one open at a time; the heading stays in view beside them
  on a wide screen, with the docs and a way to reach the founder on GitHub.

### Fixed

- **Nothing on the landing page stays hidden after a jump.** A section you jumped past, with a link to Proof, the End
  key or a fast scroll, stayed invisible until you scrolled back up to it; it now shows at once, and one you reach just
  after the page loads no longer fades out before it fades in. The open numbers no longer nudge the words beside them
  while they count, a figure under 10 fades in instead of counting, and with reduced motion every figure fades in where
  it stands.

- **Docs tables keep names and codes whole.** A table in the docs no longer squeezes a column until a name such as
  QuickBooks or a code such as `invalid_request` breaks in the middle: a cell breaks only between words, its code stays
  on one line, and a table wider than the screen scrolls inside its own frame. Across the 36 docs pages with tables,
  words split over two lines went from 54 to 3 on a laptop and from 126 to 8 on a phone, each of those at a hyphen.

- **Get started sees the USDC in your own wallet at once.** Right after **Go live**, a workspace paying from the
  owner's own wallet could read "Your wallet holds no USDC the agent can move" on the console's checklist while
  **Settings** showed what the agent could move. The console stored that figure only after the agent's first cycle or
  its balance read. While the stored figure is 0, **Fund it with USDC** now reads what the agent can move from the
  chain, as **Settings** does: your wallet's USDC, or the approval if that is less.
  [Guide](https://www.vestiarion.xyz/docs/guides/go-live#path-c-your-own-wallet).

## [0.1.0-beta.10] - 2026-10-18

### Added

- **Start the live slice from shadow mode.** Once a business trusts the agent in shadow mode, an owner ticks the vendors
  to pay in real USDC under the report's **Before a live slice** and opens a workspace on Arc mainnet with them: name,
  payment limit, notice email and purchase orders carried, a vendor's own confirmed Arc address waiting to be confirmed
  again there, a mirror address or one on another chain never carried. It carries no bill and moves no money; the new
  workspace goes live from its Settings, and the report's last step names it and ticks once it is live. Signed as `live_slice_started`. No migration.
  [Guide](https://www.vestiarion.xyz/docs/guides/report#start-the-live-slice).

- **Change which bills the cash goes to first.** When the cash cannot cover every bill due soon, the **Payment plan** tab
  now shows the agent's order under **Which bill first**: each bill paid first or waiting, its reason, who set the order,
  and what the written policy would pay first. An owner, admin or approver moves bills up or down and saves; the agent
  keeps that order while the bills stay the same and for those still due once some are paid, decides at once the bills
  it moves, and never pays more than the cash holds. Whoever entered a bill cannot move it ahead on their own. The order
  is signed as theirs, as `cash_priority_set`. No migration.
  [Guide](https://www.vestiarion.xyz/docs/guides/payment-plan#change-the-order).

- **Show a supplier when it will be paid.** An owner or admin can send a vendor a link to its own bills: where each one
  stands (received, being reviewed, the day it is set to be paid, on its way, or paid),
  what is still to be paid in each currency, and each payment's transaction on Arc. It needs no account, never says why
  a bill is held, and shows nothing else of the workspace; in shadow mode it shows no bills. One link per vendor works
  for 7, 30 or 90 days, made and stopped on the Bills tab under **Supplier payment status**. It needs migration `0131`.
  [Guide](https://www.vestiarion.xyz/docs/guides/supplier-status).

### Fixed

- **The reasons for which bill first name each bill.** The agent's reasons on the **Payment plan** tab, and on a waiting
  bill's card, sometimes named bills by an internal ref ("pairs with B3") and wrote amounts with a dollar sign ("$45").
  They now name the payee and amount in USDC ("Cobalt Cloud 45.00 USDC"). No migration.

- **The agent no longer says a supplier offered more time.** When ordering the bills, it read the count of requests for
  more time it had sent a supplier as the supplier offering it. The count is now given as the requests the agent sent.

- **Whoever entered a bill cannot put it first while the cash covers none.** The order's maker-checker only refused when
  a bill the person entered moved into the part the cash covers today, so with little cash they could put their own bill
  first and it was paid first once cash came in. It now refuses any move of that bill ahead of one it was behind, unless
  they are the workspace's only approver.
  [Guide](https://www.vestiarion.xyz/docs/guides/payment-plan#change-the-order).

- **A bill that waited for cash is paid once the agent chooses it under the same bills.** When more cash let the agent
  keep a bill it had made wait, without any bill changing, that bill stayed held until cash covered every bill; it is now
  decided again at once.

- **Every live workspace gets its scheduled cycle again.** The cycles every six hours ran one workspace after another,
  and with twelve live workspaces they outran the five minutes they are given: the last ones in name order got no
  scheduled cycle at all. Four now run at once, and a cycle that could not finish in time is left to the next run
  instead of being cut off. No migration.

## [0.1.0-beta.9] - 2026-10-18

### Added

- **The agent chooses which bills to pay first when the cash cannot cover them all.** Bills used to be paid in date
  order: the one due first took the cash, and the rest were held. Now, when the bills due within 14 days add up to more
  than the cash, the model orders them by what costs the business most to pay late (a service it runs on, a discount
  about to end, a supplier who will not wait), saying why for each, with the written policy's date order as its
  reference. Code pays them in that order only while the cash lasts, holds the rest for a person, even one the model
  would pay, and reopens a held bill the agent chose to pay. The choice is signed once as `cash_priority_set` and told in
  the console, Telegram and Slack, and kept until a bill or the cash changes. No migration.
  [Guide](https://www.vestiarion.xyz/docs/guides/payment-plan#which-bill-first-when-the-cash-cannot-cover-them-all).

- **The weekly brief in shadow mode.** A business in shadow mode now gets the Monday brief too, about its verdicts
  instead of cash: the decisions the agent made on its bills, the verdicts given and how many agreed, the agreed bills
  paid on Arc testnet, and the agreement since shadow mode began ("you agreed with the agent on 8 of 8"). It says the
  business's own money did not move. **Send me this week's summary** works there too.
  [Guide](https://www.vestiarion.xyz/docs/guides/shadow-mode#5-see-how-often-you-agreed).

- **The agent's weekly brief.** On Mondays, after the first scheduled cycle, each owner, admin and approver who keeps
  payment emails on gets a summary of the week: what the agent paid, what customers paid and how many decisions it
  made in the last 7 days, what waits for them, what leaves in the next 7 days, and whether the cash covers the next 30
  days or when it runs short and by how much. A quiet workspace gets none, nor does one in shadow mode. **Send me this
  week's summary**, under Notifications in Settings, sends it at once to your own address. The ledger records
  `weekly_brief_sent`. No migration. [Guide](https://www.vestiarion.xyz/docs/guides/payment-plan#the-week-by-email).

- **A short video for each main flow.** Twelve more guides open with a narrated walkthrough recorded in the live
  product, two minutes or less each, with its transcript: your first decision, your first payment, shadow mode, how
  payments are controlled, going live, getting paid by a customer, early-payment offers, paying a contractor, bills from
  QuickBooks and Zoho Books, bills that arrive on their own, bank payouts, and evidence with the audit export. The docs
  Overview and the README list them all. In the app, a section's "Docs" link to one of these guides is followed by
  "Watch" and the video's length, and so is the getting-started checklist's "Read the guide"; Collections and
  Approvals gain their "Docs" link. [Watch them](https://www.vestiarion.xyz/docs#watch-it-work). The demo and the product
  tour are voiced again, with USDC said letter by letter, and the README links the new uploads.

- **The agent tells you before the cash runs short.** Each cycle it works out the same 30 days the console's cash
  outlook shows, and when the wallet will run short it says once, in the console, Telegram and Slack, how much is
  needed and by when, what customers owe by then, and what it is already doing: bills held for want of cash, requests
  for more time and customer discounts open. It says it again only when the first short day comes earlier, the amount
  grows by at least 1 USDC and a tenth, or a week passes, and says when the cash covers everything again. A new cycle
  stage, `cash_alert`, after `term_requests`; the ledger records `cash_short_ahead` and `cash_short_cleared`. Not in
  shadow mode. No migration. [Guide](https://www.vestiarion.xyz/docs/guides/payment-plan#when-the-cash-will-run-short).

- **Scheduled payments are checked against the cash ahead.** A scheduled bill used to wait, undecided, until its day,
  even when a bill due earlier had since taken the cash it was counting on; it was then held on its day, too late to
  act. Each cycle the agent now measures every USDC bill scheduled for a later day as the written policy does, and
  decides again now one the cash will not cover then. Held days ahead, it is decided again once cash comes in, and the
  agent can ask the supplier for more time and offer customers a discount before the day comes. A bill a person moved
  from the payment plan keeps its day. The activity toasts, Telegram and Slack say "set for Oct 23: the cash will not
  cover it then". Such a bill is never paid now ahead of what falls due first, and a bill held behind one that is paid
  later reopens once the money for it is there. The customer discount shortfall now counts what is set for bills
  scheduled before the held ones fall due, and the reserve. No migration. [Guide](https://www.vestiarion.xyz/docs/guides/payment-plan).

- **Suppliers can propose fewer days on the agent's request for more time.** On the request's page, beside Agree and
  Decline, a supplier may propose fewer days. The agent answers at its next cycle: it accepts when the new date is one
  the business can keep, with what it holds and what customers owe by then, and declines otherwise rather than promise a
  payment it would miss; the model decides, the written policy is its reference. Accepted, the due date moves by those
  days. The supplier gets the answer by email, and each step shows in the activity toasts, Telegram and Slack. It needs
  migration `0130`. [Guide](https://www.vestiarion.xyz/docs/guides/more-time#if-the-supplier-proposes-fewer-days).

- **Requests for more time, followed up.** When money comes in before a supplier answers, or the bill is no longer
  held for want of cash, the agent withdraws its request for more time and emails the supplier that it no longer needs
  it, so no one agrees to a later date the business does not need. It keeps doing so after the requests are turned off.
  Each request, answer and withdrawal is now told in the activity toasts, Telegram and Slack. A request withdrawn
  before its email went no longer stops its bill being asked about again.
  [Guide](https://www.vestiarion.xyz/docs/guides/more-time#when-the-request-is-no-longer-needed).

- **The agent asks suppliers for more time when cash is short.** An owner or admin turns it on in More time when cash
  is short on Bills & receivables, with the most days the agent may ask for (3 to 30). When the operating wallet cannot
  pay a bill falling due within two weeks, the agent emails the supplier a one-time link asking for the same amount on
  a later day; the model picks the days and code keeps them within your most. A supplier who agrees moves the due date,
  and the agent decides the bill again; one who declines leaves it as it was, for a person. In a sandbox, the requests
  go to the member who turned them on. It needs migration `0128`.
  [Guide](https://www.vestiarion.xyz/docs/guides/more-time).

- **The agent offers customers a discount to pay early while cash is short.** When bills are held because the operating
  wallet cannot pay them, an owner or admin can let the agent offer customers a small discount, up to the most they set
  (0.5% to 5%), to pay an open invoice within 5 days. The model picks which invoices and how much within bounds code
  sets; the customer accepts from a one-time link, pays the lower amount through the invoice's pay link, and the agent
  matches it as any payment. The invoice's amount never changes, and after its pay-by day the discount lapses. It needs
  migration `0129`. [Guide](https://www.vestiarion.xyz/docs/guides/customer-discounts).

### Changed

- **The landing page's proof says which rule decides.** A paid bill now reads "Rules in code passed it" first, then
  whether the written policy agreed, "kept only to compare" when it would have decided otherwise. The latest decision's
  badges read "Rules in code" and "Written policy, to compare", and one sentence says the rules in code decide while the
  written policy never pays or blocks. Earlier decisions list three, with the latest refusal by code among them when
  there is one. The FAQ says how long it takes to start (about five minutes) and what it costs: trying it is free, there
  is no published price yet, and a live payment carries only its network fee, less than a cent on Arc.

### Fixed

- **The agent no longer guesses how a supplier answered earlier requests for more time.** Choosing which bills to pay
  first, the model was told how many requests a supplier was sent, agreed to and declined; in the live test it read a
  request the agent withdrew, and a counter the agent declined, first as the supplier's yes, then as its no. It is now
  told each outcome, and to say only what the counts show.

- **Public receipts and evidence pages check Arc testnet again.** Arc's public testnet RPC is now
  `https://rpc.testnet.arc.io`; the old `rpc.testnet.arc.network` name stopped resolving, so receipts said one check
  could not be made and "Why it was paid" could not open the payment. Every Arc testnet read made without
  `ARC_RPC_URL` set (receipts and evidence, USYC, escrow, EURC and bank payout balances, network fees, spending limits,
  and the browser wallet's network switch) now uses the new address. No migration.

- **The agent no longer reads a request it took back as the supplier's no.** Weighing a request for more time, the
  model was told how many earlier requests a supplier got, agreed to and declined, but not how many the agent itself
  withdrew; in a live test it read one withdrawn request as a second decline. It is now told those too, and a request
  withdrawn before its email went no longer counts as one the supplier got.

- **A supplier whose counter the agent declined can be asked for more time again.** The agent's no to a counter was
  counted as the supplier declining, which kept the agent from asking that supplier about any other bill for 30 days.
  Only a request the supplier itself declines now waits.

- **Leaving Bills & receivables no longer asks about a bill already added.** After New ▾ added a bill or an invoice,
  the form cleared itself, a select going back to its default counted as an edit, and the browser asked "Leave site?".
  The form now stays clean after a save until something is typed into it again.

- **The agent no longer adds up the cash for a request for more time itself.** In a live test, the model skipped asking
  a supplier for more time because it compared what customers owe with the bill alone, though that and the cash on
  hand covered it two days after the due date. Code now works out when the bill is covered and gives the model that,
  for a new request and for a supplier's counter.

## [0.1.0-beta.8] - 2026-10-17

### Added

- **Early-payment offers in a sandbox.** A sandbox's suppliers are sample data, so the agent used to make no offers
  there. Now it sends them, and its answers to counters, to the member who turned the offers on, who answers as the
  supplier. The emails say "[Sandbox]", payments are simulated, and the sample data adds a bill due in three weeks for
  the agent to offer. [Guide](https://www.vestiarion.xyz/docs/guides/early-payment-offers#try-it-in-a-sandbox).

- **The early payment the agent negotiates, told as it happens.** The activity toasts, the Telegram chats and the
  Slack channel now tell each step: the offers the agent made and who decided them, a supplier's acceptance or counter,
  the agent's answer to a counter (with code's reason when code declined it), and an offer it withdrew. A person's own
  offers, and bills the agent chose not to offer, are not told.
  [Guide](https://www.vestiarion.xyz/docs/guides/early-payment-offers#following-along).

- **What the early-payment offers came to, and offers kept covered.** Pay early for a discount says how many offers
  were made (by the agent among them), accepted (after a counter among them) and declined, and what the bills paid early
  saved, as an amount and as a yearly rate on the cash paid early. And the agent withdraws its own open offers, the
  largest first, when the cash left after what falls due this week no longer covers every offer out, so it never
  promises a supplier a payment today it could not make. A person's offer is never withdrawn by the agent.
  [Guide](https://www.vestiarion.xyz/docs/guides/early-payment-offers#what-the-offers-came-to).

- **Suppliers can counter the agent's early-payment offers.** On an offer the agent made, the supplier may propose a
  smaller discount instead of accepting or declining. The agent answers it at once: code lets it accept only while its
  offers are on, the bill is unchanged, the counter beats what the cash would earn in the reserve by the due date, and
  the operating wallet can pay it today; the model decides within that. An accepted counter goes on the bill and is
  paid the same day, after every check; either way the supplier gets the answer by email. Needs migration `0127`.
  [Guide](https://www.vestiarion.xyz/docs/guides/early-payment-offers#when-the-supplier-proposes-a-smaller-discount).
- **The agent makes early-payment offers.** An owner or admin lets the agent make the offers itself, with the most it
  asks. Each cycle, after it decides its bills, it weighs each bill it scheduled for a later day, in USDC, a week or more
  from its due date, never offered before, whose supplier has an email on file and declined no offer in 30 days, where
  the operating wallet can pay it today. The model decides whether to offer and what discount to ask, between the
  suggestion and the ceiling, and the agent emails the supplier the link in a fixed template; an offer whose email does
  not go is withdrawn. At most 3 a cycle, never while the agent is paused. Needs migration `0126`.
  [Guide](https://www.vestiarion.xyz/docs/guides/early-payment-offers#let-the-agent-make-the-offers).
- **Early-payment offers.** Bills & receivables lists the bills the agent will pay later under Pay early for a discount,
  each with the discount worth asking for paying today, twice what the cash would earn in the reserve by the due date.
  An owner or admin offers it to the supplier through a one-time link, kept only as a hash. If the supplier accepts, the
  discount goes on the bill, ending today, and the agent pays the discounted amount at once, after every check any bill
  gets; the supplier can also decline, and the offer can be withdrawn. Needs migration `0125`.
  [Guide](https://www.vestiarion.xyz/docs/guides/early-payment-offers).
- **Bills paid to a vendor's bank account in Mexico.** An owner sets the workspace up for bank payouts from Settings,
  accepting BlindPay's terms on BlindPay's page, and an owner or admin gives a vendor its CLABE on Counterparties. That
  vendor's bills are then paid to its bank account in pesos over SPEI, through BlindPay, from the workspace's USDC on
  Arc: the CLABE is checked before BlindPay sees it, and only its bank and last four digits are kept. The agent decides
  on the bills as on any other, and a person approves every bank payout, after the approval card shows what the vendor
  receives by BlindPay's quote. A payout takes exactly the bill's amount or sends nothing, is asked for under the
  payment's own key, so BlindPay makes it once, and one BlindPay refunded is paid again only by a person. In
  this version a workspace is set up on BlindPay's development instance, with BlindPay's test business values; on Arc
  testnet BlindPay takes its test token, USDB, which an owner or admin mints to the operating wallet from the Bank
  payouts card (Mint 100 test USDB), and a payout is refused before the approve when the wallet holds too little of the
  token BlindPay takes. It needs
  `BLINDPAY_API_KEY`, `BLINDPAY_INSTANCE_ID` and `BLINDPAY_WEBHOOK_SECRET` and migration `0124`.
  [Guide](https://www.vestiarion.xyz/docs/guides/bank-payouts).
- **Won deals from Zoho CRM.** An owner or admin connects a Zoho CRM organization from Settings, and its won deals come
  in with their accounts and contacts under Deals on Bills & receivables; Plan collections fills in the New deal form
  from one, and nothing is planned until a person confirms it. A deal is won when its pipeline counts its stage as Closed
  Won (or, where the pipelines cannot be read, by the stage's name); open deals are listed as not won yet, and lost ones
  never come in. A planned deal changed in Zoho CRM afterwards (its amount, its closing date, a lost or open stage, or
  deleted) says so on its page, for a person to change the deal or keep it as it is. It works in each of Zoho's data
  centers but China's, reading only from the one the account lives in, and several workspaces may connect the same
  organization. Read only: nothing is written to Zoho CRM, and the deals are read every 15 minutes and on Sync now. It
  uses the Zoho client Zoho Books does (`ZOHO_BOOKS_CLIENT_ID` and `ZOHO_BOOKS_CLIENT_SECRET`, or `ZOHO_CRM_CLIENT_ID`
  and `ZOHO_CRM_CLIENT_SECRET` when both are set), with its own redirect URI, and needs migration `0123`; until it runs,
  the card says Zoho CRM is not set up on this deployment yet. [Guide](https://www.vestiarion.xyz/docs/guides/zohocrm).
- **Bills from Zoho Books.** An owner or admin connects a Zoho Books organization from Settings, and its open bills
  (open, overdue, partially paid or approved, due or dated in the last 90 days or later) come in for review on Bills &
  receivables, through the same check as a bill list; each becomes a payable only when a person adds it, and the agent
  decides it as any other. Drafts and bills pending approval never come in. A bill paid or voided in Zoho Books after it
  was added is flagged, and one partly paid comes in at what is left. A bill deleted in Zoho Books is not seen, since
  Zoho Books does not say when one is, and the guide says so. It works in each of Zoho's data centers but China's,
  reading only from the one the account lives in; a person with several organizations picks one, and several workspaces
  may connect the same organization. Read only: nothing is written to Zoho Books, and the bills are read every 15
  minutes and on Sync now. It needs migration `0122`, `ZOHO_BOOKS_CLIENT_ID` and `ZOHO_BOOKS_CLIENT_SECRET`; until
  0122 runs, connecting says Zoho Books is not set up on this deployment yet.
  [Guide](https://www.vestiarion.xyz/docs/guides/zohobooks).


### Changed

- **The security page says when a release's changes were not each reviewed.** It said every change is reviewed by an
  independent AI code reviewer before merge. Not every change in this release was, so it now says changes are reviewed,
  and that a release whose changes were not each reviewed so says it in its notes, as this one does.
- **The landing page's proof leads each network with whoever has paid on it.**
  - Arc mainnet, where no customer has paid yet, now leads with the team's own payments under "Paid by the Vestiarion
    team": how many and how much USDC. "None on Arc mainnet yet" is on the customers' line under them.
  - Arc testnet still leads with customers. On either network, customers' figures lead once any customer has paid
    there, and the two are never added together.
  - Both cards end the same way: the side that does not lead, then the team's latest payment there, on its explorer.
  - The figures are set larger, in the sans, with shorter and quieter descriptions.
  - Customers' shadow-mode verdicts read "Customers agreed", with the agent's decisions, in shadow mode.
  - The badges read Real USDC and Test USDC, on the landing page and on Open numbers.
  - Live capabilities is a list, one to a row, with where it runs. Live payments say they go through Circle.
  - "Verify it yourself" starts with verifying a ledger export, then where the model and the rules disagreed, each link
    with an icon of its own.
- **The docs read and find their way like a product's.**
  - The sidebar is grouped by what you are doing: Get started, Pay bills, Plan and report, Get paid, Trust and controls,
    Connect your tools and Developers, then the reference. Each section opens and closes, the one you are reading opens
    by itself, moving to another section closes the last, and the long ones split into short groups, such as Accounting
    and Sales and CRM.
  - Pages sit on a white reading surface with a breadcrumb, a stronger title and a lead, at about 75 characters a line,
    with an Edit this page on GitHub link.
  - Callouts carry their own colour, icon and label.
  - The docs' home leads with search and the two ways in, beside how a bill moves in four steps, then popular
    workflows, every section's first guides and the developer resources, three to a row on a wide screen, with no table
    of contents and one search field.
  - The bank payout guide draws its flow, from the bill to the vendor's bank, and puts its sandbox notice up as
    Important.
  - Every page keeps its address.
- **Arc and Circle stand out on the landing page as what Vestiarion is built on.** Under the integrations, "Built on
  Arc, with Circle" gives each a larger card. Arc's says payments are made there, each linked to its transaction,
  testnet for trials and mainnet for real USDC, and links the open numbers and the README's mainnet proof. Circle's
  names the wallets that hold the treasury and send each payment, with the Circle products that run on Arc testnet
  alone saying so, and links the README's Circle table and the code. The SDK is a line under the two.
- **Each kind of team on the landing page ends with the agent's decision, not a receipt.** Beside each story under
  "Who it's for", the card shows what the agent checked, each check passed or failed, and its decision and why: paid
  when every check passed, held for a person when a rule in code refused it, or scheduled for an early-payment
  discount's last day. Each card links to How the agent decides, and screen readers now read it.
- **The landing page's hero is quieter, and says what Invoice Capture does.**
  - The left column is three groups: the message, the call to action with shadow mode right under it, and Invoice
    Capture. The headline is a little smaller, so the column stands level with the sample bills.
  - "Capture invoices from Chrome" says the extension sends an invoice to your workspace as a draft. Beside it, a small
    Add to Chrome button carries the extension's own icon in place of a puzzle piece. The button shows on a computer
    only, where Chrome can install it; a phone sees a link to the guide instead.
  - The README's Add to Chrome is drawn like its other three buttons and carries the extension's own icon, in place of
    a button that redrew Chrome's logo.
  - The two sample bills are one list: the open one with its reasoning in focus, the held one a status row under it.
    Their checks no longer wrap into narrow columns, and their invoice numbers are no longer cut off on a phone.
  - The first bill says "Agent proposes: pay it". Its drawn Agree and pay is no longer a second blue button, and it
    tells a screen reader it is a sample's.
- **The landing page's integrations, grouped by what each tool does.** "Built on, and works with" is now Integrations,
  a section of its own before the developers': accounting (Xero, QuickBooks Online, Zoho Books), sales and CRM (HubSpot,
  Pipedrive and, newly shown, Zoho CRM), and work and team chat (Asana, Slack, Telegram), each group saying what its
  tools share and each card what is particular to its tool, with a link to its setup guide. Arc, Circle and the SDK sit
  together under the hood. QuickBooks Online's card, and its guide, say that the hosted service connects to QuickBooks
  sandbox companies only until Intuit completes its assessment of the app.

### Fixed

- **The agent no longer pays a bill early for nothing.** When the model chose to pay today a bill with no early-payment
  discount available, no shortfall and a due date ahead, the payment went, though nothing was gained by it; once, the
  model's own reasoning argued for the due date. Code now schedules such a bill for its due date, and the reasoning
  says so. A bill set for today, by a person from the payment plan or on a day chosen before, is still paid today.
- **The docs' sidebar keeps its first sections in view at the end of a page.** Scrolled to the bottom, the footer
  pushed the sidebar up under the header, so its first sections were hidden, and scrolling over the sidebar could not
  bring them back until the page itself was scrolled up. The footer now sits under the page, beside the sidebar, which
  stays below the header to the last line.
- **Bank payouts on Arc testnet are timed against USDB.** BlindPay takes its test token, USDB, there, but the agent
  weighed a bank-paid bill against the operating wallet's USDC and held it as short on cash, to be decided again once
  USDC came in. It now weighs the wallet's USDB alone, tells the model so, and holds a payment it would make for a
  person under the bank payout rule. Arc mainnet, where BlindPay takes USDC, is unchanged.
- **The connect pages of QuickBooks and Zoho Books name their data right.** They said "QuickBooks's data" and "Zoho
  Books's data"; they now say QuickBooks' and Zoho Books'. Usage this month names Asana's syncs "Asana", not "asana".

## [0.1.0-beta.7] - 2026-10-15

### Added

- **Vestiarion Invoice Capture is on the Chrome Web Store.** Install it with Add to Chrome from
  [its store page](https://chromewebstore.google.com/detail/vestiarion-invoice-captur/jfhjgbdbolhnneomgifdnjamoldlioan); Chrome keeps it up to date. The store's copy connects as soon as
  invoice capture is on, with no change on the deployment, as the downloaded copy does, which stays for where the store
  is not available. The landing page, the README and the [guide](https://www.vestiarion.xyz/docs/guides/invoice-capture#1-install-it)
  link it.
- **A new demo and product tour.** The README links [the demo](https://youtu.be/-gMv3ipzDyA) (2:55) and
  [the full product tour](https://youtu.be/yfDxzibSYQc) (7:15), recorded on the live product on October 15, 2026. Each
  sentence is shown on the screen it talks about, and the tour opens how the agent decided on three decisions.
- **Download the Chrome extension.** The invoice capture guide links a zip of Vestiarion Invoice Capture to download,
  extract and load into Chrome, until the Chrome Web Store lists it. Every downloaded copy has the same extension ID,
  set by a public key in its manifest, and Vestiarion allows it as soon as invoice capture is on, so it connects with no
  change on the deployment. A copy loaded from the repository's own folder still has an ID of its own.
  [Guide](https://www.vestiarion.xyz/docs/guides/invoice-capture#1-install-it).
- **Ready for the Pipedrive Marketplace and the Asana App Directory.** What to submit to each, field by field within
  their limits, with the scopes and why each is needed, the reviewers' path, a demo script, the listing images and the
  icons, is in [docs/distribution](docs/distribution).

### Fixed

- **Installing Vestiarion from Pipedrive leads to the connect page.** An install started in Pipedrive, such as Install
  now in the Pipedrive Marketplace, came back with no state of Vestiarion's and was refused as an expired link. It now
  opens the connect page, which says Vestiarion was installed from Pipedrive: pick the workspace, agree, and Pipedrive
  asks once more. Nothing is exchanged with Pipedrive before that. The same holds for every connector.

- **A payment sent again needs two people behind a new address too.** When the outcome of a payment's earlier send
  was never recorded, the agent looks the send up at Circle and, if Circle has none, sends the payment again to the
  payee's address as it stands now. It used to do so without asking who stood behind that address: a member could
  change a payee's address to their own wallet and confirm it while a payment waited, and the next cycle sent it there.
  Now, when sending it again would be the first payment to that payee at that address, with two different people not
  behind it, the agent holds it as `counterparty.new_payee` for a person, as its own decision would, for bills and
  milestones alike. Its reasoning says "Not sent again: this is the first payment to this address, …". Another owner,
  admin or approver pays it, and their Approve and pay, or Pay now, looks the earlier send up at Circle before sending
  anything, so a transfer Circle took is recorded rather than sent twice. A transfer recorded with its Circle
  transaction id is only checked, as before.
  [Guide](https://www.vestiarion.xyz/docs/guides/first-payment#6-approve-a-held-payment).
- **The agent looks for an unanswered send before holding it.** When Circle never answered a payment's send (the call
  ran out of time, Circle answered with a server (5xx) error or no id, or the send stopped before its answer was
  recorded), the transfer may have gone through anyway. The agent checked the payee's screening, address, first
  payment and two approvals before looking, or decided the bill again with every guardrail, so a payment that had
  moved could be recorded as held or flagged. Now the agent looks on Circle first, sending nothing: a transfer Circle has is recorded
  as paid, one not listed yet waits for the next cycle, and only a send Circle never took goes on to the checks or a
  new decision, for bills and milestones alike. A payout to another chain cannot be looked up this way, so it still
  gets those checks first, and can be held while Circle may hold it; Approve and pay then asks Circle for it under the
  same payment key, which Circle takes only once. With no operating account to look from, the bill or milestone stays
  where it is rather than held.
  [Runbook](https://www.vestiarion.xyz/docs/guides/payment-exceptions#outcome-unknown).
- **A payment counts as paid at the address it went to.** A payment sent again to a payee's new address, such as a
  held bill paid once the payee gave a new one, was recorded at the address its first attempt asked for. The new
  address kept counting as never paid, so later bills to it were held as first payments, while the old address counted
  as paid. Each send now records the address it pays. Payments already made keep the address they were recorded with.
  [Guide](https://www.vestiarion.xyz/docs/guides/first-payment#6-approve-a-held-payment).
- **A lost batch's milestones are all recorded paid in the cycle that finds it.** When milestones released together
  in one transaction lost Circle's answer, the agent finding that transaction for one of them records it on all of
  them, but the others were left pending, as if another request were still settling them, and recorded paid only on
  the next cycle. They are now reconciled in the same cycle.
  [Runbook](https://www.vestiarion.xyz/docs/guides/payment-exceptions#outcome-unknown).
- **A release from escrow already sent is recorded, whatever the contractor's address says now.** A milestone whose
  release went out from its escrow hold, locked for the contractor's old address, stayed verified every cycle, and its
  audit entry said to refund the hold and pay again, though the money had gone where the hold pays. The release is now
  recorded as paid and the hold as released, by the agent and by a Pay now that only checks it. Only a new release
  from such a hold waits for a person.

## [0.1.0-beta.6] - 2026-10-15

### Added

- **Capture invoices from Chrome.** Vestiarion Invoice Capture, a Chrome extension, sends an invoice you select on a
  page, or a file you choose, to your workspace as a draft: you check the fields it read, with what is missing named,
  and send it. It waits under **Captured drafts** on Bills & receivables until an owner or admin adds it as a bill,
  through the same add-invoice step as any bill, or discards it; a possible duplicate is said first. The extension
  connects by signing in and allowing it, never with an API key, and can only create and read its own drafts: it never
  adds a bill, approves or pays. A connection lasts at most 90 days, and ends when its member can no longer add bills.
  Settings lists connected extensions under **Chrome extension**, with Disconnect. The captured text is kept until the
  draft is decided, 30 days at most, and read in the console only when opened. Loaded unpacked for now; it needs migration
  `0121` and `CHROME_EXTENSION_IDS`. [Guide](https://www.vestiarion.xyz/docs/guides/invoice-capture).
- **A security page for reviewers.** [vestiarion.xyz/security](https://www.vestiarion.xyz/security) sets out, as the
  code does it today, how data moves through Vestiarion and where each boundary is: tenant isolation, what is encrypted
  and with what, who can approve what, how connector tokens are refreshed and revoked, how webhooks are signed both
  ways, the signed ledger, retention and deletion, how the model is used, and the services that process data, dated.
  It ends with what we do not claim, and is linked from every footer. The repository now has a security policy,
  [SECURITY.md](SECURITY.md): report a vulnerability privately with GitHub's **Report a vulnerability**, never in a
  public issue. The README opens with a five-minute path through the live app for anyone evaluating it.
- **Try the API from Postman.** Two Postman collections and an environment, served by the site and generated from the
  API's own description, so they always match it. "Vestiarion: Getting Started" goes from a key to a first answer in
  three reads (the workspace's status, its invoices, the agent's decisions with its reasoning), then adds a
  counterparty, at a wallet you control that you set first, and an invoice for it with a read-and-write key.
  "Vestiarion API reference" has every operation, with the answers and errors each one documents. No file holds a
  key, and no request can approve or pay. [Guide](https://www.vestiarion.xyz/docs/get-started/postman).
- **The MCP server, described for the MCP Registry.** `server.json` describes the remote MCP server for the official
  MCP Registry, with the API key as a required, secret header; publishing it is a manual step. The MCP page now
  says which key to use: a read-only key by default, and a read-and-write key only for an agent that should add
  records. [Guide](https://www.vestiarion.xyz/docs/ai-integration/mcp#which-key-to-use).

### Changed

- **The privacy page says more exactly what leaves Vestiarion.** It names each RPC node the server reads balances,
  fees and receipts from, which receive wallet addresses and transaction hashes only, and says the other chains' nodes
  are handed only to your own wallet. For each email to a workspace's invoice address, the model provider reads its
  first PDF, .eml or .txt attachment or else its text, and a Slack post about one that cannot be read names its
  sender's address. Google Analytics loads on every page, signed-in pages included. Each model provider handles
  requests under its own API terms, now linked, in place of a promise about training the code cannot keep. Deleting
  an account also deletes the payment approvals the person gave, which the ledger keeps, and their Slack and Telegram
  links, and the team's own record of a business stays when its workspace is deleted.
- **API write limits, said as they work.** Writes from one key come in bursts of up to 30, then one every 2 seconds,
  as the limits page and the API invoices guide now say.
- **The site says what Vestiarion is in plain words: your AI agent for bills and payments, for small businesses.** The
  landing page, the page titles and descriptions, the link preview image, the footer, the docs overview and the README
  lead with it, in place of "an accounts payable agent for small teams".

### Fixed

- **On Arc mainnet, the agent's spending limit always stands.** A workspace whose limit was missing or empty was read
  as having none; it is now held to the starting limit, 50 USDC a day and 150 USDC in 7 days, as a missing
  two-approvals figure already was.
- **An API write's idempotency outcome is deleted after its 24 hours.** It was given back for 24 hours, as documented,
  but the row, with its response, stayed. The daily cleanup now deletes outcomes older than that, in every workspace,
  and reports how many.
- **Connector consent says what the model provider does under its own terms.** The statements a person agrees to
  before connecting Xero, QuickBooks, HubSpot or Pipedrive no longer promise that the agent's model provider may not
  train on the facts it sees, which its terms do not say. They now say the provider (DeepSeek, on the hosted service)
  sees each bill's facts, or may see a deal's, under its own API terms, and the connect page links DeepSeek's API terms
  and privacy policy, as the terms of use do. Vestiarion's own promise stays: it never uses that data to train or
  improve any AI model. Pipedrive's also says that disconnecting stops the reading at once and revokes Vestiarion's
  access, which, as Pipedrive documents it, uninstalls Vestiarion from the company. New consent versions `2026-10-15`
  (Asana's did not change): any new connection or reconnection agrees to them, including Allow Vestiarion to book
  payments and Allow writing to HubSpot, which reconnect. An existing connection keeps the version it agreed to until
  it reconnects, and an accountant approves bookings on a Xero connection agreed under `2026-10-13` or `2026-10-15`.
  A connect page left open while the words changed now says so and shows them again, instead of recording words the
  person did not read.
- **An address a member asked the payee for needs a second person, as a typed one does.** Whoever creates a payee
  link now counts as having given the address the payee sends through it. When that person is also the only one who
  confirms the address, the agent no longer makes the first payment to it on its own: it holds it as
  `counterparty.new_payee`, and another owner, admin or approver pays it with Approve and pay, or Pay now on a
  milestone. Before, one admin could ask for an address, send their own wallet through it, confirm it, and the agent
  would pay it with no second person. Who created the link is read from the workspace's signed ledger, so deleting that
  account changes nothing. When someone else confirms the address, the agent pays as before. The card and the refusal
  say "You asked for this address with a payee link". No migration.
  [Guide](https://www.vestiarion.xyz/docs/guides/first-payment#ask-a-payee-for-their-address).
- **An address sent on GitHub always waits for a second person.** A GitHub account is tied to no member, and every
  bounty acts as the person who connected GitHub, whoever typed it, so any member who could write to the repository
  could have bountied their own pull request, sent their own wallet and confirmed it. For an address sent with
  `/payto`, and for any address no member can be named as having given, a confirmation no longer counts as the second
  person: the agent holds the first payment, and two different members stand behind it, one who confirms the address on
  Counterparties and another who approves it. Whoever confirmed it cannot approve it, and no one approves it alone
  before another member has confirmed it, since Approve and pay would confirm it itself. The member the bounty acts as,
  who adds the bounty's milestone, may pay it with Pay now once someone else confirmed it: a hold for the address alone
  is not theirs to be refused as the milestone's creator. "Who can act" and the overdue email leave out whoever cannot
  approve it. A bounty typed by the pull request's own author names no member.
- **Confirming an address always says who confirmed it.** A confirmation whose ledger entry could not be written is
  undone and refused, so it can be given again, rather than leaving a first payment no one could approve.
- **The only approver's own first payment is on the record.** The workspace's only approver still pays a first payment
  to an address they gave, asked for or confirmed, or that no one else confirmed, and its ledger entry now says they
  did it alone.
- **A first payment is the first to that payee at that address.** An address the workspace had paid for someone
  else, such as a member paid once as a contractor, let the agent pay any other counterparty pointed at it with no
  second person. The check now counts only payments to the same counterparty.

## [0.1.0-beta.5] - 2026-10-15

### Added

- **Asking why, in the moment.** When you go against the agent, Vestiarion asks why right there, in one optional line
  that never stops you: disagreeing in shadow mode, rejecting a bill, returning one to the agent, or paying a bill the
  agent flagged or held on one of its rules. Each reason is kept with where it was given and the version of Vestiarion
  that asked. Owners and admins see the latest ones on Insights, under "Why people went against the agent", and
  Vestiarion's team reads them to improve the agent; the privacy page says what is kept and for how long. Before
  migration `0120` runs, nothing is kept and every decision works as before.
  [Guide](https://www.vestiarion.xyz/docs/guides/first-payment).

- **Commissions on money received.** An owner or admin sets a plan for a sales partner or referrer on file: the rate,
  net or gross of what was recorded as a fee on the invoice, every deal or chosen deals, and a hold window. When a
  customer's payment on Arc is applied to an invoice of a covered deal, the commission on exactly that money is
  recorded with its formula, so a part payment earns its part and the same payment never counts twice. After the hold
  window, Bills & receivables › Receivables › Commissions shows what each partner is due, and Create payable makes one
  payable for it, which the agent decides and pays under every guardrail. A payment reversed afterwards takes its
  commission off the partner's next payable; nothing is pulled back from a wallet. A member named as the partner can
  never approve their own payout, set their own plan or create their own payable. Migration `0118`.
  [Guide](https://www.vestiarion.xyz/docs/guides/commissions).
- **What to do when a payment does not settle.** A payment slow to confirm, of unknown outcome, failed, cancelled or
  not sent now says what to do about it where you meet it. Under the stages of **Where the payment is**, on its card,
  a **What to do** block says who acts, what Vestiarion already did, the next step and the trail, with the transfer's
  Circle id. On Treasury, **Payments in flight** gives each payment slow to confirm or of unknown outcome a
  **What to do:** line, and links the runbook. The transfer watch's email links it too. A new guide lists every state
  with the same words, including why a confirmed payment cannot be returned or reversed on Arc.
  [Guide](https://www.vestiarion.xyz/docs/guides/payment-exceptions).

### Changed

- **One answer to "is this real money?", everywhere.** Every page that says what a payment does now says it the way
  the header does, from the same facts: live on Arc mainnet, live on Arc testnet, simulated, shadow mode, or
  unavailable (switched off or held). Agree and pay no longer says "on Arc testnet now" while payments are off or held,
  and offers Agree alone then; Go live no longer says "paying" for a workspace whose payments are off, held or in shadow
  mode; a sandbox connected to Circle is no longer called simulated on Approvals, contractor payments or the report; a
  held Arc mainnet workspace's balance is no longer called a sandbox's; and a payee paid from a sandbox that simulates is
  told the payment is simulated, on their page and in their email. Live on Arc mainnet is in the brand colour on every
  surface. [Guide](https://www.vestiarion.xyz/docs/guides/workspace).
- **Disagreeing in shadow mode no longer needs a reason.** Why do you disagree? is still asked in the same step, and a
  reason given is kept with the verdict; leaving it empty no longer stops you.
- **Paying a bill whose earlier transfer may exist says it checks first.** When a transfer was already sent, or Circle
  never answered one, **Approve and pay** and **Pay now** no longer ask "Pay … now?": the confirmation asks to check
  the payment already sent, or to look for the earlier one on Circle first, its button reads **Check it** or
  **Look first**, and the notice while it runs says it is checking, never sending. Approve and pay from Slack says the
  same before it runs.
- **Approve and pay and Pay now look for an unanswered send before anything else.** Where Circle never answered a
  send, they now look for it on Circle first, as Reject, Return and Close do. Found, it is recorded and nothing new is
  sent. Not listed yet, nothing is claimed or sent, and the answer says when to try again; before, the approval went
  ahead and the agent's cycle looked for it later. Once Circle shows none, 15 minutes after the send, the payment is a
  new one, and every check a new payment gets applies: screening and limits, two approvals, the funds, and in shadow
  mode the verdict on the agent's decision. Two people approving at once never both conclude it was never sent: the
  second is asked to try again. A payout to another chain, which Circle cannot list this way, is still asked for again
  under its own payment key, which Circle takes only once.

- **The header names the page you are on.** On a page inside a section, the line at the top that says where you are
  now ends with that page, where it stopped at the section: Commissions reads "Your workspace › Bills & receivables ›
  Commissions". A deal, a project or a payment's evidence ends with the deal's title, the project's name or the bill's
  or milestone's name, and the section's name takes you back to the section. A long name is cut short, and pointing at
  it shows it whole. On a phone, the bar at the top names the page, with its section under it.

### Fixed

- **A payment whose sending was cut off is no longer called sent.** When Vestiarion started a payment and stopped
  before Circle's answer was recorded, Approvals said "A payment was already sent" and Reject and Return refused it.
  It is now told as a payment of unknown outcome, as its track already did: Approvals and Contractors say it may still
  be sending, or its answer was lost, and Reject, Return and Close look for it on Circle first, so it is closed if
  Circle never took it.
- **A milestone paid in one transaction with others is never closed while that transaction may have paid it.** When
  the agent released several milestones together and Circle's answer was lost, Close looked for each by its own
  reference, which Circle does not list for a batch, and could close a milestone the batch had paid. Each is now
  looked for by the batch's own reference, as the agent's cycle and Pay now already did, and nothing concludes until
  Circle shows no batch 15 minutes after it was sent.
- **Pay now on a transfer already sent never sends a new one.** When Pay now only checked a milestone's transfer in
  flight and Circle reported it failed by then, a new transfer went out without the checks a new payment gets. Now the
  failure is recorded, the milestone is held again, and the next Pay now sends a new transfer after every check, as
  Approve and pay already did for an invoice.
- **Slack's confirmation stays within Slack's limits.** A payee with a very long name could make Slack refuse the
  message carrying a stopped payable's card. The name is now cut short in the confirmation, which never runs past
  Slack's 300 characters.
- **The evidence page no longer calls a payment that may still settle a failure.** Its payment step said "The transfer
  failed." for a send Circle never answered, a transfer whose last read failed and a Gateway payout that may still be
  minted. Each is now said as what it is, and a milestone's points to Contractors rather than Approvals.
- **The New deal form's fields line up.** In the narrow New deal panel, the payment terms label took two lines and pushed its box below Total, Currency and Start date. It now reads **Terms (days)** and fits on one line.

## [0.1.0-beta.4] - 2026-10-14

### Added

- **Accept contractor work from Asana.** An owner or admin connects Asana in Settings. On Contractors, a milestone is
  linked to the Asana task its work is delivered in, by pasting the task's link or choosing workspace, project and
  task, and holds the acceptance criteria from the agreement, written in Vestiarion. When the task is completed in
  Asana, the milestone is **ready for acceptance**: a person checks the deliverables (the task's attachments and the
  links in its description and comments) against the criteria and accepts the work, and only then is it verified and
  decided by the agent under every guardrail. A completed task alone never pays, a completed task without criteria is
  held, and an acceptance or Pay now by the payee is refused, matched by email and, where Asana can tell, by Asana
  account. If the task is reopened, or its deliverables change, after acceptance and Vestiarion reads that before the
  payment is sent, the acceptance is taken back and the milestone is held for review; the agent reads the accepted
  task once more right before sending, then checks that the milestone is still verified. Asana's webhooks only have the task read again, as
  do the agent's cycle and a check every 15 minutes. The Asana card counts acceptances, disputes and the time from
  acceptance to the agent's decision. Migration `0115`. SDK 0.3.3 accepts `asana` as a milestone's verification method.
- **A command-line interface, `vestiarion` (`@vestiarion/cli` 0.1.0).** Developers and operators work with a workspace
  from a terminal: `vestiarion login` checks a workspace API key with one read and saves it for the user alone, and
  `whoami` names the workspace, its network and where the key came from. It reads bills, invoices, counterparties,
  milestones, the treasury and the agent's decisions with their reasoning, as text or as the API's JSON. It adds bills,
  invoices, counterparties, milestones and payee links only after showing what it will send and asking, or with
  `--yes`; it never approves or pays. Offline, it checks an audit export with the same answer as the standalone
  verifier, and a webhook delivery's signature. It is built on the TypeScript SDK and sends no telemetry.
  [Guide](https://www.vestiarion.xyz/docs/get-started/cli).
- **Deals brought in from Pipedrive.** An owner or admin connects a Pipedrive company from Settings, and its won deals
  come in under Deals on Bills & receivables, with their organizations and persons. Plan collections fills in the New
  deal form from a won deal: the customer from its organization, the title, the value (US dollars as USDC and euros as
  EURC, one for one), the won day as the start, and `pipedrive-` with the deal's id as its reference; its page then
  shows its cash readiness and project as any deal's. Pipedrive tells Vestiarion when a deal changes, and Vestiarion
  reads it again from Pipedrive itself; a planned deal changed there says Changed in Pipedrive, and nothing changes in
  Vestiarion until a person does. Once an owner or admin turns on Write receipts to Pipedrive, each planned deal gets
  what was collected, what is still owed, the last receipt and the reconciliation status, in Vestiarion's own deal
  fields, read back before they count and never written over a change someone made there. Pipedrive does not say which
  of its companies are developer sandboxes, so payments on Arc testnet or in shadow mode are never written to it;
  reading and planning work in every workspace. Vestiarion sees the deals the Pipedrive user who connected can see. One
  Pipedrive company connects to one workspace, and disconnecting uninstalls Vestiarion from it; planned deals stay. The
  landing page lists Pipedrive among the tools Vestiarion works with.

### Changed

- **Asana and Pipedrive show their marks.** On the landing page, "Built on, and works with" shows Pipedrive's wordmark
  and Asana's logo where their names were. Their Settings cards, connect pages and launch pages show Pipedrive's app
  icon beside its name and Asana's logo, as Xero, QuickBooks and HubSpot show theirs.

### Fixed

- **Pipedrive connects on a deployment where it is set up.** The Pipedrive card said "Pipedrive is not set up on this
  deployment yet." even after its database update had run, so nobody could connect it. Its readiness check now takes
  the workspace as every other check does (database update 0117).

## [0.1.0-beta.3] - 2026-10-13

### Added

- **Walkthrough videos in the Xero and HubSpot guides.** Each guide now opens with a film of under two minutes,
  recorded in the live product on Arc testnet with demo data: bills from the Xero Demo Company held, caught when paid in
  Xero and paid on Arc; a deal won in a HubSpot developer test account planned, collected and written back to HubSpot.
  Each has a caption and its transcript, and the player loads nothing until you press play. The docs Overview links to
  both.
- **Work in your own currency.** Every amount keeps the figure and currency written on the bill, where it came from,
  the rate it was converted at (with who published it and when) and what moves on Arc. An owner or admin sets a
  **Reporting currency** in Settings (USD, EUR, SGD, JPY, KRW, PHP or MYR), and the report's new **Currencies and
  rates** shows the bills, what was paid on Arc and what the business paid, each in its own currency and then in the
  reporting currency with the rates used; a currency whose rate was not recorded shows as unknown, never guessed. A
  bill paid after the rate moved shows its **FX variance** on its card and in the report: what the payment carried
  beyond, or short of, what the bill was worth that day. The rates and the variances are recorded every hour; a page
  shows the newest rate recorded with its age and never waits on the rate feed. The report counts the amounts with full
  provenance and the rates typed by hand. Payments still settle in USDC (or EURC on Arc testnet), at the amount each
  bill was converted to.
- **Exchange rates in cash scenarios, saved as versions.** Treasury's **What if clients pay late?** takes a rate for
  each currency your open bills are written in, with the latest reference rate recorded beside it (its time and age),
  and shows the cash in your reporting currency. An owner or admin saves a scenario as a version; saving again makes
  the next version, and no version is ever changed.
- **A first task for each role.** Every member sees a short checklist built for their role, ticked because each step
  happened in the workspace, never by a box someone ticks. An owner or admin: the workspace created, a first supplier,
  a first bill added or imported, the agent's decision, then the agent's limits, set or kept as they are with **Keep
  these limits**, before what paying on Arc needs. An approver, on Treasury and on Approvals: open Approvals, read why a
  bill is held, then decide it or send it back. An accountant, on the accountant console: open it, open one workspace's
  queue, book one payment or apply one receipt, and download the month's hand-off. A viewer has none. Accepting an
  invitation lands you on your role's first step: Approvals for an approver, the accountant console for an accountant.
  **Don't show again** hides a checklist for good, and no step offers anything your role cannot do. Until the
  workspace's database update for this release is applied, the checklists show without **Don't show again** and **Keep
  these limits**.
- **Evidence links people can actually open.** Before the evidence page says a pull request is verified, or offers a
  link someone gave, Vestiarion checks that it can be opened. One that can't (deleted, in a private repository your
  workspace's GitHub connection does not reach, access refused, a signed link expired) is named with the reason and
  never offered, and is never counted as verified. A pull request in your own private repository, read through your
  workspace's GitHub connection, stays verified.
  Vestiarion checks links on GitHub and on its own file storage only, through GitHub's API and the link's own signature,
  and never opens any other site from its server: such a link is shown as given, marked **Not checked by Vestiarion**.
  Milestone cards on Contractors say the same. Answers are kept a few minutes at most.

### Changed

- A bill's card writes its amount in its currency's own digits (no decimals for yen or won) and names its rate as the
  reference rate it is; a EURC bill's USDC value names Circle's quote. A bill in US dollars, on its card and in its
  evidence, names 1 USD = 1 USDC as USDC's 1:1 redemption peg, not a market rate.
- A link someone gave on the evidence page is now marked **Not checked by Vestiarion** where it said **Not opened by
  Vestiarion**, and a link that can't be opened reads **Can't be opened** with why.

## [0.1.0-beta.2] - 2026-10-13

### Added

- **Collections that follow the customer.** Before it reminds a customer, the agent weighs what Vestiarion knows about
  it: a dispute, a payment the customer says it made, a promise, part payments, the reminders already sent and the
  HubSpot deal it was sold through. Each receivable gets one next step with the facts behind it: wait, ask the account
  owner, remind in a friendly, firm or final tone, or escalate to finance. A **Collections** panel on the Receivables
  tab counts what waits on you, the reminders sent this week and promises kept and broken; a receivable's card previews
  the reminder exactly as the customer would read it. Each customer can have its own rules (ask first for a VIP, the
  strongest tone, the days between reminders), saved as versions. A broken promise goes to finance for review instead
  of an automatic reminder, and so does a customer's "I paid" still unconfirmed a week later, so a claim alone never
  stops reminders for good. Nothing a customer or HubSpot writes sends an email by itself. Tasks begin the first time
  the agent runs with this in your workspace: what was already overdue or broken before then shows on its card and
  emails nobody, and each person gets at most one task email each time the agent runs. Every email goes once, even
  when it is retried or the customer's rules changed in between, and turning reminders or emails off takes effect up to
  the moment of sending.

- **Projects, each with its own budget.** Make a project for a job, a client or a launch, with a budget in USDC and a
  buffer kept back from it, and put its bills, milestones and deals in it, as you add them or from its page. The agent
  sets each bill's money aside in its project before paying or scheduling it, and a bill the budget cannot cover waits
  for a person in Approvals with the project's figures. Two decisions at the same moment never set aside the same money.
  Each project shows its budget, what is set aside, paid and still available, the share of its open bills covered, the
  payments held for its budget, what its deals collected, its days in the 14-day payment plan and the treasury it
  shares; Treasury lists every project's money set aside. A budget is an earmark in Vestiarion, not money locked on
  chain: payments still need their cash, and the spending limit on Arc still counts only the workspace's figures.

- **The same work is not paid twice.** A milestone takes a purchase order. A bill for the same purchase order and payee
  as a milestone, or one linking the same delivered work, waits for a person when it comes second, and so does a
  milestone that repeats a bill; a person pays it when both are owed.

- **An accountant role, and a console across your clients.** Invite an outside accountant or bookkeeper on Members with
  the new accountant role: they read everything, book payments made on Arc in Xero, apply money received and answer
  what customers say on their statement links, and decide no payment and change no treasury, limit, integration or
  member. The invitation form says what each role may do. The accountant console (`/accountant`) lists every workspace
  the person is a member of, how long its items have been open (under a day to over 30 days), and one queue across them:
  payments waiting for a decision or past their decide-by day, payments to book, overdue receivables, customers who say
  they paid or dispute an invoice, connector problems and limits reached, each opening the right page in its own
  workspace. Each workspace has a month's hand-off to download, as CSV or JSON: its decisions, payments, bookings and
  open items. The console counts items and never adds money across workspaces or currencies. Removing an accountant
  takes the workspace off their console and their downloads at once. A Xero connection made before this release keeps
  bookings with owners and admins until it is reconnected.

- **Usage this month, in Settings.** Every member sees what the workspace used since the 1st: model calls with their
  tokens and cost where the price is known, Circle transfers, x402 purchases, emails and connector syncs, each split by
  what it was for, costs in their own currency. Below it, each limit (a sandbox's cycles a day, the agent's spending
  limit, the payee history checks, invitations a day, a connector to reconnect) says where the workspace stands, what
  stops when it is reached, and who acts. A limit that stopped something is said at the top, and in the accountant
  console. It is a record, not a bill.

- **A deal's costs and its cash readiness.** On a deal's page, enter what it will cost (what, for whom, how much, the
  day it leaves, and whether a document backs it yet) and link each cost to the bill or milestone it became, which then
  counts in its place, once. Cash readiness sets the schedule's money in against the costs day by day: collected and
  paid out to date, the first day the deal would be short and by how much, and an estimated margin, which says "Not
  enough data" until a cost is entered. Collected is the deal's Paid: a line the customer paid part of counts what
  arrived as collected and only what is still owed as expected. Try a different deposit day or percent and see the gap
  move; nothing is saved until you change the deal. Each deal on the Receivables tab carries one badge: short and when,
  no cash gap, or no costs entered.

- **Held bills have a priority, a day to decide by and an owner.** Each card in Approvals and each row on Bills says
  Overdue, Due today, Due this week or Later, the day to decide it by (its due date, or its discount's last day), and
  who can act. When the due date passes undecided, the people who can decide get one email about it, unless they
  turned these emails off; a bill already past its day when escalations first ran in a workspace is never emailed about.

- **A statement link for each customer.** From the Receivables tab, an owner or admin sends a customer a link to its own
  statement, working for 7, 30 or 90 days: what it owes in each currency, each open invoice with what is still owed and
  how late it is, and what it paid recently. With no account or wallet, the customer pays an invoice on Arc through its
  pay link or asks for one, says it paid (with the day, a reference and the amount), promises a day, or disputes an
  invoice, and writes back and forth with you under it. A promise holds the agent's reminders through its day and a
  dispute until you resolve it. Everything customers say waits under **From customers** on the Receivables tab with the
  next step; "Customer says paid" stays the customer's word until the money arrives and is applied. Owners and admins
  with email on are told when a customer writes, with a short preview and a link, at most once an hour for each request.
  The page and the pay page work on a phone: the amount and its currency stay in view, and every button is large enough
  to tap.

- **Receipts back in HubSpot.** Sales sees whether a customer paid without asking finance: once an owner or admin turns
  on Write receipts to HubSpot, each deal planned from HubSpot gets what was collected, what is still owed, the last
  receipt (day, amount and its transaction on Arc), a collection and a reconciliation status, and a link to the deal in
  Vestiarion, in a Vestiarion group of deal fields. Only payments confirmed on Arc and applied to an invoice count, and a
  part payment shows as partial. Each write is read back from HubSpot before it counts as written; the deal's page says
  what was written and when. A field someone changed in HubSpot is never written over: the deal's page shows the
  conflict, and an owner or admin chooses. HubSpot being down never touches a payment: the write waits and is tried
  again on its own. Payments on Arc testnet or in shadow mode are written only to a HubSpot developer test account or
  sandbox. A connection made before keeps reading, and offers Allow writing to HubSpot. A deal's page and the Deals list
  show the same figures as Paid and Outstanding: a part payment counts as what arrived, and a fee a person marked
  settles an invoice without counting as paid.

- **Xero, QuickBooks Online and HubSpot on the landing page and in Settings.** "Built on, and works with" lists them
  beside Arc, Circle, Slack, Telegram and npm, each with its mark, what it does and its guide; their Settings cards and
  connect pages show their marks beside their names.

### Changed

- **A customer saying it paid now holds the agent's reminders** until you find the payment or mark it not received, and a
  promise whose day passed holds them until finance reviews it, instead of reminders going again the next day.

- **Payment notices say what is known, and who verified it.** Activity toasts, Slack, Telegram, the stuck-payment email,
  the Approve and pay message and the decision trail say a payment was submitted until Circle confirms it, and that its
  outcome is unknown when Circle never answered; a confirmed payment names its source ("Circle confirmed it on Arc
  testnet"), and a sandbox payment says it was simulated. The payee email names Circle's confirmation, and a customer's
  pay page says what actually arrived and who reported it. A person's approval is noted as paid only once Circle
  confirms the payment.

- **Bills & receivables in three tabs.** The page keeps its four figures (Needs you, Due in 7 days, Overdue, and what
  customers owe), shows Waiting for review only when something waits, and puts the work under Bills, Payment plan and
  Receivables. Bills is one list with quick filters, search, an order and 25 rows a page; each row says what stands in
  a bill's way and the next action, and its name opens the card it always had in a panel. One New menu opens each form:
  Bill to pay, Invoice to a customer, From a document, Import a list, Recurring and Deal. Every link into the page,
  old ones included, still lands where it meant.

### Fixed

- **Bills from Xero and QuickBooks start unticked**, with Select all: one click on Add no longer adds the whole list.
- **A HubSpot deal planned already** shows the deal it became, with Open the deal, instead of saying it cannot be
  planned; right after Plan collections the page goes on to the new deal.
- **A bill's amount hint matches its currency.** In shadow mode, a bill in US dollars, euros or pounds showed
  `2.500.000` as its example amount; it now shows `1250.00`, and only a currency written without decimals, such as
  the yen, shows a grouped whole amount.
- **Allowing HubSpot writes says what to tick.** The connect page and the HubSpot card say to tick both optional write
  permissions on HubSpot's install screen, and that in an account which approved Vestiarion before, a super admin first
  turns them on in HubSpot > Settings > Integrations > Connected Apps > Vestiarion > Data Permissions.

## [0.1.0-beta.1] - 2026-10-12

The first tagged release: everything merged from September 24 to October 12, 2026 (pull requests #1 to #325). A
public beta, on Arc testnet and Arc mainnet. Release notes:
[docs/releases/v0.1.0-beta.1.md](docs/releases/v0.1.0-beta.1.md).

### Added

- **The agent cycle.** One decision loop reads payables, contractors, receivables, compliance and the treasury, and
  proposes pay, schedule, hold, request info or flag as fraud for each bill, with its reasoning. It chooses the day to
  pay around due dates and early-payment discounts. Anthropic, OpenAI or DeepSeek proposes; with no model key, a
  written rule-based policy decides.
- **Guardrails in code.** Duplicate, risk, payment-limit, three-way-match, new-payee and liquidity rules run after the
  model and before any money moves; a first payment to a new address needs two people; payments above a figure the
  owner sets need two approvals; the agent has a daily and a 7-day spending limit, enforced on Arc by a contract only
  the owner's wallet can change or stop.
- **The signed ledger.** Every decision, refusal and human action is an Ed25519-signed, hash-chained entry, verified in
  one click, exported for offline verification and pushed to signed webhooks; signing keys can be rotated.
- **Shadow mode.** The agent decides a business's real bills while the business keeps paying them its own way; a person
  agrees or disagrees with each decision, agreed payments settle on Arc testnet at the real amount, and the agreement
  rate is counted.
- **Two networks.** Each workspace lives on Arc testnet or Arc mainnet. On Arc mainnet a workspace pays from its owner's
  own wallet or a passkey wallet, through its spending-limit contract, with two approvals above 100 USDC from the
  start.
- **Paying bills.** Bills typed in, imported from a bill list, read from a PDF, forwarded by email or sent through the
  API; recurring payments; EURC invoices and swaps; payouts to other chains through CCTP and Gateway; an approvals inbox
  and a pause switch; a 14-day payment plan; and where each payment is, from the decision to the books.
- **Contractors.** Milestones verified by a merged GitHub pull request or a person, GitHub bounties, milestone escrow,
  several milestones paid in one transaction, and payee links where a payee confirms their own address or creates a
  passkey wallet.
- **Getting paid.** Pay links, money received matched to what was owed, reminders, payments applied to several
  invoices or part of one with fees and reversals kept apart, and signed deals turned into collection schedules.
- **Treasury.** Safe to spend today, a USYC reserve on Arc testnet with cash brought back for payments, cash scenarios
  for clients paying late, and USDC added from another chain.
- **Reports.** A workspace report of what the agent did, compared bill by bill with what the business really paid
  (from a CSV or a bank statement) and shared by a revocable link; an evidence chain for each payment; and new limits
  tried on past decisions before they are applied.
- **Connected tools.** Bills from Xero and QuickBooks Online, payments booked back into Xero after a person approves
  them, customers and won deals from HubSpot, Slack, Telegram, email, a GitHub App, the REST API, the TypeScript SDK and
  an MCP server for AI agents.
- **Open numbers.** A public page of workspaces, payments and decisions per network, read from production on every
  load.

### Improved

- The workspace frame: a grouped, foldable sidebar, a status header and a command palette (Ctrl K or ⌘K).
- Lists ordered by what needs someone first, on Bills & receivables, Contractors and Counterparties, with the reason
  each row waits.
- Payments recorded within seconds of Circle settling them, and scheduled jobs run from Supabase Cron at the minute
  they are due.
- A first bill before the wallet when a workspace is created, with shadow mode offered from the start.
- Documentation led by a business's first decision and how payments are controlled, with screenshots of the app as it
  is.
- Text contrast that meets WCAG AA, keyboard focus visible on every control, and calm motion under reduced motion.

### Fixed

- A transfer is called failed only after Circle's answer is read, and every Circle request has a deadline.
- A second agent cycle cannot start while one is running.
- A payment to a counterparty never screened, or to a payee with no address, is held before anything is sent.
- A milestone release the wallet cannot cover is held.
- A payment approved in shadow mode goes to the address the card showed, and test USDC is never granted twice.
- HubSpot deal changes are recorded once, and its sync reads past HubSpot's search limit.

### Security & safety

- Row-level security under a dedicated tenant role, behind a per-workspace data access layer.
- A stop switch every deployment obeys, checked addresses, and screening that fails closed.
- Tighter payment integrity: one claim per decision, approver counts enforced, and the ledger chain checked as each
  entry is written.
- Four roles, owner, admin, approver and viewer, decide who may approve, pay or change settings.
- A member's API keys end with their membership, and pay-link tokens are kept out of analytics.

### Database & migrations

- 100 migrations, `0001_init.sql` to `0106_accounting_postings.sql` (numbers 0091 to 0093 and 0096 to 0098 are
  unused). They are idempotent and applied in filename order with `npm run db:migrate`; a release never runs them.

### Known limitations

- A beta: features and screens change often. The spending-limit and escrow contracts have not been audited.
- Arc mainnet supports USDC on Arc only. EURC, the USYC reserve, escrow, cross-chain payouts, x402 and shadow mode are
  Arc testnet only; Slack approves only on Arc testnet, and Telegram never approves.
- The USYC reserve needs Circle to allowlist a workspace's wallets.
- QuickBooks Online connects to sandbox companies until Intuit's app assessment is complete, and is read-only.
- Xero bookings wait for a person's approval; Arc testnet and shadow-mode payments are booked only into a Xero demo
  company.
- HubSpot is read-only, polled every 15 minutes, and its app is not yet verified by HubSpot.

[Unreleased]: https://github.com/duongnq2798/vestiarion/compare/v0.1.0-beta.16...HEAD
[0.1.0-beta.16]: https://github.com/duongnq2798/vestiarion/releases/tag/v0.1.0-beta.16
[0.1.0-beta.15]: https://github.com/duongnq2798/vestiarion/releases/tag/v0.1.0-beta.15
[0.1.0-beta.14]: https://github.com/duongnq2798/vestiarion/releases/tag/v0.1.0-beta.14
[0.1.0-beta.13]: https://github.com/duongnq2798/vestiarion/releases/tag/v0.1.0-beta.13
[0.1.0-beta.12]: https://github.com/duongnq2798/vestiarion/releases/tag/v0.1.0-beta.12
[0.1.0-beta.11]: https://github.com/duongnq2798/vestiarion/releases/tag/v0.1.0-beta.11
[0.1.0-beta.10]: https://github.com/duongnq2798/vestiarion/releases/tag/v0.1.0-beta.10
[0.1.0-beta.9]: https://github.com/duongnq2798/vestiarion/releases/tag/v0.1.0-beta.9
[0.1.0-beta.8]: https://github.com/duongnq2798/vestiarion/releases/tag/v0.1.0-beta.8
[0.1.0-beta.7]: https://github.com/duongnq2798/vestiarion/releases/tag/v0.1.0-beta.7
[0.1.0-beta.6]: https://github.com/duongnq2798/vestiarion/releases/tag/v0.1.0-beta.6
[0.1.0-beta.5]: https://github.com/duongnq2798/vestiarion/releases/tag/v0.1.0-beta.5
[0.1.0-beta.4]: https://github.com/duongnq2798/vestiarion/releases/tag/v0.1.0-beta.4
[0.1.0-beta.3]: https://github.com/duongnq2798/vestiarion/releases/tag/v0.1.0-beta.3
[0.1.0-beta.2]: https://github.com/duongnq2798/vestiarion/releases/tag/v0.1.0-beta.2
[0.1.0-beta.1]: https://github.com/duongnq2798/vestiarion/releases/tag/v0.1.0-beta.1
