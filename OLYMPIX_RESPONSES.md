# Responses to the Olympix results: BugPoCer and mutation testing

Olympix scanned Vestiarion's three contracts at commit `201191e` (scan of Dec 7, 2026): a BugPoCer Lite full scan
(4 issues across 10 findings) and a mutation run (96 mutants, 78 killed, 18 survived). This file answers every
finding and every surviving mutant. It follows [OLYMPIX_SUBMISSION.md](OLYMPIX_SUBMISSION.md), the pre-scan review
of Nov 30, whose IDs (F-01 to F-14) are referred to below.

The two spending-limit contracts that hold funds on Arc mainnet are immutable: no proxy, no owner beyond the
treasury, no upgrade path. A fix to their code is a new deployment, version 3, which each owner's wallet has to deploy
and approve itself. So for each finding this file says what changed now (tests, docs, app), and what version 3 takes.

| Contract | Arc mainnet address |
| --- | --- |
| VestiarionSpendingLimit | `0xd90cA89Fc318d0330Bb14eaeF78B72C3CA7E7fB6` |
| VestiarionSpendingLimitV2 | `0x00b83bA62F17cd49c9ccB8e782e166c481e5d94F` |
| VestiarionEscrow | Arc testnet only |

## Summary

| # | Finding | Severity | Verdict | Now | Version 3 |
| --- | --- | --- | --- | --- | --- |
| 5.1.1 a-d | Calendar-day buckets allow 2x burst over spending caps | Medium | True positive, known design trade-off | Documented in the contracts guide | Trailing window |
| 5.1.2 | Per-instance accounting allows cap and ref reuse across instances | Medium | True positive, known (stated during context validation) | Fixed in the app: a browser wallet now revokes version 1 before approving version 2 | `retired` stop, or a successor that reads its predecessor |
| 5.2.1 a-b | `pay` accepts the contract itself as payee | Low | True positive (our F-04, open) | Pinned by `test_F04_open_...` | `pay` refuses `address(this)` and the token |
| 5.2.2 a-c | Zero limit means "no cap" instead of zero spending | Low | Design decision, documented | Documented; the app never sends a lone 0 as a freeze | Considered: explicit sentinel or no lone 0 |
| Mutation | 18 of 96 mutants survived | n/a | True positive (test gaps) | Fixed: 11 new tests, all 96 mutants killed | n/a |

## 5.1.1 Calendar-day buckets allow 2x burst over spending caps (Medium, 4 findings)

**Verdict: true positive.** The figures count whole UTC days (`block.timestamp / 1 days`), and the 7-day figure sums
today and the six days before it. A payment at 23:59 UTC stops counting toward the daily figure at 00:00, and leaves
the 7-day sum when the seventh day after it begins, 6 days and 1 minute later. The PoC is right: with 50 USDC a day
and 150 USDC per 7 days, the agent's key can move 200 USDC in 6 days and 1 minute, and 100 USDC within minutes across
midnight.

This was a known choice, not an oversight: F-13 in our pre-scan review covers the day boundary, and
`test_F13_day_boundary` pins it. Calendar days were picked because the app's own off-chain limit, which holds any
payment past a figure for a person, counts the same UTC days. The contract and the screen therefore always agree on
"what the agent paid today". The cost of that choice is the burst Olympix describes, and the owner was not told about
it. That part was a gap.

What bounds it today:

- Only the agent's key can reach it. The agent is the one semi-trusted role, and its wallet holds only gas.
- The burst is at most 2x each figure, and the figures are the owner's. Mainnet workspaces start at 50 USDC a day and
  150 USDC per 7 days.
- The owner can stop everything at once by setting the treasury's approval of the contract to 0.

**Done now.** The contracts guide (`content/docs/contracts.mdx`) now says the figures count whole UTC days, that a
burst of up to twice each figure is possible across a boundary, and that figures should be set with that in mind.

**Version 3.** We will replace the calendar buckets with a trailing window. The leading option is hourly buckets
summed over the last 24 and 168 hours; we will measure its gas cost against a refilling allowance before choosing.
Finding (d) shows the burst is worst when only a 7-day figure is set. If version 3 keeps any bucketing, it will
require the daily figure.

## 5.1.2 Per-instance accounting allows cap and ref reuse across instances (Medium)

**Verdict: true positive.** We stated it during context validation, and the PoC confirms it. Version 2 starts with
empty `paid` and `spentOn`. While the treasury approves both contracts, the agent's key can spend each one's figures,
and pay a ref through version 2 that version 1 already paid.

How the upgrade ran at the scanned commit:

- **Passkey wallets (one user operation).** Version 2 is deployed, its figures set, version 2 approved and version 1's
  approval set to 0, all in one transaction. There is no window: version 1 cannot draw once version 2 can.
- **Browser wallets (three transactions).** Deploy version 2, approve it, then revoke version 1. Between the second
  and the third transaction both contracts could draw. This is the window the PoC uses.
- **In both cases** the app refuses the switch while any payment through version 1 is submitting or pending. The app
  never re-sends a payment it already made: payments are keyed by intent in the database, not by the contract.
  The app's own off-chain limit counts what the agent paid that day across both contracts. So the duplicate payment
  and the doubled figure need a compromised agent key, used inside that window.

**Done in the app.** For browser wallets, the revocation of version 1 now comes before the approval of version 2. The
three steps are: deploy version 2, revoke version 1, approve version 2.

- Between the last two steps the agent can move nothing. The app counts what the agent can move as the lesser of the
  wallet's USDC and its approval, so payments wait for cash instead of failing on chain.
- During that gap the wallet controls hide **Resume payments**, which would re-approve version 1.
- The revocation is refused while a payment is in flight through version 1.
- The approval of version 2 is recorded only while version 1's allowance still reads 0.

So, for an upgrade made from the app, the two contracts are never both approved. An owner can still approve version 1
again from their own wallet outside the app; the contracts themselves cannot prevent that before version 3.

**Version 3.** It will have an owner-callable permanent stop (a `retired` flag checked in `pay`), so that a successor's
approval and its predecessor's stop can be one owner action. Having the successor read its predecessor's `paid` is the
alternative we will weigh against it.

## 5.2.1 `pay` accepts the contract itself as payee, stranding USDC (Low, 2 findings)

**Verdict: true positive.** It is F-04 in our pre-scan review, left open because fixing it changes the bytecode
deployed on Arc mainnet. `test_F04_open_pay_to_contract_strands_funds` (version 1 and version 2) pins the current
behavior. As Olympix notes, the loss is bounded by the figures, and a compromised agent could already send the same
amount to any address. The real harm is a mistaken payee, and the fact that "the contract holds nothing" is not
enforced on this path. We agree with Low.

**Version 3.** `pay` reverts with `InvalidPayment` when `to` is the contract itself or the token. The two `F04_open`
tests are then turned around to expect the revert.

## 5.2.2 Zero limit means "no cap" instead of zero spending (Low, 3 findings)

**Verdict: design decision.** 0 is the documented "figure not set" value, and `setLimits(0, 0)` reverts so that at
least one figure always holds. The freeze is the approval, not the figures. What Olympix rightly points out is that
nothing said so to an owner.

How the app handles it:

- The limit form refuses 0 ("must be more than 0 USDC").
- A blank figure is the only way to leave a figure unset.
- On Arc mainnet the app requires at least one figure.

An owner can still call `setLimits(0, X)` directly from their own wallet. That is the trusted role misconfiguring its
own contract, which is why we keep this at Low.

**Done now.** The contracts guide now says that 0 means "not set", not "pay nothing", and that setting the approval
to 0 is how to stop every payment at once. `test_rejects_invalid_limits` (version 2, new) pins the lone-0 behavior.

**Version 3.** We will consider an explicit "unlimited" value, or refusing a lone 0, together with the trailing
window from 5.1.1. Both change what a figure means, so they belong in the same release.

## Mutation testing: 18 surviving mutants

**Verdict: true positive.** Each one was a gap in the Foundry suite, not in the contracts. Eleven new tests in
`test/foundry` kill all 18; the contracts are unchanged. We checked it by applying each surviving mutant from the CSV
in turn and running `forge test`: every one now fails at least one test. With the 78 already killed, that makes
96 of 96. The suite now has 50 tests, all passing.

| File:line (at `201191e`) | Mutant | Killed by |
| --- | --- | --- |
| SpendingLimitV2:40 | `FAST_FINALITY = 1001` | `test_fast_finality_is_confirmed`: the old test compared against the constant itself, so it moved with the mutant; the new one checks the literal 1000 |
| SpendingLimitV2:100 | `to == 0 && amount == 0` | `test_rejects_empty_payment` (version 2 had it for `payAcrossChains` only) |
| SpendingLimitV2:103 | `Paid` not emitted | `test_pay_emits_paid` |
| SpendingLimitV2:122 | `!= held && allowance != 0` | `test_refuses_a_balance_with_no_allowance_left`: a mock messenger that takes the whole total and sends one unit back |
| SpendingLimitV2:123 | `PaidAcrossChains` not emitted | `test_pay_across_chains_emits_paid_across_chains` |
| SpendingLimitV2:128 | `msg.sender == owner` | `test_only_owner_sets_limits` |
| SpendingLimitV2:139 | `spentThisWeek` with `* 1 days` | `test_weekly_figure_spans_seven_days` |
| SpendingLimitV2:148 | `weeklyLimit == 0` | `test_weekly_figure_spans_seven_days` |
| SpendingLimitV2:158 | `total -= ...` | `test_weekly_figure_spans_seven_days` |
| SpendingLimitV2:158 | `day + back` | `test_weekly_figure_spans_seven_days` |
| SpendingLimitV2:163 | `weeklyLimit_ != 0` | `test_rejects_invalid_limits` |
| SpendingLimitV2:167 | `LimitsSet` not emitted | `test_only_owner_sets_limits` |
| SpendingLimit:68 | `Paid` not emitted | `test_events` |
| SpendingLimit:98 | `LimitsSet` not emitted | `test_events` |
| Escrow:47 | `token_ == 0 && payer_ == 0` | `test_rejects_each_zero_address_at_setup` |
| Escrow:63 | `Funded` not emitted | `test_events` |
| Escrow:72 | `Released` not emitted | `test_events` |
| Escrow:82 | `Refunded` not emitted | `test_events` |

To reproduce, from the repository root with Foundry 1.5.1-stable:

```
forge test
```

## A note on the report's metadata

The report lists the branch as a Dependabot branch. The commit it names, `201191e`, is the merge of #626 into `main`,
and the three contract files there are byte-identical to the ones described in OLYMPIX_SUBMISSION.md (same SHA-256).
The results apply to the contracts as deployed.
