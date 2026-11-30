# Olympix submission: Vestiarion contracts

This review was run with Claude Code (Anthropic's coding agent, model Claude Opus 5.5) using the Canteen × Olympix
Arc Studio prompt word for word, not in Arc Studio itself. Slither and Foundry ran locally; their output is summarised
below.

## 1. Summary

| | |
| --- | --- |
| Project | Vestiarion (github.com/duongnq2798/vestiarion) |
| Date | 2026-11-30 |
| Review level | Max (Critical, High, Medium, Low, Informational) |
| Compiler | Solidity 0.8.37 (`0.8.37+commit.f401782d`), optimizer on at 200 runs, EVM `paris` (contracts/solc-settings.json) |
| Static analysis | Slither 0.11.6, all 102 detectors |
| Tests | Foundry 1.5.1-stable, `forge test` |

| File | SHA-256 before the review | SHA-256 after the fixes |
| --- | --- | --- |
| contracts/VestiarionEscrow.sol | `12ea2b228af5c7ecc0dc53afed1ad5e44311c673cc20dc10e2fb940e45711a52` | `c7988e97771d2b3a1f94b0675a8df6f9c67e817f12049bac596396eab10d101a` |
| contracts/VestiarionSpendingLimit.sol | `94ca2c5bf7cfd8d870ffd2b79645a7e010298708daf67d4871bb953d2b6e8ac2` | `94ca2c5bf7cfd8d870ffd2b79645a7e010298708daf67d4871bb953d2b6e8ac2` (unchanged) |
| contracts/VestiarionSpendingLimitV2.sol | `5da37ff4a6fc22b63d428134e24d02494e1154839ea8cd71d682e194f5107611` | `5da37ff4a6fc22b63d428134e24d02494e1154839ea8cd71d682e194f5107611` (unchanged) |

Which contracts hold funds on Arc mainnet (chain 5042):

- VestiarionSpendingLimit at `0xd90cA89Fc318d0330Bb14eaeF78B72C3CA7E7fB6` (deployer `0x49A0e31153562a81cdc79ACF6D138B1965F71631`).
- VestiarionSpendingLimitV2 at `0x00b83bA62F17cd49c9ccB8e782e166c481e5d94F` (deployer `0x70b069b0b7954beEa8939464a10042eC94F5d303`).
- Both are verified as an exact match on Sourcify. Each draws USDC from its treasury, a passkey wallet that approved it, and pays vendors on Arc or, for V2, burns through CCTP V2 for a mint on Base or Arbitrum. VestiarionEscrow is deployed on Arc testnet only.

The two spending-limit contracts were deliberately left unchanged, so the code Olympix scans is the code deployed on
Arc mainnet. Their open findings are listed in section 4 and will go into a version 3 after the Olympix results.

Behavior changes made by the fixes (VestiarionEscrow only):

- `fund` now reverts with `InvalidHold` when `refundAfter` is not later than the current block time (F-01). The app already refused such dates before calling it.
- `fund` now reverts with `InvalidHold` when the payee is the escrow itself (F-02).
- `Funded`, `Released` and `Refunded` are emitted before the token transfer instead of after it (F-12). The transaction still reverts as a whole if the transfer fails.

## 2. Findings

| ID | Severity | Source | Title | File and line | Status | Fix or reason |
| --- | --- | --- | --- | --- | --- | --- |
| F-01 | Low | Review | A hold could be funded with a refund date in the past, so the payer could take it back at once and the payee had no lock | contracts/VestiarionEscrow.sol:61 | Fixed | `fund` requires `refundAfter > block.timestamp` |
| F-02 | Low | Review | The escrow could be its own payee; `release` would then strand the hold in the contract | contracts/VestiarionEscrow.sol:61 | Fixed | `fund` rejects `payee == address(this)` |
| F-03 | Low | Review | The constructor accepts the treasury as the agent, which makes the agent the owner of its own figures | contracts/VestiarionSpendingLimit.sol:44, contracts/VestiarionSpendingLimitV2.sol:78 | Open | Fixing changes the bytecode deployed on Arc mainnet; the app never deploys it that way |
| F-04 | Low | Review | `pay` accepts the contract itself as the payee; the contract has no way to send tokens on, so they would be stuck | contracts/VestiarionSpendingLimit.sol:56, contracts/VestiarionSpendingLimitV2.sol:100 | Open | Same: needs a redeploy; only the agent can call `pay`, within the figures |
| F-05 | Informational | Review | The agent is immutable and the owner cannot pause the contract; the only stop is the treasury revoking its approval | contracts/VestiarionSpendingLimit.sol:20, contracts/VestiarionSpendingLimitV2.sol:47 | Accepted risk | By design: revoking the USDC approval stops every payment at once (tested) |
| F-06 | Informational | Review | USDC sent straight to the V2 contract stays there for good; there is no sweep | contracts/VestiarionSpendingLimitV2.sol:118 | Accepted risk | Nothing ever sends it there; payouts still work with a stray balance (tested) |
| F-07 | Informational | Review | `payAcrossChains` does not check that `recipient` is a 20-byte address | contracts/VestiarionSpendingLimitV2.sol:111 | Accepted risk | Allowed domains are EVM chains, where CCTP reads the low 20 bytes; the app encodes the address |
| F-08 | Informational | Review | The contracts assume the token returns `bool` from `transfer`, `transferFrom` and `approve` | all three contracts | Accepted risk | The token is USDC on Arc, fixed at deployment |
| F-09 | Informational | Review | VestiarionSpendingLimit's NatSpec says "Arc testnet" though it is deployed on Arc mainnet | contracts/VestiarionSpendingLimit.sol:15 | Accepted risk | Editing the comment changes the metadata hash and so the deployed-bytecode match |
| F-10 | High (Slither) | Slither `arbitrary-send-erc20` | `transferFrom` uses an arbitrary `from` | contracts/VestiarionSpendingLimit.sol:67, contracts/VestiarionSpendingLimitV2.sol:102, 119 | False positive | `from` is the immutable `treasury`; only the agent can call; the figures cap every call (tested) |
| F-11 | Medium (Slither) | Slither `reentrancy-balance` | `held` is read before external calls and compared after | contracts/VestiarionSpendingLimitV2.sol:118-122 | False positive | The check is a post-condition on purpose; the token and messenger are immutable Circle contracts, and the ref and spend are recorded before any call (tested with a messenger that pulls less) |
| F-12 | Low (Slither) | Slither `reentrancy-events` | Events emitted after external calls | contracts/VestiarionEscrow.sol:62-82, contracts/VestiarionSpendingLimit.sol:68, contracts/VestiarionSpendingLimitV2.sol:103, 123 | Fixed (escrow); Accepted risk (spending limits) | Escrow emits before the transfer; the spending limits call only USDC and TokenMessengerV2 after updating all state |
| F-13 | Low (Slither) | Slither `timestamp` | `block.timestamp` used for comparisons | contracts/VestiarionEscrow.sol:79, contracts/VestiarionSpendingLimit.sol:88, contracts/VestiarionSpendingLimitV2.sol:157 | Accepted risk | Day-sized windows; a few seconds of drift cannot move a payment across more than one day boundary (tested) |
| F-14 | Informational (Slither) | Slither `too-many-digits` | Long literal for `FORWARD_HOOK` | contracts/VestiarionSpendingLimitV2.sol:42 | False positive | It is "cctp-forward" padded to 32 bytes, as Circle's Forwarding Service expects (tested) |

## 3. Tests

Command, from the repository root with Foundry 1.5.1-stable:

```
forge test
```

Result: **39 passed, 0 failed, 0 skipped** in 3 suites; the two fuzz tests ran 1,000 times each. The suite needs no
library: `test/foundry/Support.sol` declares the cheatcodes it uses and holds the USDC and TokenMessengerV2 mocks.
The repository's existing in-process EVM tests (Vitest) also pass, with two new cases for F-01 and F-02.

| Test file | Tests | Finding IDs covered |
| --- | --- | --- |
| test/foundry/VestiarionEscrow.t.sol | 9 | F-01, F-02, F-12, plus fund, release, refund, payer-only and once-only behavior |
| test/foundry/VestiarionSpendingLimit.t.sol | 15 (1 fuzz) | F-03, F-04, F-05, F-10, F-13, plus daily and 7-day figures, refs, owner-only limits, setup checks |
| test/foundry/VestiarionSpendingLimitV2.t.sol | 15 (1 fuzz) | F-03, F-04, F-06, F-11, F-14, plus CCTP burn arguments, domain bitmap (including domains past bit 255), fee cap, fee counted in the figures, refs shared between `pay` and `payAcrossChains` |
| tests/escrow-contract.test.ts (Vitest) | 9 | F-01, F-02 |

Tests named `test_F03_open_...` and `test_F04_open_...` record the current behavior of the open findings; they will
be inverted when version 3 fixes them.

## 4. Open items

- **F-03: the agent may equal the treasury.** Risk: if a workspace were set up with the same address as agent and treasury, that address could raise its own limits, and the limits would protect nothing. The app always creates a separate agent wallet, so no deployed contract is set up this way. Decision: add `agent_ != treasury_` to the constructor in a version 3, deployed for new workspaces after the Olympix results.
- **F-04: `pay` to the contract itself strands money.** Risk: if the agent's key were misused, it could send up to the daily figure into the contract, where nobody could take it out. Decision: reject `to == address(this)` in version 3, together with F-03.
- The accepted risks F-05 to F-09 and F-12 to F-13 stay as described in section 2.

## 5. Audit Provenance

| Step | Tool | Version | Scope | Result |
| --- | --- | --- | --- | --- |
| Manual review (max level) | Claude Code, Claude Opus 5.5, Arc Studio prompt | 2026-11-30 | contracts/*.sol | 9 findings (F-01 to F-09) |
| Static analysis, before the fixes | Slither | 0.11.6, 102 detectors | contracts/*.sol | 16 results in 5 detector types (F-10 to F-14) |
| Static analysis, after the fixes | Slither | 0.11.6, 102 detectors | contracts/*.sol (test/ filtered) | 14 results; the escrow's 3 `reentrancy-events` results are gone, the rest are accepted risks or false positives |
| Unit and fuzz tests | Foundry `forge test` | 1.5.1-stable | test/foundry/*.t.sol | 39 passed, 0 failed |
| Existing in-process EVM tests | Vitest | 5.1.0 | tests/escrow-contract.test.ts, tests/spending-limit-contract.test.ts | Passed |
