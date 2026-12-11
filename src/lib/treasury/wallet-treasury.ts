import { decodeFunctionResult, encodeFunctionData, erc20Abi, parseEther, type Hex } from "viem";
import { walletTreasuryAvailable, type WalletHost } from "../config";
import { currentConfig, currentOrgConfig, currentOrgId, NoOrgScopeError } from "../context";
import { db, platformDb, unwrap } from "../dal";
import { withOrg } from "../dal/scope";
import type { LedgerEntryInput } from "../ledger";
import { appendLedgerEntryBestEffort } from "../ledger-best-effort";
import { MAINNET_NOT_OPEN, mayUseMainnet } from "../mainnet";
import { networkOf, networkProfile, type NetworkProfile } from "../network";
import { workspaceNetwork } from "../workspace-network";
import { readOutflowBudget, type OutflowBudget } from "../agent/outflow-budget";
import { budgetLoosened } from "../agent-budget";
import { PauseError, pauseAgent, pauseStateOf, resumeAgent, type PauseErrorCode } from "../platform/pause";
import { passkeySetupCalls, spendingLimitSalt } from "../passkey-treasury";
import { circleFailureLabel, defaultCircleClient, type CircleClientFactory } from "../circle/check";
import { ensureNotificationSubscription } from "../circle/notifications";
import { AGENT_WALLET_SET, createWallet, walletIdempotencyKey, walletSetIdNamed } from "../circle/provision";
import { withDeadline } from "../circle/settlement";
import { MAX_ALLOWANCE } from "../circle/spending-limit-setup";
import { SPENDING_LIMIT_ABI, usdcUnits } from "../spending-limit/onchain";
import { spendingLimitTerms, type SpendingLimitVersion } from "../spending-limit/deployment";
import { asAddress, treasuryChain, type TreasuryChain } from "./chain";
import {
  approvalIn,
  deploymentData,
  limitsSetIn,
  userOperationSucceeded,
  verifyApproval,
  verifyDeployedAt,
  verifyDeployment,
  verifyWalletProof,
  walletProofMessage,
} from "./verify";

/**
 * The setup of a workspace that pays from its owner's own wallet (docs/superpowers/specs/2026-10-07-wallet-treasury-
 * design.md W3, W5–W10), one step after another: the owner proves their wallet; Vestiarion creates the agent's wallet
 * in its own agent account; the owner deploys the contract and approves it from their wallet; on a network whose agent
 * pays its own gas, the owner sends it some. The server builds every transaction the owner's wallet sends and reads
 * every result back from the chain before it records it (W7).
 */

export type WalletTreasuryStep = "wallet" | "agent" | "deploy" | "approve" | "gas" | "recovery" | "ready";

/** Which kind of wallet signs for the treasury: a browser wallet such as MetaMask, or a passkey (passkey treasury K3). */
export type TreasurySigner = "wallet" | "passkey";

/**
 * What a passkey wallet needs before its setup (K5): 0.50 USDC for the agent's gas, and 0.25 for the first user
 * operation's fee. EntryPoint v0.7 sets the whole fee aside before the calls run: the first live setup, on 2026-10-07,
 * set aside 0.146 USDC and spent 0.071 of it, and the rest stays the wallet's for its next operations (final review I2).
 */
export const PASSKEY_SETUP_USDC = 0.75;

/** What the Go live panel shows of the setup: nothing secret, and no Circle wallet id. */
export interface WalletTreasuryStatus {
  step: WalletTreasuryStep;
  wallet: string | null;
  agent: string | null;
  contract: string | null;
  /** The contract's own figures, once deployed; null for a figure not set. */
  dailyUsdc: number | null;
  weeklyUsdc: number | null;
  /** Read from the chain; null when not read, or not readable now. */
  walletUsdc: number | null;
  spendableUsdc: number | null;
  agentGasUsdc: number | null;
  /** What the agent must hold to go live: the profile's gas reserve, 0 where its gas is paid for it. */
  agentGasMinimumUsdc: number;
  /** Which kind of wallet signs for the treasury (passkey treasury K3). */
  signer: TreasurySigner;
  /** A passkey treasury's recovery: registered, explicitly skipped, or not decided yet (K8). Always null on the wallet route. */
  recovery: "registered" | "skipped" | null;
  /** The USDC the wallet must hold before its setup can be sent: the passkey route's, 0 on the wallet route (K5). */
  setupNeedsUsdc: number;
  /** The workspace's agent spending limit, which a setup's figures start from (final review I4); null for one not set. */
  limitDailyUsdc: number | null;
  limitWeeklyUsdc: number | null;
  /** What the contract may move of the wallet's USDC, once deployed: without a cap, up to one, or nothing since the owner stopped it (treasury wallet controls C1); null before, or when unread. */
  approval: "unlimited" | "stopped" | number | null;
  /**
   * Whether the chain answered for both of the contract's figures, so a null figure above is one it does not hold
   * (review C1). False before the contract, or when the node did not answer: the figures can then not be changed here.
   */
  figuresRead: boolean;
  /** The contract's version (docs/superpowers/specs/2026-10-19-spending-limit-v2-cross-chain-design.md V9): 2 also pays another chain. */
  version: SpendingLimitVersion;
  /**
   * The upgrade to version 2 the owner can make or finish (V10): `offer` while version 1 carries the payments on a network
   * with CCTP; `stop` once version 2 is deployed (`next`), to take version 1's approval back (`previous`) first; `approve`
   * once that is recorded, with the agent's payments waiting meanwhile; `revoke` while a version 1 that version 2
   * already replaced is still approved, from an upgrade made before the revocation came first; null when there is nothing
   * to do.
   */
  upgrade: { state: "offer" | "stop" | "approve" | "revoke"; next: string | null; previous: string | null } | null;
}

export type WalletTreasuryErrorCode =
  | "unavailable"
  | "not_allowed"
  | "proof_refused"
  | "not_an_eoa"
  | "wrong_step"
  | "invalid_figures"
  | "chain_refused"
  | "chain_unreadable"
  | "agent_failed"
  | "in_flight";

const MESSAGES: Record<WalletTreasuryErrorCode, string> = {
  unavailable: "Paying from your own wallet is not available for this workspace on this deployment.",
  not_allowed: MAINNET_NOT_OPEN,
  proof_refused: "The wallet's signature could not be accepted; sign again.",
  not_an_eoa: "That address is a contract, not a wallet in your browser. Use a wallet such as MetaMask or Rabby.",
  wrong_step: "That step is not the one this workspace is on; reload the page.",
  invalid_figures: "Set a daily figure, a 7-day figure, or both, above 0 USDC. The 7-day figure cannot be below the daily one.",
  chain_refused: "The chain does not show what was expected; nothing was recorded.",
  chain_unreadable: "The chain could not be read just now; nothing was recorded. Try again in a moment.",
  agent_failed: "Circle did not create the agent's wallet; nothing was recorded. Try again in a moment.",
  in_flight: "A payment is in flight through your current contract. The new contract takes over once it settles: check again in a few minutes.",
};

export class WalletTreasuryError extends Error {
  constructor(
    readonly code: WalletTreasuryErrorCode,
    message: string = MESSAGES[code]
  ) {
    super(message);
    this.name = "WalletTreasuryError";
  }
}

/** A transaction for the owner's wallet to send: no `to` for a deployment, the value in wei as a decimal string. */
export interface PreparedTransaction {
  to: string | null;
  data: string;
  value: string;
  chainId: number;
}

export interface WalletTreasuryDeps {
  chain?: TreasuryChain;
  circle?: CircleClientFactory;
  now?: number;
  /** The agent's pause switch, which a stop sets and a resume lifts (treasury wallet controls C4). */
  agentPause?: AgentPause;
}

/** The pause switch as a control uses it: the real one (`src/lib/platform/pause.ts`) unless a test gives another. */
export interface AgentPause {
  state(orgId: string): Promise<{ reason: string | null } | null>;
  pause(input: { orgId: string; actorId: string; reason: string }): Promise<void>;
  resume(input: { orgId: string; actorId: string }): Promise<void>;
}

const PLATFORM_PAUSE: AgentPause = { state: pauseStateOf, pause: pauseAgent, resume: resumeAgent };

/** What the owner sends the agent for its gas, where it pays its own (W10). */
const AGENT_GAS_USDC = "0.5";
/** How long the agent's account is given to make its notification subscription. */
const SUBSCRIBE_DEADLINE_MS = 10_000;
/** An allowance this large is unlimited for every purpose: half of uint256. */
export const UNLIMITED = 2n ** 255n;
const TX_HASH = /^0x[0-9a-fA-F]{64}$/;

interface OrgFacts {
  slug: string;
  mode: "sandbox" | "live";
  walletHost: WalletHost | null;
  network: NetworkProfile;
  credentials: boolean;
}

async function orgFacts(orgId: string): Promise<OrgFacts> {
  const row = unwrap(
    await platformDb().from("orgs").select("slug, mode, wallet_host, network, api_key_stored:circle_api_key_enc->>k").eq("id", orgId).single()
  ) as { slug: string; mode: "sandbox" | "live"; wallet_host: string | null; network: string | null; api_key_stored: string | null };
  const host = row.wallet_host === "own" || row.wallet_host === "hosted" || row.wallet_host === "external" ? row.wallet_host : null;
  return { slug: row.slug, mode: row.mode, walletHost: host, network: networkProfile(networkOf(row.network)), credentials: row.api_key_stored !== null };
}

/** Every step: Arc mainnet open to the person, the path offered here, and the workspace not live yet. */
function admit(org: OrgFacts, actorEmail: string | null | undefined): void {
  if (org.network.id === "arc-mainnet" && !mayUseMainnet(actorEmail, currentConfig())) throw new WalletTreasuryError("not_allowed");
  if (!walletTreasuryAvailable(currentConfig(), org.network)) throw new WalletTreasuryError("unavailable");
  if (org.mode === "live") throw new WalletTreasuryError("wrong_step", "This workspace is live already.");
}

function scopedOrgId(): string | null {
  try {
    return currentOrgId();
  } catch (error) {
    if (error instanceof NoOrgScopeError) return null;
    throw error;
  }
}

export function inScopeOf<T>(orgId: string, actorId: string | undefined, fn: () => Promise<T>): Promise<T> {
  return scopedOrgId() === orgId ? fn() : withOrg(orgId, fn, { userId: actorId });
}

export function record(orgId: string, actorId: string, entry: Omit<LedgerEntryInput, "actor" | "domain">): Promise<void> {
  return appendLedgerEntryBestEffort(orgId, { actor: "human", domain: "system", ...entry }, scopedOrgId() === orgId ? {} : { enterScope: { userId: actorId } });
}

export interface ContractRow {
  id: string;
  treasury_kind: string | null;
  treasury_address: string | null;
  agent_wallet_id: string | null;
  agent_address: string | null;
  address: string | null;
  deploy_tx_hash: string | null;
  approve_tx_hash: string | null;
  enforced: boolean;
  treasury_signer: TreasurySigner | null;
  recovery_address: string | null;
  recovery_skipped_at: string | null;
  /** Absent before migration 0132 (spending limit v2 V9): the row is then version 1, with no upgrade. */
  version?: number | null;
  next_address?: string | null;
  next_deploy_tx_hash?: string | null;
  previous_address?: string | null;
  previous_revoke_tx_hash?: string | null;
}

/** The workspace's contract row, whole, so it reads the same before migration 0132 as after (spending limit v2 V9). */
export async function contractRow(): Promise<ContractRow | null> {
  const found = await db().from("spending_limit_contracts").select("*").maybeSingle<ContractRow>();
  if (found.error) throw new Error(found.error.message);
  return found.data ?? null;
}

async function operatingAccount(): Promise<{ id: string; address: string | null; circle_wallet_id: string | null } | null> {
  const found = await db().from("accounts").select("id, address, circle_wallet_id").eq("kind", "operating").maybeSingle<{ id: string; address: string | null; circle_wallet_id: string | null }>();
  if (found.error) throw new Error(found.error.message);
  return found.data ?? null;
}

/** The owner's wallet, the agent and the contract, in scope, as each step needs them; `wrong_step` where one is missing. */
export async function setup(need: { agent?: boolean; contract?: boolean }): Promise<{ wallet: Hex; row: ContractRow | null; network: NetworkProfile }> {
  if (currentOrgConfig().chain.walletHost !== "external") throw new WalletTreasuryError("wrong_step", "Choose your own wallet first.");
  const operating = await operatingAccount();
  if (!operating?.address) throw new WalletTreasuryError("wrong_step", "Choose your own wallet first.");
  const row = await contractRow();
  if (need.agent && !row?.agent_address) throw new WalletTreasuryError("wrong_step", "Create the agent's wallet first.");
  if (need.contract && !row?.address) throw new WalletTreasuryError("wrong_step", "Deploy the contract from your wallet first.");
  return { wallet: asAddress(operating.address), row, network: workspaceNetwork() };
}

export async function readOrRefuse<T>(read: () => Promise<T>): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if (error instanceof WalletTreasuryError) throw error;
    throw new WalletTreasuryError("chain_unreadable");
  }
}

export async function tolerant<T>(read: () => Promise<T>): Promise<T | null> {
  try {
    return await read();
  } catch {
    return null;
  }
}

const usdcOf = (units: bigint | null) => (units === null ? null : Number(units) / 1_000_000);
const nativeUsdcOf = (wei: bigint | null) => (wei === null ? null : Number(wei / 1_000_000_000_000n) / 1_000_000);

/** Where the setup stands, with the chain's figures where they can be read (W10, W12). */
export async function walletTreasuryStatus(orgId: string, deps: WalletTreasuryDeps = {}): Promise<WalletTreasuryStatus> {
  return inScopeOf(orgId, undefined, async () => {
    const network = workspaceNetwork();
    const external = currentOrgConfig().chain.walletHost === "external";
    const operating = external ? await operatingAccount() : null;
    const row = external ? await contractRow() : null;
    const status: WalletTreasuryStatus = {
      step: "wallet",
      wallet: operating?.address ? asAddress(operating.address) : null,
      agent: row?.agent_address ? asAddress(row.agent_address) : null,
      contract: row?.address ? asAddress(row.address) : null,
      dailyUsdc: null,
      weeklyUsdc: null,
      walletUsdc: null,
      spendableUsdc: null,
      agentGasUsdc: null,
      agentGasMinimumUsdc: network.gasReserveUsdc,
      signer: row?.treasury_signer === "passkey" ? "passkey" : "wallet",
      recovery: null,
      setupNeedsUsdc: 0,
      limitDailyUsdc: null,
      limitWeeklyUsdc: null,
      approval: null,
      figuresRead: false,
      version: contractVersion(row?.version),
      upgrade: null,
    };
    if (external) {
      const limit = await readOutflowBudget(db());
      status.limitDailyUsdc = limit?.dailyUsdc ?? null;
      status.limitWeeklyUsdc = limit?.weeklyUsdc ?? null;
    }
    if (status.signer === "passkey") {
      status.recovery = row?.recovery_address ? "registered" : row?.recovery_skipped_at ? "skipped" : null;
      status.setupNeedsUsdc = PASSKEY_SETUP_USDC;
    }
    if (!status.wallet) return status;
    const chain = deps.chain ?? treasuryChain(network);
    const wallet = status.wallet as Hex;
    const balance = await tolerant(() => chain.usdcBalance(wallet));
    status.walletUsdc = usdcOf(balance);
    if (!status.agent) return { ...status, step: "agent" };
    status.agentGasUsdc = nativeUsdcOf(await tolerant(() => chain.nativeBalance(status.agent as Hex)));
    if (!status.contract) return { ...status, step: "deploy" };
    const contract = status.contract as Hex;
    const figure = (functionName: "dailyLimit" | "weeklyLimit") =>
      tolerant(async () => decodeFunctionResult({ abi: SPENDING_LIMIT_ABI, functionName, data: await chain.read(contract, encodeFunctionData({ abi: SPENDING_LIMIT_ABI, functionName })) }) as bigint);
    const [daily, weekly, allowance] = await Promise.all([figure("dailyLimit"), figure("weeklyLimit"), tolerant(() => chain.allowance(wallet, contract))]);
    status.dailyUsdc = daily ? usdcOf(daily) : null;
    status.weeklyUsdc = weekly ? usdcOf(weekly) : null;
    status.figuresRead = daily !== null && weekly !== null;
    status.spendableUsdc = balance === null || allowance === null ? null : usdcOf(balance < allowance ? balance : allowance);
    status.approval = allowance === null ? null : allowance === 0n ? "stopped" : allowance >= UNLIMITED ? "unlimited" : Number(allowance) / 1_000_000;
    if (!row?.enforced) return { ...status, step: "approve" };
    status.upgrade = await upgradeState(row, { chain, wallet, network });
    if (network.gasReserveUsdc > 0 && (status.agentGasUsdc === null || status.agentGasUsdc < network.gasReserveUsdc)) return { ...status, step: "gas" };
    // A passkey treasury decides its recovery before it goes live (K8).
    if (status.signer === "passkey" && status.recovery === null) return { ...status, step: "recovery" };
    return { ...status, step: "ready" };
  });
}

/**
 * What the agent can move from the owner's own wallet now, in the current workspace's scope: the lesser of the wallet's
 * USDC and its approval to the contract, as Settings shows it and the provider's balance counts it (W12); 0 before the
 * contract is deployed. Null for a workspace not paying from its owner's own wallet, with no wallet chosen, or whose
 * chain cannot be read. The console's Get started reads it while the stored balance says nothing is there, since only a
 * cycle or the balance tile writes that (own wallet fund step F1, F2).
 */
export async function agentMovableUsdc(deps: WalletTreasuryDeps = {}): Promise<number | null> {
  if (currentOrgConfig().chain.walletHost !== "external") return null;
  const operating = await operatingAccount();
  if (!operating?.address) return null;
  const row = await contractRow();
  if (!row?.address) return 0;
  const chain = deps.chain ?? treasuryChain(workspaceNetwork());
  const wallet = asAddress(operating.address);
  const [balance, allowance] = await Promise.all([tolerant(() => chain.usdcBalance(wallet)), tolerant(() => chain.allowance(wallet, asAddress(row.address as string)))]);
  if (balance === null || allowance === null) return null;
  return usdcOf(balance < allowance ? balance : allowance);
}

/** A row's version: 2 only when it says so, so a row from before migration 0132 is version 1. */
export function contractVersion(value: unknown): SpendingLimitVersion {
  return value === 2 || value === "2" ? 2 : 1;
}

/**
 * Whether migration 0132 has run (V9): a row read whole carries `version` once it has. Before it, nothing about version 2
 * is written or offered: setups deploy version 1, as they did, and the upgrade waits, so no step the owner pays gas
 * for is refused at its recording.
 */
export function versionsRecorded(row: ContractRow | null | undefined): boolean {
  return Boolean(row) && Object.prototype.hasOwnProperty.call(row, "version");
}

/** The terms a setup deploys with: version 2's on a network with CCTP, once the row can record it; version 1's otherwise. */
export function setupTerms(row: ContractRow | null | undefined, network: NetworkProfile) {
  return versionsRecorded(row) ? spendingLimitTerms(network) : null;
}

/** The version to write with a recorded deployment: none before migration 0132, whose row has nowhere to keep it. */
const versionField = (row: ContractRow | null | undefined, version: SpendingLimitVersion) => (versionsRecorded(row) ? { version } : {});

/**
 * Where an enforced contract's upgrade to version 2 stands (V10): offered while version 1 carries the payments on a
 * network that deploys version 2; once version 2 is deployed, version 1's approval to take back, then version 2 to
 * approve, so the two never both draw (Olympix BugPoCer 5.1.2); to revoke while a version 1 that version 2 replaced is
 * still approved, as USDC itself answers (one it does not answer for is asked for again rather than taken as done).
 */
async function upgradeState(row: ContractRow, read: { chain: TreasuryChain; wallet: Hex; network: NetworkProfile }): Promise<WalletTreasuryStatus["upgrade"]> {
  if (!versionsRecorded(row)) return null;
  if (contractVersion(row.version) === 1) {
    if (!spendingLimitTerms(read.network)) return null;
    if (!row.next_address) return { state: "offer", next: null, previous: null };
    const next = asAddress(row.next_address);
    return row.previous_revoke_tx_hash ? { state: "approve", next, previous: asAddress(row.address as string) } : { state: "stop", next, previous: asAddress(row.address as string) };
  }
  // Done once the revocation is recorded; until then asked for, even where the allowance reads 0 already (a revocation
  // sent elsewhere, or not recorded yet), so its record and its entry are never skipped.
  if (!row.previous_address || row.previous_revoke_tx_hash) return null;
  return { state: "revoke", next: null, previous: asAddress(row.previous_address) };
}

/** The message the owner's wallet signs for this workspace now (W3). */
export async function proofMessage(input: { orgId: string; address: string; now?: number }): Promise<string> {
  const org = await orgFacts(input.orgId);
  return walletProofMessage({ orgSlug: org.slug, network: org.network, address: input.address, issuedAt: new Date(input.now ?? Date.now()).toISOString() });
}

/**
 * The owner proves their wallet, and it becomes the workspace's treasury (W1, W3): only while the workspace has chosen
 * no other host and has no Circle credentials, and, once chosen, until its contract is deployed. The address must be a
 * wallet, not a contract.
 */
export async function chooseWalletTreasury(
  input: { orgId: string; actorId: string; actorEmail?: string | null; address: string; message: string; signature: string },
  deps: WalletTreasuryDeps = {}
): Promise<void> {
  const org = await orgFacts(input.orgId);
  admit(org, input.actorEmail);
  if (org.credentials || (org.walletHost !== null && org.walletHost !== "external")) {
    throw new WalletTreasuryError("wrong_step", "This workspace chose where its wallets live already; start a new workspace to pay from your own wallet.");
  }
  let address: Hex;
  try {
    address = asAddress(input.address);
  } catch {
    throw new WalletTreasuryError("proof_refused", "That is not a wallet address.");
  }
  const proof = await verifyWalletProof({ message: input.message, signature: input.signature as Hex, address, orgSlug: org.slug, network: org.network, now: deps.now });
  if (!proof.ok) throw new WalletTreasuryError("proof_refused", proof.reason);
  const chain = deps.chain ?? treasuryChain(org.network);
  if ((await readOrRefuse(() => chain.code(address))) !== "0x") throw new WalletTreasuryError("not_an_eoa");

  await placeTreasury({ orgId: input.orgId, actorId: input.actorId, address, signer: "wallet" }, {
    action: "treasury_wallet_proven",
    summary: `The workspace pays from ${address}, its owner's own wallet`,
    detail: { by: input.actorId, address, message: input.message, signature: input.signature, network: org.network.id },
  });
}

/**
 * The owner's passkey wallet becomes the workspace's treasury (passkey treasury K3): by its address alone, on the same
 * terms as a browser wallet (W1, W3). No signature is asked: control is proven on chain when the wallet approves its
 * contract itself, which only its passkey can do, and an address the owner does not control never gets past setup.
 */
export async function choosePasskeyTreasury(input: { orgId: string; actorId: string; actorEmail?: string | null; address: string }): Promise<void> {
  const org = await orgFacts(input.orgId);
  admit(org, input.actorEmail);
  if (org.credentials || (org.walletHost !== null && org.walletHost !== "external")) {
    throw new WalletTreasuryError("wrong_step", "This workspace chose where its wallets live already; start a new workspace to pay from your own wallet.");
  }
  let address: Hex;
  try {
    address = asAddress(input.address);
  } catch {
    throw new WalletTreasuryError("proof_refused", "That is not a wallet address.");
  }
  await placeTreasury({ orgId: input.orgId, actorId: input.actorId, address, signer: "passkey" }, {
    action: "treasury_wallet_chosen",
    summary: `The workspace pays from ${address}, its owner's passkey wallet`,
    detail: { by: input.actorId, address, signer: "passkey", network: org.network.id },
  });
}

/**
 * Makes `address` the workspace's treasury, signed for by `signer`, until its contract is deployed: the host, the
 * operating account's address, and the contract row, which exists from the choice on (K12); then the ledger entry.
 */
async function placeTreasury(
  input: { orgId: string; actorId: string; address: Hex; signer: TreasurySigner },
  entry: Omit<LedgerEntryInput, "actor" | "domain">
): Promise<void> {
  const { address } = input;
  await inScopeOf(input.orgId, input.actorId, async () => {
    const existing = await contractRow();
    if (existing?.address) throw new WalletTreasuryError("wrong_step", "The wallet is fixed once its contract is deployed.");
    const chosen = unwrap(
      await platformDb()
        .from("orgs")
        .update({ wallet_host: "external" })
        .eq("id", input.orgId)
        .eq("mode", "sandbox")
        .is("circle_api_key_enc", null)
        .or("wallet_host.is.null,wallet_host.eq.external")
        .select("id")
    ) as Array<{ id: string }>;
    if (chosen.length === 0) throw new WalletTreasuryError("wrong_step", "This workspace chose where its wallets live already.");
    const placed = unwrap(await db().from("accounts").update({ address }).eq("kind", "operating").is("circle_wallet_id", null).select("id")) as Array<{ id: string }>;
    if (placed.length === 0) throw new WalletTreasuryError("wrong_step", "This workspace's operating account has a Circle wallet already.");
    const fields = { treasury_kind: "external", treasury_address: address, treasury_signer: input.signer };
    const written = existing
      ? await db().from("spending_limit_contracts").update(fields).eq("id", existing.id).is("address", null)
      : await db().from("spending_limit_contracts").insert({ ...fields, created_by: input.actorId });
    if (written.error) throw new Error(written.error.message);
    await record(input.orgId, input.actorId, entry);
  });
}

/**
 * Creates the workspace's agent wallet in Vestiarion's agent account, once (W5): it is the only address that may pay
 * through the contract, and holds only gas. A second call keeps the first wallet.
 */
export async function createAgentWallet(input: { orgId: string; actorId: string; actorEmail?: string | null }, deps: WalletTreasuryDeps = {}): Promise<void> {
  const org = await orgFacts(input.orgId);
  admit(org, input.actorEmail);
  // A scope of its own, always: one opened before the choice in the same request holds the workspace's configuration
  // from before it, without the external host and the agent account (final review I1).
  const freshScope = (fn: () => Promise<void>) => withOrg(input.orgId, fn, { userId: input.actorId });
  await freshScope(async () => {
    const { wallet, row, network } = await setup({});
    if (row?.agent_address) return;
    const { circleApiKey: apiKey, circleEntitySecret: entitySecret } = currentOrgConfig().chain;
    if (!apiKey || !entitySecret) throw new WalletTreasuryError("unavailable");
    const factory = deps.circle ?? defaultCircleClient;
    const client = factory({ apiKey, entitySecret });
    let agent: { id: string; address: string };
    try {
      const walletSetId = await walletSetIdNamed(client, AGENT_WALLET_SET);
      agent = await createWallet(client, {
        walletSetId,
        chain: network.circleBlockchain,
        accountType: network.walletAccountType,
        idempotencyKey: walletIdempotencyKey(input.orgId, "wallet-treasury-agent"),
      });
    } catch (error) {
      console.warn("wallet treasury: the agent's wallet was not created", circleFailureLabel(error));
      throw new WalletTreasuryError("agent_failed");
    }
    const fields = { treasury_kind: "external", treasury_address: wallet, agent_wallet_id: agent.id, agent_address: asAddress(agent.address) };
    const written = row
      ? await db().from("spending_limit_contracts").update(fields).eq("id", row.id).is("agent_address", null)
      : await db().from("spending_limit_contracts").insert({ ...fields, created_by: input.actorId }).select("id").single();
    if (written.error) throw new Error(written.error.message);
    await record(input.orgId, input.actorId, {
      action: "agent_wallet_created",
      summary: `Created the agent's wallet ${fields.agent_address}, which pays through the workspace's contract`,
      detail: { by: input.actorId, address: fields.agent_address },
    });
    // Circle tells Vestiarion when the agent's payments settle (W15): from production only, best effort, bounded.
    if (process.env.VERCEL_ENV === "production") {
      try {
        await withDeadline(ensureNotificationSubscription(factory({ apiKey, entitySecret })), SUBSCRIBE_DEADLINE_MS, "Circle did not answer the subscription");
      } catch (error) {
        console.warn("Circle notifications not subscribed for the agent account", circleFailureLabel(error));
      }
    }
  });
}

/**
 * The figures to deploy with, in units: the owner's, each empty one the workspace's agent spending limit's (W6). Each
 * defaults on its own, since the contract reads 0 as no limit: leaving one empty never deploys it unbounded.
 */
async function deploymentFigures(dailyUsdc: number | null, weeklyUsdc: number | null): Promise<{ daily: bigint; weekly: bigint }> {
  const budget = dailyUsdc === null || weeklyUsdc === null ? await readOutflowBudget(db()) : null;
  const daily = dailyUsdc ?? budget?.dailyUsdc ?? null;
  const weekly = weeklyUsdc ?? budget?.weeklyUsdc ?? null;
  // A figure too small to be one unit of USDC would be deployed as 0, no limit.
  const valid = (value: number | null) => value === null || (Number.isFinite(value) && value > 0 && usdcUnits(value) > 0n);
  if (!valid(daily) || !valid(weekly) || (daily === null && weekly === null) || (daily !== null && weekly !== null && weekly < daily)) {
    throw new WalletTreasuryError("invalid_figures");
  }
  return { daily: daily === null ? 0n : usdcUnits(daily), weekly: weekly === null ? 0n : usdcUnits(weekly) };
}

/** The deployment the owner's wallet sends (W6, W7): Vestiarion's contract with this wallet, agent and figures. */
export async function prepareDeployment(input: { orgId: string; dailyUsdc: number | null; weeklyUsdc: number | null }): Promise<PreparedTransaction> {
  return inScopeOf(input.orgId, undefined, async () => {
    const { wallet, row, network } = await setup({ agent: true });
    if (row?.approve_tx_hash) throw new WalletTreasuryError("wrong_step", "The contract is approved already.");
    const figures = await deploymentFigures(input.dailyUsdc, input.weeklyUsdc);
    // Version 2 wherever the network has CCTP, once the row can record it (spending limit v2 V8, V9).
    const terms = setupTerms(row, network);
    return {
      to: null,
      data: deploymentData({ usdc: network.tokens.USDC, treasury: wallet, agent: row?.agent_address as string, dailyUnits: figures.daily, weeklyUnits: figures.weekly, terms }),
      value: "0",
      chainId: network.chainId,
    };
  });
}

export function txHash(value: string): Hex {
  if (!TX_HASH.test(value.trim())) throw new WalletTreasuryError("chain_refused", "That is not a transaction hash.");
  return value.trim().toLowerCase() as Hex;
}

/**
 * Records the owner's deployment once the chain shows it (W8): `pending` while it is not mined. A deployment verified
 * before the approval replaces an earlier one; an approved contract is never replaced. Its figures become the
 * workspace's agent spending limit, so the code's limit and the contract's agree.
 */
export async function recordDeployment(input: { orgId: string; actorId: string; txHash: string }, deps: WalletTreasuryDeps = {}): Promise<"pending" | "verified"> {
  const hash = txHash(input.txHash);
  return inScopeOf(input.orgId, input.actorId, async () => {
    const { wallet, row, network } = await setup({ agent: true });
    // The deployment already recorded, asked about again (a lost answer, a second tab, a reload): answered, not recorded twice.
    if (row?.address && row.deploy_tx_hash === hash) return "verified";
    if (!row || row.approve_tx_hash) throw new WalletTreasuryError("wrong_step", "The contract is approved already; it cannot be replaced.");
    const chain = deps.chain ?? treasuryChain(network);
    // Either version: one sent before version 2 was deployed here is still recorded, as what it is (spending limit v2 V8).
    const check = await readOrRefuse(() =>
      verifyDeployment(chain, { txHash: hash, usdc: network.tokens.USDC, treasury: wallet, agent: row.agent_address as string, terms: spendingLimitTerms(network) })
    );
    if (check.state === "pending") return "pending";
    if (check.state === "refused") throw new WalletTreasuryError("chain_refused", check.reason);

    const written = unwrap(
      await db()
        .from("spending_limit_contracts")
        .update({ address: check.contract, deploy_tx_hash: hash, ...versionField(row, check.version) })
        .eq("id", row.id)
        .is("approve_tx_hash", null)
        .select("id")
    ) as Array<{ id: string }>;
    if (written.length === 0) throw new WalletTreasuryError("wrong_step", "The contract is approved already; it cannot be replaced.");

    await recordDeployedContract({
      orgId: input.orgId,
      actorId: input.actorId,
      contract: check.contract,
      hash,
      dailyUnits: check.dailyUnits,
      weeklyUnits: check.weeklyUnits,
      version: check.version,
    });
    return "verified";
  });
}

/**
 * What a deployment of the workspace's contract records, on either route (W8, K7): its figures become the agent's
 * spending limit, so the code's limit and the contract's agree, and the ledger says so; then `spending_limit_deployed`.
 */
export async function recordDeployedContract(input: {
  orgId: string;
  actorId: string;
  contract: Hex;
  hash: Hex;
  dailyUnits: bigint;
  weeklyUnits: bigint;
  /** Which version it is (spending limit v2 V9), and for an upgrade the contract it is to replace. */
  version: SpendingLimitVersion;
  replaces?: Hex;
}): Promise<{ dailyUsdc: number | null; weeklyUsdc: number | null }> {
  const { contract, hash } = input;
  const to = { dailyUsdc: input.dailyUnits === 0n ? null : Number(input.dailyUnits) / 1_000_000, weeklyUsdc: input.weeklyUnits === 0n ? null : Number(input.weeklyUnits) / 1_000_000 };
  const from = await readOutflowBudget(db());
  if (from?.dailyUsdc !== to.dailyUsdc || from?.weeklyUsdc !== to.weeklyUsdc) {
    const budget = await db()
      .from("agent_budgets")
      .upsert({ daily_usdc: to.dailyUsdc, weekly_usdc: to.weeklyUsdc, updated_by: input.actorId, updated_at: new Date().toISOString() }, { onConflict: "org_id" });
    if (budget.error) throw new Error(budget.error.message);
    await record(input.orgId, input.actorId, {
      action: "agent_budget_changed",
      summary: "The agent's spending limit follows the contract the owner's wallet deployed",
      detail: { by: input.actorId, from, to, onChain: { contract, txHash: hash } },
    });
  }
  await record(input.orgId, input.actorId, {
    action: "spending_limit_deployed",
    summary: input.replaces
      ? `The owner's wallet deployed version ${input.version} of the workspace's spending limit contract, ${contract}, to replace ${input.replaces}`
      : `The owner's wallet deployed the workspace's spending limit contract ${contract}`,
    detail: {
      by: input.actorId,
      contract,
      txHash: hash,
      dailyUsdc: to.dailyUsdc,
      weeklyUsdc: to.weeklyUsdc,
      version: input.version,
      ...(input.replaces ? { replaces: input.replaces } : {}),
    },
  });
  return to;
}

/**
 * A passkey wallet's setup, recorded once the chain shows it (K7): the user operation's transaction succeeded, Vestiarion's
 * contract for this wallet and agent is at `contract`, and the wallet approved it, which only its passkey could do
 * (K3). Recorded as the wallet route records its deployment and approval; asked about again, it is answered, not
 * recorded twice (Review Focus 2). The agent's gas is the status's to say, as on the wallet route.
 */
export async function recordPasskeySetup(
  input: { orgId: string; actorId: string; txHash: string; contract: string },
  deps: WalletTreasuryDeps = {}
): Promise<"pending" | "verified"> {
  const hash = txHash(input.txHash);
  let contract: Hex;
  try {
    contract = asAddress(input.contract);
  } catch {
    throw new WalletTreasuryError("chain_refused", "That is not a contract address.");
  }
  return inScopeOf(input.orgId, input.actorId, async () => {
    const { wallet, row, network } = await setup({ agent: true });
    if (row?.treasury_signer !== "passkey") throw new WalletTreasuryError("wrong_step", "This workspace's wallet is not a passkey wallet.");
    if (row.approve_tx_hash === hash && row.enforced) return "verified";
    if (row.approve_tx_hash) throw new WalletTreasuryError("wrong_step", "The contract is approved already.");
    const chain = deps.chain ?? treasuryChain(network);
    const receipt = await readOrRefuse(() => chain.receipt(hash));
    if (!receipt) return "pending";
    if (receipt.status !== "success" || !userOperationSucceeded(receipt, wallet)) {
      throw new WalletTreasuryError("chain_refused", "The setup failed on chain; nothing was set up.");
    }
    const check = await readOrRefuse(() =>
      verifyDeployedAt(chain, { contract, usdc: network.tokens.USDC, treasury: wallet, agent: row.agent_address as string, terms: spendingLimitTerms(network) })
    );
    if (check.state === "pending") return "pending";
    if (check.state === "refused") throw new WalletTreasuryError("chain_refused", check.reason);
    const allowance = await readOrRefuse(() => chain.allowance(wallet, check.contract));
    if (allowance < 1n) throw new WalletTreasuryError("chain_refused", "The wallet has not approved its contract; nothing was recorded.");

    // Only while no approval is recorded: one recorded meanwhile, from another tab, wins.
    const written = unwrap(
      await db()
        .from("spending_limit_contracts")
        .update({ address: check.contract, deploy_tx_hash: hash, approve_tx_hash: hash, enforced: true, ...versionField(row, check.version) })
        .eq("id", row.id)
        .is("approve_tx_hash", null)
        .select("id")
    ) as Array<{ id: string }>;
    if (written.length === 0) throw new WalletTreasuryError("wrong_step", "The contract is approved already.");
    const figures = await recordDeployedContract({
      orgId: input.orgId,
      actorId: input.actorId,
      contract: check.contract,
      hash,
      dailyUnits: check.dailyUnits,
      weeklyUnits: check.weeklyUnits,
      version: check.version,
    });
    await record(input.orgId, input.actorId, {
      action: "spending_limit_enforced",
      summary: "The owner's passkey wallet approved its spending limit contract, which now carries every payment",
      // The shape every enforcement records: the treasury is the owner's wallet.
      detail: {
        by: input.actorId,
        contract: check.contract,
        agent: asAddress(row.agent_address as string),
        treasury: wallet,
        walletHost: "external",
        signer: "passkey",
        dailyUsdc: figures.dailyUsdc,
        weeklyUsdc: figures.weeklyUsdc,
        deployTxHash: hash,
        approveTxHash: hash,
        setLimitsTxHash: null,
        allowanceUsdc: allowance >= UNLIMITED ? null : Number(allowance) / 1_000_000,
      },
    });
    return "verified";
  });
}

/** A passkey treasury whose contract carries its payments: where its recovery is decided (K8). */
async function setUpPasskey(): Promise<ContractRow> {
  const { row } = await setup({ agent: true, contract: true });
  if (row?.treasury_signer !== "passkey") throw new WalletTreasuryError("wrong_step", "This workspace's wallet is not a passkey wallet.");
  if (!row.enforced) throw new WalletTreasuryError("wrong_step", "Set up the wallet first.");
  return row;
}

/**
 * A passkey wallet's recovery address, recorded once its registration is mined (K8): the address of the twelve words
 * the owner keeps, a recovery owner of their wallet. The words never leave their browser; recorded once.
 */
export async function recordRecovery(
  input: { orgId: string; actorId: string; recoveryAddress: string; txHash: string },
  deps: WalletTreasuryDeps = {}
): Promise<"pending" | "verified"> {
  const hash = txHash(input.txHash);
  let recoveryAddress: Hex;
  try {
    recoveryAddress = asAddress(input.recoveryAddress);
  } catch {
    throw new WalletTreasuryError("chain_refused", "That is not a recovery address.");
  }
  return inScopeOf(input.orgId, input.actorId, async () => {
    const row = await setUpPasskey();
    if (row.recovery_address) return "verified";
    const chain = deps.chain ?? treasuryChain(workspaceNetwork());
    const receipt = await readOrRefuse(() => chain.receipt(hash));
    if (!receipt) return "pending";
    const { wallet } = await setup({ agent: true, contract: true });
    if (receipt.status !== "success" || !userOperationSucceeded(receipt, wallet)) {
      throw new WalletTreasuryError("chain_refused", "The recovery's registration failed on chain; nothing was recorded.");
    }
    const written = unwrap(
      await db().from("spending_limit_contracts").update({ recovery_address: recoveryAddress }).eq("id", row.id).is("recovery_address", null).select("id")
    ) as Array<{ id: string }>;
    if (written.length === 0) return "verified";
    await record(input.orgId, input.actorId, {
      action: "treasury_recovery_registered",
      summary: `The owner registered ${recoveryAddress} as their passkey wallet's recovery`,
      detail: { by: input.actorId, recoveryAddress, txHash: hash },
    });
    return "verified";
  });
}

/** The owner goes without a recovery phrase, knowing a lost passkey loses the wallet (K8): recorded once. */
export async function skipRecovery(input: { orgId: string; actorId: string }): Promise<void> {
  return inScopeOf(input.orgId, input.actorId, async () => {
    const row = await setUpPasskey();
    if (row.recovery_address) throw new WalletTreasuryError("wrong_step", "The recovery is registered already.");
    if (row.recovery_skipped_at) return;
    const written = unwrap(
      await db()
        .from("spending_limit_contracts")
        .update({ recovery_skipped_at: new Date().toISOString() })
        .eq("id", row.id)
        .is("recovery_skipped_at", null)
        .is("recovery_address", null)
        .select("id")
    ) as Array<{ id: string }>;
    if (written.length === 0) return;
    await record(input.orgId, input.actorId, {
      action: "treasury_recovery_skipped",
      summary: "The owner chose to go without a recovery phrase for their passkey wallet",
      detail: { by: input.actorId },
    });
  });
}

/** The approval the owner's wallet sends on USDC (W9): unlimited unless capped, since the contract bounds each day and week. */
export async function prepareApproval(input: { orgId: string; capUsdc: number | null }): Promise<PreparedTransaction> {
  return inScopeOf(input.orgId, undefined, async () => {
    const { row, network } = await setup({ agent: true, contract: true });
    if (input.capUsdc !== null && !(Number.isFinite(input.capUsdc) && input.capUsdc > 0)) throw new WalletTreasuryError("invalid_figures", "Set a cap above 0 USDC, or none.");
    const amount = input.capUsdc === null ? BigInt(MAX_ALLOWANCE) : usdcUnits(input.capUsdc);
    return {
      to: asAddress(network.tokens.USDC),
      data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [asAddress(row?.address as string), amount] }),
      value: "0",
      chainId: network.chainId,
    };
  });
}

/** Records the owner's approval once the chain shows it, and the contract then carries every payment (W9, W11). */
export async function recordApproval(input: { orgId: string; actorId: string; txHash: string }, deps: WalletTreasuryDeps = {}): Promise<"pending" | "verified"> {
  const hash = txHash(input.txHash);
  return inScopeOf(input.orgId, input.actorId, async () => {
    const { wallet, row, network } = await setup({ agent: true, contract: true });
    // The approval already recorded is answered again, never recorded twice; another one is refused (Review Focus 1).
    if (row?.approve_tx_hash === hash && row.enforced) return "verified";
    if (row?.approve_tx_hash) throw new WalletTreasuryError("wrong_step", "The contract is approved already.");
    const contract = row?.address as string;
    const chain = deps.chain ?? treasuryChain(network);
    const check = await readOrRefuse(() => verifyApproval(chain, { txHash: hash, usdc: network.tokens.USDC, treasury: wallet, contract, minimumUnits: 1n }));
    if (check.state === "pending") return "pending";
    if (check.state === "refused") throw new WalletTreasuryError("chain_refused", check.reason);
    // Only while no approval is recorded: one recorded meanwhile, from another tab, wins, and nothing is appended here.
    const written = unwrap(
      await db()
        .from("spending_limit_contracts")
        .update({ approve_tx_hash: hash, enforced: true })
        .eq("id", (row as ContractRow).id)
        .eq("address", contract)
        .is("approve_tx_hash", null)
        .select("id")
    ) as Array<{ id: string }>;
    if (written.length === 0) throw new WalletTreasuryError("wrong_step", "The contract is approved already.");
    // The contract's figures, which its deployment made the workspace's spending limit.
    const figures = await readOutflowBudget(db());
    await record(input.orgId, input.actorId, {
      action: "spending_limit_enforced",
      summary: "The owner's wallet approved its spending limit contract, which now carries every payment",
      // The shape a Circle wallet's enforcement records, so one reader reads both: the treasury is the owner's wallet.
      detail: {
        by: input.actorId,
        contract: asAddress(contract),
        agent: asAddress(row?.agent_address as string),
        treasury: wallet,
        walletHost: "external",
        dailyUsdc: figures?.dailyUsdc ?? null,
        weeklyUsdc: figures?.weeklyUsdc ?? null,
        deployTxHash: row?.deploy_tx_hash ?? null,
        approveTxHash: hash,
        setLimitsTxHash: null,
        allowanceUsdc: check.allowanceUnits >= UNLIMITED ? null : Number(check.allowanceUnits) / 1_000_000,
      },
    });
    return "verified";
  });
}

/** A passkey wallet's setup as the server built it (K6), with what the browser needs to build it again itself. */
export interface PreparedPasskeySetup {
  contract: Hex;
  salt: Hex;
  /** The version it deploys (spending limit v2 V8): 2 on a network with CCTP once migration 0132 has run. */
  version: SpendingLimitVersion;
  /** The contract is at its address already, from a setup whose recording was lost: the deploy call is left out. */
  deployed: boolean;
  /** The agent holds its gas minimum already: the gas call is left out, so a second setup never pays it twice. */
  agentFunded: boolean;
  /** The figures it deploys with, in units: the owner's, or the workspace's spending limit's where left empty. */
  dailyUnits: string;
  weeklyUnits: string;
  /** The approval's cap in units; null approves without one. */
  capUnits: string | null;
  calls: Array<{ to: Hex; data: Hex; value: string }>;
  chainId: number;
}

/**
 * The calls a passkey wallet's one confirmation makes (K6): its contract deployed through the deterministic deployment
 * proxy, approved on USDC, and the agent's gas. Only for a passkey treasury whose agent exists and whose contract is not
 * approved yet. A contract already at its address (a setup sent before, whose recording was lost) is not deployed again.
 */
export async function preparePasskeySetup(
  input: { orgId: string; dailyUsdc: number | null; weeklyUsdc: number | null; capUsdc: number | null },
  deps: WalletTreasuryDeps = {}
): Promise<PreparedPasskeySetup> {
  return inScopeOf(input.orgId, undefined, async () => {
    const { wallet, row, network } = await setup({ agent: true });
    if (row?.treasury_signer !== "passkey") throw new WalletTreasuryError("wrong_step", "This workspace's wallet is not a passkey wallet.");
    if (row.approve_tx_hash) throw new WalletTreasuryError("wrong_step", "The contract is approved already.");
    if (input.capUsdc !== null && !(Number.isFinite(input.capUsdc) && input.capUsdc > 0 && usdcUnits(input.capUsdc) > 0n)) {
      throw new WalletTreasuryError("invalid_figures", "Set a cap above 0 USDC, or none.");
    }
    const figures = await deploymentFigures(input.dailyUsdc, input.weeklyUsdc);
    const capUnits = input.capUsdc === null ? null : usdcUnits(input.capUsdc);
    const salt = spendingLimitSalt(input.orgId);
    const base = {
      usdc: network.tokens.USDC,
      treasury: wallet,
      agent: row.agent_address as string,
      dailyUnits: figures.daily,
      weeklyUnits: figures.weekly,
      capUnits,
      salt,
      gasWei: parseEther(AGENT_GAS_USDC),
      // Version 2 wherever the network has CCTP, once the row can record it (spending limit v2 V8, V9); the server
      // returns which, and the browser builds the same.
      terms: setupTerms(row, network),
    };
    const chain = deps.chain ?? treasuryChain(network);
    const planned = passkeySetupCalls({ ...base, deployed: false, agentFunded: false });
    // CREATE2 ties the address to this code: whatever is there is this contract, and is not deployed twice (Review Focus 2).
    const deployed = (await readOrRefuse(() => chain.code(planned.contract))) !== "0x";
    const agentGas = nativeUsdcOf(await readOrRefuse(() => chain.nativeBalance(asAddress(row.agent_address as string))));
    const agentFunded = network.gasReserveUsdc <= 0 || (agentGas !== null && agentGas >= network.gasReserveUsdc);
    const { contract, calls } = passkeySetupCalls({ ...base, deployed, agentFunded });
    return {
      contract,
      salt,
      version: base.terms ? 2 : 1,
      deployed,
      agentFunded,
      dailyUnits: figures.daily.toString(),
      weeklyUnits: figures.weekly.toString(),
      capUnits: capUnits === null ? null : capUnits.toString(),
      calls: calls.map((call) => ({ to: call.to, data: call.data, value: call.value.toString() })),
      chainId: network.chainId,
    };
  });
}

/** The gas the owner's wallet sends the agent, where it pays its own (W10): 0.50 USDC, Arc's native currency. */
export async function prepareAgentGas(input: { orgId: string }): Promise<PreparedTransaction> {
  return inScopeOf(input.orgId, undefined, async () => {
    const { row, network } = await setup({ agent: true });
    if (network.gasReserveUsdc <= 0) throw new WalletTreasuryError("wrong_step", "The agent's gas is paid for it on this network.");
    return { to: asAddress(row?.agent_address as string), data: "0x", value: parseEther(AGENT_GAS_USDC).toString(), chainId: network.chainId };
  });
}

/** What a treasury's own wallet controls once its contract carries its payments (treasury wallet controls C2). */
export type WalletControlKind = "figures" | "stop" | "resume";

/** The pause a stop sets, and the only one a resume lifts (treasury wallet controls C4). */
export const OWNER_STOPPED = "The owner stopped the agent's payments on Arc";

const CONTROL_ACTIONS: Record<WalletControlKind, string> = {
  figures: "agent_budget_changed",
  stop: "spending_limit_stopped",
  resume: "spending_limit_resumed",
};

const NOT_THIS_CHANGE = "That transaction is not this change on the contract; nothing was recorded.";
const RECORDED_AS_ANOTHER = "That transaction is recorded already as another change; nothing was recorded.";

/** The action this transaction is recorded under already, whatever it was recorded as; null when it is not. */
async function recordedAs(hash: Hex): Promise<string | null> {
  const found = unwrap(await db().from("ledger_entries").select("action").eq("detail->>txHash", hash).limit(1)) as Array<{ action: string }>;
  return found[0]?.action ?? null;
}

const figuresInUsdc = (daily: bigint, weekly: bigint): OutflowBudget => ({
  dailyUsdc: daily === 0n ? null : Number(daily) / 1_000_000,
  weeklyUsdc: weekly === 0n ? null : Number(weekly) / 1_000_000,
});

/** Pauses or resumes the agent where another hand did the same a moment before: that is this one done, not a failure. */
async function settled(change: () => Promise<void>, done: PauseErrorCode): Promise<void> {
  try {
    await change();
  } catch (error) {
    if (!(error instanceof PauseError && error.code === done)) throw error;
  }
}

/**
 * Records a control a live treasury's own wallet sent (docs/superpowers/specs/2026-10-07-treasury-wallet-controls-design.md
 * C4), from the chain only and once per transaction, whatever it is asked as (review I3): its receipt succeeded, came from
 * this wallet (for a passkey, its user operation), and its own logs show this change: the contract's `LimitsSet`, or
 * USDC's `Approval` of the contract, of nothing to stop and of something to resume. What it acts on is read at a block at
 * or after the change's, so a node behind it answers later rather than with the old state: the contract's figures become
 * the agent's spending limit; a stop the approval still shows pauses the agent, and a resume it still shows lifts only the
 * pause a stop set. The pause or resume comes before the entry, so a failed one is tried again (review I2). `loosened`
 * and `resumed` say a cycle should decide again what the old state held.
 */
export async function recordWalletControl(
  input: { orgId: string; actorId: string; txHash: string; kind: WalletControlKind },
  deps: WalletTreasuryDeps = {}
): Promise<{ state: "pending" | "verified"; loosened?: boolean; resumed?: boolean }> {
  const hash = txHash(input.txHash);
  const agentPause = deps.agentPause ?? PLATFORM_PAUSE;
  return inScopeOf(input.orgId, input.actorId, async () => {
    const { wallet, row, network } = await setup({ agent: true, contract: true });
    if (!row?.enforced || !row.address) throw new WalletTreasuryError("wrong_step", "Set up the wallet first.");
    const contract = asAddress(row.address);
    const signer: TreasurySigner = row.treasury_signer === "passkey" ? "passkey" : "wallet";
    const setupHashes = [row.deploy_tx_hash, row.approve_tx_hash].filter((value): value is string => typeof value === "string").map((value) => value.toLowerCase());
    if (setupHashes.includes(hash.toLowerCase())) throw new WalletTreasuryError("chain_refused", RECORDED_AS_ANOTHER);
    const recorded = await recordedAs(hash);
    if (recorded === CONTROL_ACTIONS[input.kind]) return { state: "verified" };
    if (recorded !== null) throw new WalletTreasuryError("chain_refused", RECORDED_AS_ANOTHER);

    const chain = deps.chain ?? treasuryChain(network);
    const receipt = await readOrRefuse(() => chain.receipt(hash));
    if (!receipt) return { state: "pending" };
    const fromWallet = signer === "passkey" ? userOperationSucceeded(receipt, wallet) : receipt.from.toLowerCase() === wallet.toLowerCase();
    if (receipt.status !== "success" || !fromWallet) {
      throw new WalletTreasuryError("chain_refused", "That transaction failed, or this workspace's wallet did not send it; nothing was recorded.");
    }
    const usdc = asAddress(network.tokens.USDC);
    const set = input.kind === "figures" ? limitsSetIn(receipt, contract) : null;
    const approved = input.kind === "figures" ? null : approvalIn(receipt, { token: usdc, owner: wallet, spender: contract });
    const isThisChange = input.kind === "figures" ? set !== null : input.kind === "stop" ? approved === 0n : approved !== null && approved > 0n;
    if (!isThisChange) throw new WalletTreasuryError("chain_refused", NOT_THIS_CHANGE);

    const head = await readOrRefuse(() => chain.blockNumber());
    if (receipt.blockNumber !== undefined && head < receipt.blockNumber) return { state: "pending" };

    if (set) {
      const figure = async (functionName: "dailyLimit" | "weeklyLimit") =>
        (await readOrRefuse(async () =>
          decodeFunctionResult({ abi: SPENDING_LIMIT_ABI, functionName, data: await chain.read(contract, encodeFunctionData({ abi: SPENDING_LIMIT_ABI, functionName }), head) })
        )) as bigint;
      const held = figuresInUsdc(await figure("dailyLimit"), await figure("weeklyLimit"));
      const from: OutflowBudget = (await readOutflowBudget(db())) ?? { dailyUsdc: null, weeklyUsdc: null };
      const budget = await db()
        .from("agent_budgets")
        .upsert({ daily_usdc: held.dailyUsdc, weekly_usdc: held.weeklyUsdc, updated_by: input.actorId, updated_at: new Date().toISOString() }, { onConflict: "org_id" });
      if (budget.error) throw new Error(budget.error.message);
      await record(input.orgId, input.actorId, {
        action: "agent_budget_changed",
        summary: "The owner's wallet changed the figures on its spending limit contract, and the agent's spending limit follows them",
        detail: { by: input.actorId, from, to: figuresInUsdc(set.daily, set.weekly), txHash: hash, onChain: { contract, txHash: hash, signer } },
      });
      return { state: "verified", loosened: budgetLoosened(from, held) };
    }

    const allowance = await readOrRefuse(() => chain.allowance(wallet, contract, head));
    if (input.kind === "stop") {
      // So the agent tries nothing the contract would refuse, unless a later approval undid the stop; an agent paused
      // already keeps its own reason.
      if (allowance === 0n && !(await agentPause.state(input.orgId))) {
        await settled(() => agentPause.pause({ orgId: input.orgId, actorId: input.actorId, reason: OWNER_STOPPED }), "already_paused");
      }
      await record(input.orgId, input.actorId, {
        action: "spending_limit_stopped",
        summary: "The owner's wallet stopped the agent's payments: its spending limit contract may move none of its USDC",
        detail: { by: input.actorId, contract, txHash: hash, signer },
      });
      return { state: "verified" };
    }

    if (allowance > 0n && (await agentPause.state(input.orgId))?.reason === OWNER_STOPPED) {
      await settled(() => agentPause.resume({ orgId: input.orgId, actorId: input.actorId }), "not_paused");
    }
    await record(input.orgId, input.actorId, {
      action: "spending_limit_resumed",
      summary: "The owner's wallet resumed the agent's payments through its spending limit contract",
      detail: { by: input.actorId, contract, txHash: hash, signer, allowanceUsdc: (approved as bigint) >= UNLIMITED ? null : Number(approved) / 1_000_000 },
    });
    return allowance > 0n ? { state: "verified", resumed: true } : { state: "verified" };
  });
}
