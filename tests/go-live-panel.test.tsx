import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, expectTypeOf, it, vi } from "vitest";
import GoLivePanel, { GO_LIVE_CONSEQUENCES, goLiveConsequences, type GoLivePanelProps } from "@/components/GoLivePanel";
import { TooltipProvider } from "@/components/ui/Tooltip";
import type { GoLiveStatus } from "@/lib/platform/go-live";
import type { Capability } from "@/lib/capability";

/**
 * The Go live section of Settings, as the markup it renders on the server
 * (the `tests/control-ui.test.tsx` shape: vitest's `node` environment, no
 * DOM). The server actions are stand-ins: the panel only hands them to its
 * forms.
 */

vi.mock("@/app/actions/wallet-treasury", () => ({
  proofMessageAction: vi.fn(),
  chooseWalletTreasuryAction: vi.fn(),
  createAgentWalletAction: vi.fn(),
  prepareDeploymentAction: vi.fn(),
  recordDeploymentAction: vi.fn(),
  prepareApprovalAction: vi.fn(),
  recordApprovalAction: vi.fn(),
  prepareAgentGasAction: vi.fn(),
  choosePasskeyTreasuryAction: vi.fn(),
  preparePasskeySetupAction: vi.fn(),
  recordPasskeySetupAction: vi.fn(),
  recordRecoveryAction: vi.fn(),
  skipRecoveryAction: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
// The handoff reads the device in the browser only; here it marks where the panel places it.
vi.mock("@/components/treasury/PhoneHandoff", async () => {
  const { createElement } = await import("react");
  return { PhoneHandoff: ({ kind }: { kind: string }) => createElement("i", { "data-phone-handoff": kind }) };
});

// Adding USDC from another chain runs in the browser; here it marks where the panel places it, for which wallet (add USDC B6).
vi.mock("@/components/treasury/AddUsdcFromChain", async () => {
  const { createElement } = await import("react");
  return {
    default: ({ network, recipient, recipientLabel }: { network: string; recipient: string; recipientLabel: string }) =>
      createElement("i", { "data-add-usdc": recipient, "data-add-usdc-network": network, "data-add-usdc-label": recipientLabel }),
  };
});

vi.mock("@/app/actions/go-live", () => ({
  chooseHostedWalletAction: vi.fn(),
  connectCircleAction: vi.fn(),
  createWalletsAction: vi.fn(),
  goLiveAction: vi.fn(),
  refreshBalanceAction: vi.fn(),
}));

const html = (node: ReactElement) => renderToStaticMarkup(<TooltipProvider>{node}</TooltipProvider>);
/** The text a reader sees, tags dropped. */
const text = (markup: string) => markup.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/&#x27;/g, "'");

const OPERATING = "0x" + "ab".repeat(20);
const RESERVE = "0x" + "cd".repeat(20);
const WALLETS: GoLiveStatus["wallets"] = [
  { accountName: "Operating", kind: "operating", address: OPERATING },
  { accountName: "Reserve", kind: "reserve", address: RESERVE },
];

function status(overrides: Partial<GoLiveStatus> = {}): GoLiveStatus {
  return {
    step: "connect", connected: false, host: null, hostedAvailable: false, wallets: [], liveSince: null, credentialsUnreadable: false,
    ...overrides,
  };
}

const STEPS: Record<GoLiveStatus["step"], GoLiveStatus> = {
  connect: status(),
  wallets: status({ step: "wallets", connected: true, wallets: [WALLETS[0]] }),
  go_live: status({ step: "go_live", connected: true, wallets: WALLETS }),
  live: status({ step: "live", connected: true, wallets: WALLETS, liveSince: "2026-09-30T09:00:00Z" }),
};

function panel(step: GoLiveStatus | GoLiveStatus["step"], canAdminister = true) {
  return html(<GoLivePanel orgSlug="acme" status={typeof step === "string" ? STEPS[step] : step} canAdminister={canAdminister} />);
}

/** Every `<input>` whose name is one of the two Circle credentials. */
const secretInputs = (markup: string) => [...markup.matchAll(/<input[^>]*name="(?:apiKey|entitySecret)"[^>]*>/g)].map((match) => match[0]);

function expectIgnoredByPasswordManagers(markup: string) {
  const inputs = secretInputs(markup);
  expect(inputs).toHaveLength(2);
  for (const input of inputs) {
    expect(input).toContain('type="password"');
    // Browsers ignore autocomplete="off" on a password field; a one-time code is neither saved nor filled (as in TryIt).
    expect(input).toContain('autoComplete="one-time-code"');
    expect(input).not.toContain('autoComplete="off"');
    expect(input).toContain('data-1p-ignore="true"');
    expect(input).toContain('data-lpignore="true"');
    expect(input).toContain('data-bwignore="true"');
    expect(input).toContain('spellCheck="false"');
    // Nothing is ever filled back in: a stored credential never reaches the page.
    expect(input).not.toMatch(/\svalue=/);
  }
}

describe("GoLivePanel, for every viewer", () => {
  it("is a section titled Go live", () => {
    const markup = panel("connect", false);
    expect(markup).toMatch(/<section[^>]*aria-labelledby="go-live-title"/);
    expect(markup).toMatch(/<h2 id="go-live-title"[^>]*>Go live<\/h2>/);
  });

  it("says a workspace that has not connected Circle is a sandbox with simulated payments", () => {
    expect(text(panel("connect"))).toContain("Sandbox · simulated payments");
    expect(text(panel("connect", false))).toContain("Sandbox · simulated payments");
  });

  it.each(["wallets", "go_live"] as const)("says a connected %s sandbox pays for real when a cycle is run by hand", (step) => {
    for (const canAdminister of [true, false]) {
      const words = text(panel(step, canAdminister));
      expect(words).toContain("Sandbox · connected to Circle — cycles you run by hand pay for real");
      expect(words).not.toContain("simulated payments");
    }
  });

  it("says a live workspace is live", () => {
    expect(text(panel("live"))).toContain("Live · paying on Arc testnet");
    expect(text(panel("live", false))).toContain("Live · paying on Arc testnet");
  });
});

describe("GoLivePanel, for an owner", () => {
  it("connect: two masked inputs and a Connect button, saying where the values come from and that they are never shown again", () => {
    const markup = panel("connect");
    expectIgnoredByPasswordManagers(markup);
    expect(markup).toContain('<input type="hidden" name="orgSlug" value="acme"/>');
    expect(markup).toMatch(/<button[^>]*type="submit"[^>]*>(?:(?!<\/button>).)*Connect Circle<\/button>/);
    const words = text(markup);
    expect(words).toContain("Circle developer console");
    expect(words).toContain("encrypted");
    expect(words).toContain("never shown again");
    expect(words).not.toContain("Replace Circle credentials");
    // Step 2 is named ahead, but its button is not there yet.
    expect(markup).not.toMatch(/<button[^>]*>(?:(?!<\/button>).)*Create treasury wallets<\/button>/);
  });

  it("connect: names the two steps after it, from the network's profile", () => {
    const words = text(panel("connect"));
    expect(words).toContain("Step 2, Create treasury wallets: one wallet on Arc testnet for each of this workspace's accounts.");
    expect(words).toContain("Step 3, Fund and go live: add USDC from the faucet to the operating wallet, then go live.");
  });

  it("wallets: a Create treasury wallets button, and the counterparty address note linked to Counterparties", () => {
    const markup = panel("wallets");
    expect(markup).toMatch(/<button[^>]*type="submit"[^>]*>(?:(?!<\/button>).)*Create treasury wallets<\/button>/);
    expect(markup).toContain('href="/o/acme/counterparties"');
    const words = text(markup);
    expect(words).toContain("paid only at a real address");
    // The wallets created so far stay visible while the rest are made.
    expect(words).toContain(OPERATING);
  });

  it("go_live: the operating address with a copy button, the faucet, the balance line and a Go live button", () => {
    const markup = panel("go_live");
    const words = text(markup);
    expect(words).toContain(OPERATING);
    expect(markup).toContain('aria-label="Copy the operating wallet address"');
    expect(markup).toContain('href="https://faucet.circle.com"');
    expect(words).toContain("select Arc Testnet");
    expect(words).toContain("USDC on chain");
    expect(markup).toMatch(/<button[^>]*>(?:(?!<\/button>).)*Refresh<\/button>/);
    // The trigger that opens the confirmation; the dialog itself is portalled, so it renders only when open.
    expect(markup).toMatch(/<button[^>]*aria-haspopup="dialog"[^>]*>(?:(?!<\/button>).)*Go live<\/button>/);
    expect(markup).toMatch(/<form[^>]*id="go-live-form"/);
    expect(words).not.toContain("Create treasury wallets");
  });

  it("go_live: the balance is read from the chain unless a sample is given, which only the docs screenshots do", () => {
    expect(text(panel("go_live"))).toContain("USDC on chain: not read yet");
    const sample = html(<GoLivePanel orgSlug="acme" status={STEPS.go_live} canAdminister sampleBalance={20} />);
    expect(text(sample)).toContain("USDC on chain: 20.00 USDC");
  });

  it("go_live and live: offer to add USDC from another chain to the operating wallet (add USDC B6)", () => {
    for (const step of ["go_live", "live"] as const) {
      const markup = panel(step);
      expect(markup, step).toContain(`data-add-usdc="${OPERATING}" data-add-usdc-network="arc-testnet" data-add-usdc-label="the operating wallet"`);
    }
    expect(panel("wallets")).not.toContain("data-add-usdc");
  });

  it("go_live: the confirmation states the three consequences of spec §2", () => {
    const words = text(html(<>{GO_LIVE_CONSEQUENCES}</>));
    expect(words).toContain("Real testnet USDC moves when the agent pays");
    expect(words).toContain("runs every 6 hours");
    expect(words).toContain("no longer deleted when inactive");
  });

  it("live: the addresses, live since, and the cadence, with no step left to take", () => {
    const markup = panel("live");
    const words = text(markup);
    expect(words).toContain(OPERATING);
    expect(words).toContain(RESERVE);
    expect(words).toContain("Live since Sep 30, 2026, 09:00 UTC");
    expect(words).toContain("Runs every 6 hours; pause the agent from the console to stop it.");
    expect(markup).toContain('href="/o/acme/console"');
    expect(words).not.toContain("Create treasury wallets");
    expect(markup).not.toContain('id="go-live-form"');
    expect(markup).not.toContain('href="https://faucet.circle.com"');
  });

  it("live, for the founding workspace: no live-since when the ledger has none", () => {
    const words = text(panel(status({ step: "live", connected: true, wallets: WALLETS, liveSince: null })));
    expect(words).not.toContain("Live since");
    expect(words).toContain("Runs every 6 hours");
  });

  it.each(["wallets", "go_live", "live"] as const)("%s: a Replace Circle credentials disclosure holding the same form", (step) => {
    const markup = panel(step);
    expect(markup).toMatch(/<details[^>]*>\s*<summary[^>]*>(?:(?!<\/summary>).)*Replace Circle credentials/);
    expectIgnoredByPasswordManagers(markup);
  });

  it("live: the replace form warns that the credentials must open the same Circle account", () => {
    expect(text(panel("live"))).toContain("same Circle account");
  });

  it.each(["wallets", "go_live", "live"] as const)("%s: once the operating wallet exists, the replace form says another account is refused (R4)", (step) => {
    expect(text(panel(step))).toContain("Credentials for another account are refused.");
  });

  it.each(["wallets", "go_live", "live"] as const)("%s: the replace form says the entity secret cannot be confirmed once wallets exist (R5)", (step) => {
    expect(text(panel(step))).toContain(
      "Vestiarion can confirm the API key and the wallets, but not the entity secret once wallets exist; if payments start failing with the entity secret rejected, pause the agent and reconnect with the right one."
    );
  });
});

describe("GoLivePanel, for anyone who is not an owner", () => {
  it.each(["connect", "wallets", "go_live", "live"] as const)("%s: never a form, an input or a step control", (step) => {
    const markup = panel(step, false);
    expect(markup).not.toContain("<form");
    expect(markup).not.toContain("<input");
    expect(markup).not.toContain("Replace Circle credentials");
    expect(markup).not.toContain("Create treasury wallets");
    expect(markup).not.toContain('href="https://faucet.circle.com"');
    expect(markup).not.toMatch(/<button[^>]*>(?:(?!<\/button>).)*Go live<\/button>/);
  });

  it.each(["connect", "wallets", "go_live"] as const)("%s: only the status, and who can take the workspace live", (step) => {
    const words = text(panel(step, false));
    expect(words).toContain("An owner can connect Circle");
    expect(words).not.toContain(OPERATING);
  });

  it("live: the status and the wallet addresses", () => {
    const words = text(panel("live", false));
    expect(words).toContain(OPERATING);
    expect(words).toContain(RESERVE);
    expect(words).toContain("Live since Sep 30, 2026, 09:00 UTC");
  });
});

describe("GoLivePanel, with credentials this deployment cannot read", () => {
  it("warns a non-owner, and shows no step or form", () => {
    const markup = panel(status({ step: "live", connected: true, wallets: WALLETS, credentialsUnreadable: true }), false);
    const words = text(markup);
    expect(words).toContain("Circle credentials cannot be read");
    expect(markup).not.toContain("<form");
    expect(markup).not.toContain("<input");
    expect(words).not.toContain("Replace Circle credentials");
    expect(words).not.toContain(OPERATING);
  });

  it("warns an owner, and offers the reconnect form the message asks for", () => {
    const markup = panel(status({ step: "live", connected: true, wallets: WALLETS, credentialsUnreadable: true }), true);
    const words = text(markup);
    expect(words).toContain("Circle credentials cannot be read");
    expect(words).toContain("Replace Circle credentials");
    expect(words).not.toContain(OPERATING);
  });
});

const HOSTED_LABEL = "Hosted by Vestiarion · Arc testnet";

const HOSTED: Record<Exclude<GoLiveStatus["step"], "connect">, GoLiveStatus> = {
  wallets: status({ step: "wallets", host: "hosted", hostedAvailable: true }),
  go_live: status({ step: "go_live", host: "hosted", hostedAvailable: true, wallets: WALLETS }),
  live: status({ step: "live", host: "hosted", hostedAvailable: true, wallets: WALLETS, liveSince: "2026-09-30T09:00:00Z" }),
};

describe("GoLivePanel, where the deployment offers hosted testnet wallets", () => {
  const offered = status({ hostedAvailable: true });

  it("connect: the hosted wallet first, recommended and labelled, as one button, then the own-account form", () => {
    const markup = panel(offered);
    const words = text(markup);
    expect(words).toContain(HOSTED_LABEL);
    expect(words).toContain("Recommended");
    const hosted = markup.search(/<button[^>]*type="submit"[^>]*>(?:(?!<\/button>).)*Use a Vestiarion testnet wallet<\/button>/);
    const own = markup.search(/<summary[^>]*>(?:(?!<\/summary>).)*Connect your own Circle account/);
    expect(hosted).toBeGreaterThan(-1);
    expect(own).toBeGreaterThan(hosted);
    // The hosted choice is its own form: the org, and nothing else.
    const hostedForm = markup.slice(markup.lastIndexOf("<form", hosted), hosted);
    expect(hostedForm).toContain('<input type="hidden" name="orgSlug" value="acme"/>');
    expect(hostedForm).not.toContain('name="apiKey"');
    // The own-account form is still there, unchanged.
    expectIgnoredByPasswordManagers(markup);
    expect(markup).toMatch(/<button[^>]*type="submit"[^>]*>(?:(?!<\/button>).)*Connect Circle<\/button>/);
    expect(words).toContain("never shown again");
  });

  it("connect, without the platform pair: no hosted choice, only the existing form", () => {
    const words = text(panel("connect"));
    expect(words).not.toContain("Vestiarion testnet wallet");
    expect(words).not.toContain(HOSTED_LABEL);
    expect(words).not.toContain("Recommended");
    expect(words).not.toContain("Connect your own Circle account");
    expect(words).toContain("Connect your Circle account");
    expectIgnoredByPasswordManagers(panel("connect"));
  });

  it("connect, for a non-owner: no choice and no form", () => {
    const markup = panel(offered, false);
    expect(markup).not.toContain("<form");
    expect(text(markup)).not.toContain("Use a Vestiarion testnet wallet");
  });

  it.each(["wallets", "go_live"] as const)("%s, hosted: the status says Sandbox · hosted testnet wallet", (step) => {
    for (const canAdminister of [true, false]) {
      const words = text(panel(HOSTED[step], canAdminister));
      expect(words).toContain("Sandbox · hosted testnet wallet");
      expect(words).not.toContain("connected to Circle");
    }
  });

  it.each([
    ["wallets", status({ step: "wallets", host: "hosted", hostedAvailable: true, wallets: [WALLETS[0]] })],
    ["go_live", HOSTED.go_live],
  ] as const)("%s, hosted, once wallets exist: the status says cycles run by hand pay testnet USDC, and wraps", (_step, state) => {
    for (const canAdminister of [true, false]) {
      const markup = panel(state, canAdminister);
      expect(text(markup)).toContain("Sandbox · hosted testnet wallet — cycles you run by hand pay testnet USDC");
      // The long line wraps inside the badge at 360 px, like the connected one.
      expect(markup).toMatch(/<span class="[^"]*whitespace-normal[^"]*"[^>]*>(?:(?!<\/span>).)*<\/span>Sandbox · hosted testnet wallet — /);
    }
  });

  it("wallets, hosted, before any wallet exists: the status does not say cycles pay", () => {
    const words = text(panel(HOSTED.wallets));
    expect(words).toContain("Sandbox · hosted testnet wallet");
    expect(words).not.toContain("cycles you run by hand");
  });

  it("live, hosted: the status says Live · hosted testnet wallet on Arc", () => {
    const words = text(panel(HOSTED.live));
    expect(words).toContain("Live · hosted testnet wallet on Arc");
    expect(words).not.toContain("Live · paying on Arc testnet");
  });

  it("wallets, hosted: the wallets are created in Vestiarion's testnet account", () => {
    const words = text(panel(HOSTED.wallets));
    expect(words).toContain("in Vestiarion's testnet account");
    expect(words).not.toContain("in a wallet set in your own Circle account");
    expect(words).not.toContain("proves the entity secret");
  });

  it.each(["go_live", "live"] as const)("%s, hosted: no Replace Circle credentials, one line saying to start a new workspace", (step) => {
    const markup = panel(HOSTED[step]);
    const words = text(markup);
    expect(words).not.toContain("Replace Circle credentials");
    expect(secretInputs(markup)).toHaveLength(0);
    expect(words).toContain("To use your own Circle account, start a new workspace.");
  });

  it("wallets, hosted, before any wallet exists: the owner may still switch to their own account (H4)", () => {
    const markup = panel(HOSTED.wallets);
    const words = text(markup);
    expect(words).not.toContain("Replace Circle credentials");
    expect(words).not.toContain("start a new workspace");
    expect(markup).toMatch(/<summary[^>]*>(?:(?!<\/summary>).)*Connect your own Circle account instead/);
    expectIgnoredByPasswordManagers(markup);
  });

  it("wallets, hosted, once a wallet exists: the choice is fixed", () => {
    const markup = panel(status({ step: "wallets", host: "hosted", hostedAvailable: true, wallets: [WALLETS[0]] }));
    expect(text(markup)).toContain("To use your own Circle account, start a new workspace.");
    expect(secretInputs(markup)).toHaveLength(0);
  });

  it("hosted, for a non-owner: neither the line nor a form", () => {
    const markup = panel(HOSTED.go_live, false);
    expect(markup).not.toContain("<form");
    expect(text(markup)).not.toContain("start a new workspace");
  });
});

describe("GoLivePanel, hosted on a deployment without the platform pair", () => {
  const unreadable = (step: "wallets" | "live") =>
    status({ step, host: "hosted", hostedAvailable: false, wallets: step === "live" ? WALLETS : [], credentialsUnreadable: true });

  it.each([true, false])("warns that the hosted testnet wallet is unavailable, without asking for a reconnect (owner: %s)", (canAdminister) => {
    const markup = panel(unreadable("live"), canAdminister);
    const words = text(markup);
    expect(words).toContain("Hosted testnet wallet unavailable");
    expect(words).toContain("unavailable on this deployment");
    expect(words).not.toContain("reconnect");
    expect(words).not.toContain("Circle credentials cannot be read");
    expect(words).not.toContain("Replace Circle credentials");
    expect(words).not.toContain(OPERATING);
    expect(markup).not.toContain('id="go-live-form"');
    expect(secretInputs(markup)).toHaveLength(0);
  });

  it("shows no step while the pair is missing", () => {
    const words = text(panel(unreadable("wallets")));
    expect(words).toContain("Hosted testnet wallet unavailable");
    expect(words).not.toContain("Create treasury wallets");
  });
});

/** Every property name reachable from `T`, however deeply nested. */
type DeepKeys<T> = T extends readonly (infer Item)[]
  ? DeepKeys<Item>
  : T extends object
    ? { [K in keyof T & string]: K | DeepKeys<T[K]> }[keyof T & string]
    : never;

/** A name that could hold a credential or a Circle id. */
type SecretLike<K extends string> = Lowercase<K> extends `${string}${"secret" | "key" | "token" | "password" | "walletid" | "cipher"}${string}` ? K : never;

describe("GoLivePanel's props", () => {
  it("carry no secret field at all, at any depth", () => {
    expectTypeOf<SecretLike<DeepKeys<GoLivePanelProps>>>().toEqualTypeOf<never>();
    // The names the check walks, so an empty walk cannot pass it vacuously.
    expectTypeOf<DeepKeys<GoLivePanelProps>>().toEqualTypeOf<
      | "orgSlug"
      | "status"
      | "canAdminister"
      | "sampleBalance"
      | "capability"
      | keyof Capability
      | keyof GoLiveStatus
      | keyof GoLiveStatus["wallets"][number]
      | keyof NonNullable<GoLiveStatus["walletTreasury"]>
      | keyof NonNullable<NonNullable<GoLiveStatus["walletTreasury"]>["upgrade"]>
    >();
  });
});

describe("GoLivePanel, on a workspace on Arc mainnet (mainnet go-live M8)", () => {
  const main = (overrides: Partial<GoLiveStatus> = {}) => status({ network: "arc-mainnet", mainnetOff: false, ...overrides });
  const MAIN_WALLET: GoLiveStatus["wallets"] = [{ accountName: "Operating", kind: "operating", address: OPERATING }];

  it("connect: asks for a live key from Circle's production console, with no hosted wallet and no simulation", () => {
    const words = text(panel(main()));
    expect(words).toContain("LIVE_API_KEY");
    expect(words).toContain("Not live · Arc mainnet");
    expect(words).not.toContain("simulated");
    expect(words).not.toContain("Vestiarion testnet wallet");
  });

  it("connect: names the two steps after it, so a person sees where the wallet is made before connecting", () => {
    const words = text(panel(main()));
    expect(words).toContain("Step 2, Create treasury wallets: one wallet on Arc mainnet, in your own Circle account.");
    expect(words).toContain("Step 3, Fund and go live: send USDC on Arc mainnet to the operating wallet, keeping 0.10 USDC for its gas, then go live.");
  });

  it("wallets: one wallet, an EOA that pays its own gas in USDC", () => {
    const words = text(panel(main({ step: "wallets", connected: true })));
    expect(words).toContain("One wallet on Arc mainnet, an EOA that pays its own gas in USDC, in a wallet set in your own Circle account.");
    expect(words).toContain("Arc mainnet address");
    expect(words).not.toContain("Arc testnet");
  });

  it("go_live: no faucet, real USDC to fund it with, and the word to type", () => {
    const markup = panel(main({ step: "go_live", connected: true, wallets: MAIN_WALLET }));
    const words = text(markup);
    expect(markup).not.toContain('href="https://faucet.circle.com"');
    expect(words).toContain("Send USDC on Arc mainnet to this address");
    expect(markup).toMatch(/<input[^>]*name="confirmation"/);
    expect(words).toContain("Type mainnet to confirm");
    expect(words).toContain("Not live · nothing moves until an owner takes it live");
  });

  it("go_live: offers to bring the USDC from another chain to the operating wallet, on Arc mainnet (add USDC B6)", () => {
    const markup = panel(main({ step: "go_live", connected: true, wallets: MAIN_WALLET }));
    expect(markup).toContain(`data-add-usdc="${OPERATING}" data-add-usdc-network="arc-mainnet" data-add-usdc-label="the operating wallet"`);
  });

  it("go_live: the confirmation says real USDC moves", () => {
    expect(text(html(<>{goLiveConsequences("arc-mainnet")}</>))).toContain("Real USDC moves when the agent pays.");
    expect(text(html(<>{goLiveConsequences("arc-testnet")}</>))).toBe(text(html(<>{GO_LIVE_CONSEQUENCES}</>)));
  });

  it("live: paying on Arc mainnet", () => {
    expect(text(panel(main({ step: "live", connected: true, wallets: MAIN_WALLET, liveSince: "2026-10-06T09:00:00Z" })))).toContain("Live · paying on Arc mainnet");
  });

  it("badges a live mainnet workspace as switched off while the deployment has it off (mainnet limits L7)", () => {
    const words = text(panel(main({ mainnetOff: true, step: "live", connected: true, wallets: MAIN_WALLET, liveSince: "2026-10-06T09:00:00Z" })));
    expect(words).toContain("Arc mainnet switched off");
    expect(words).not.toContain("Live · paying on Arc mainnet");
  });

  it("says when the deployment has Arc mainnet switched off, rather than offer any step", () => {
    const markup = panel(main({ mainnetOff: true, step: "go_live", connected: true, wallets: MAIN_WALLET }));
    const words = text(markup);
    expect(words).toContain("Arc mainnet is switched off on this deployment.");
    expect(markup).not.toContain('id="go-live-form"');
    expect(words).not.toContain("Replace Circle credentials");
  });
});

describe("GoLivePanel and the owner's own wallet (wallet treasury W1, W5-W10)", () => {
  const WALLET = "0x" + "b0".repeat(20);
  const AGENT = "0x" + "a9".repeat(20);
  const CONTRACT = "0x" + "e5".repeat(20);
  const setup = (overrides: Partial<NonNullable<GoLiveStatus["walletTreasury"]>> = {}): NonNullable<GoLiveStatus["walletTreasury"]> => ({
    step: "deploy",
    wallet: WALLET,
    agent: AGENT,
    contract: null,
    dailyUsdc: null,
    weeklyUsdc: null,
    walletUsdc: 12.5,
    spendableUsdc: null,
    agentGasUsdc: 0,
    agentGasMinimumUsdc: 0.1,
    signer: "wallet",
    recovery: null,
    setupNeedsUsdc: 0,
    limitDailyUsdc: 50,
    limitWeeklyUsdc: 150,
    approval: null,
    figuresRead: false,
    version: 1,
    upgrade: null,
    ...overrides,
  });

  describe("once live, the treasury's own wallet controls it (treasury wallet controls C1)", () => {
    const liveTreasury = (overrides: Partial<NonNullable<GoLiveStatus["walletTreasury"]>> = {}) =>
      status({
        step: "live",
        network: "arc-mainnet",
        host: "external",
        liveSince: "2026-10-07T08:30:37Z",
        walletTreasury: setup({
          step: "ready",
          contract: CONTRACT,
          dailyUsdc: 50,
          weeklyUsdc: 150,
          spendableUsdc: 4.33,
          agentGasUsdc: 0.5,
          signer: "passkey",
          approval: "unlimited",
          figuresRead: true,
          ...overrides,
        }),
      });

    it("changes no figures it could not read, and says so (review C1)", () => {
      const markup = panel(liveTreasury({ dailyUsdc: null, weeklyUsdc: null, figuresRead: false }));
      expect(text(markup)).toContain("Arc mainnet did not answer for the contract's figures; reload this page to change them.");
      expect(markup).toMatch(/<button[^>]*disabled=""[^>]*>(?:(?!<\/button>).)*Change with your passkey/s);
    });

    it("lets an owner change the contract's figures, from what it holds now, and stop the agent's payments", () => {
      const markup = panel(liveTreasury());
      const words = text(markup);
      expect(words).toContain("Change what the agent may pay");
      expect(markup).toMatch(/<input[^>]*id="treasury-controls-daily"[^>]*value="50"|<input[^>]*value="50"[^>]*id="treasury-controls-daily"/);
      expect(markup).toMatch(/<input[^>]*id="treasury-controls-weekly"[^>]*value="150"|<input[^>]*value="150"[^>]*id="treasury-controls-weekly"/);
      expect(words).toContain("Change with your passkey");
      expect(words).toContain("The contract may move your USDC without a cap.");
      expect(words).toContain("Stop the agent's payments");
      expect(words).not.toContain("Resume payments");
    });

    it("asks a browser wallet in its own words, and names a cap", () => {
      const words = text(panel(liveTreasury({ signer: "wallet", approval: 250 })));
      expect(words).toContain("Change from your wallet");
      expect(words).toContain("The contract may move up to 250 USDC of yours.");
    });

    it("offers to resume payments once stopped, with a cap to set", () => {
      const markup = panel(liveTreasury({ approval: "stopped" }));
      const words = text(markup);
      expect(words).toContain("Stopped: the contract may move none of your USDC, and the agent is paused.");
      expect(words).toContain("Resume payments");
      expect(markup).toContain('id="treasury-controls-cap"');
      expect(words).not.toContain("Stop the agent's payments");
    });

    it("shows a member who cannot administer the workspace no controls", () => {
      expect(text(panel(liveTreasury(), false))).not.toContain("Change what the agent may pay");
    });

    describe("the upgrade to version 2 (spending limit v2 V10)", () => {
      const offer = { state: "offer" as const, next: null, previous: null };

      it("offers a browser wallet's three steps, one at a time, and says the contract is not audited", () => {
        const words = text(panel(liveTreasury({ signer: "wallet", upgrade: offer })));
        expect(words).toContain("Pay vendors on other chains");
        expect(words).toContain("The new version also pays a vendor on Base through CCTP");
        expect(words).toContain("The contract is not audited.");
        expect(words).toContain("Step 1 of 3");
        expect(words).toContain("Deploy the new contract");
        // The current contract's approval goes first, so two contracts never draw at once (Olympix BugPoCer 5.1.2).
        const stop = text(panel(liveTreasury({ signer: "wallet", upgrade: { state: "stop", next: `0x${"e6".repeat(20)}`, previous: CONTRACT } })));
        expect(stop).toContain("Step 2 of 3");
        expect(stop).toContain("Revoke the current contract");
        expect(stop).toContain("Until step 3, the agent's payments wait.");
        const approve = text(panel(liveTreasury({ signer: "wallet", approval: "stopped", upgrade: { state: "approve", next: `0x${"e6".repeat(20)}`, previous: CONTRACT } })));
        expect(approve).toContain("Step 3 of 3");
        expect(approve).toContain("Approve the new contract");
        // Resuming the revoked contract mid-upgrade would undo step 2: the controls say why it is paused instead.
        expect(approve).toContain("Paused for the upgrade");
        expect(approve).not.toContain("Resume payments");
        const stoppedOutsideAnUpgrade = text(panel(liveTreasury({ signer: "wallet", approval: "stopped", upgrade: null })));
        expect(stoppedOutsideAnUpgrade).toContain("Resume payments");
        const revoke = text(panel(liveTreasury({ signer: "wallet", version: 2, upgrade: { state: "revoke", next: null, previous: CONTRACT } })));
        expect(revoke).toContain("Finish the upgrade");
        expect(revoke).toContain("Revoke the old contract");
      });

      it("offers a passkey one confirmation for all of it", () => {
        const words = text(panel(liveTreasury({ upgrade: offer })));
        expect(words).toContain("Upgrade with your passkey");
        expect(words).toContain("takes the old contract's approval back, so it can move none of your USDC.");
        expect(words).not.toContain("Step 1 of 3");
      });

      it("says nothing once there is nothing to upgrade, and nothing to a member who cannot administer", () => {
        expect(text(panel(liveTreasury({ version: 2, upgrade: null })))).not.toContain("Pay vendors on other chains");
        expect(text(panel(liveTreasury({ upgrade: offer }), false))).not.toContain("Pay vendors on other chains");
      });
    });
  });

  it("offers the owner's own wallet first on Arc mainnet, with their own Circle account still behind a disclosure", () => {
    const words = text(panel(status({ network: "arc-mainnet", walletTreasuryAvailable: true })));
    expect(words).toContain("Your own wallet");
    expect(words).toContain("Recommended");
    expect(words).toContain("Connect your wallet");
    expect(words).toContain("Vestiarion never holds your USDC");
    expect(words).toContain("Connect your own Circle account");
    expect(words.indexOf("Your own wallet")).toBeLessThan(words.indexOf("Connect your own Circle account"));
  });

  it("offers a passkey wallet beside a browser wallet where the deployment has the mainnet client key, never saying a wallet is missing (passkey treasury K1)", () => {
    vi.stubEnv("NEXT_PUBLIC_MODULAR_WALLETS_MAINNET_CLIENT_KEY", "LIVE_CLIENT_KEY:abc");
    try {
      const words = text(panel(status({ network: "arc-mainnet", walletTreasuryAvailable: true })));
      expect(words).toContain("Create a wallet with a passkey");
      expect(words).toContain("Create with a passkey");
      expect(words).not.toContain("seed phrase");
      expect(words).toContain("Connect your wallet");
      expect(words).not.toContain("No wallet was found");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("offers to make the passkey on a phone instead, under the passkey card (2026-10-07)", () => {
    vi.stubEnv("NEXT_PUBLIC_MODULAR_WALLETS_MAINNET_CLIENT_KEY", "LIVE_CLIENT_KEY:abc");
    try {
      expect(panel(status({ network: "arc-mainnet", walletTreasuryAvailable: true }))).toContain('data-phone-handoff="create"');
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("offers no passkey wallet without the mainnet client key", () => {
    vi.stubEnv("NEXT_PUBLIC_MODULAR_WALLETS_MAINNET_CLIENT_KEY", "");
    try {
      expect(text(panel(status({ network: "arc-mainnet", walletTreasuryAvailable: true })))).not.toContain("Create a wallet with a passkey");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("does not offer it where the deployment has no agent account", () => {
    expect(text(panel(status({ network: "arc-mainnet", walletTreasuryAvailable: false })))).not.toContain("Connect your wallet");
  });

  it("walks the setup on the wallets step, and asks for no Circle credentials", () => {
    const markup = panel(status({ step: "wallets", network: "arc-mainnet", host: "external", walletTreasuryAvailable: true, walletTreasury: setup() }));
    const words = text(markup);
    expect(words).toContain("Step 2 of 3");
    expect(words).toContain("Set up your wallet as the treasury");
    expect(words).toContain("Deploy your contract");
    expect(words).toContain("Deploy from your wallet");
    expect(words).toContain(AGENT);
    expect(words).toContain("12.5 USDC");
    expect(words).not.toContain("Create treasury wallets");
    expect(words).not.toContain("Replace Circle credentials");
    expect(secretInputs(markup)).toHaveLength(0);
    const approving = setup({ step: "approve", contract: CONTRACT, dailyUsdc: 20, weeklyUsdc: 60 });
    expect(text(panel(status({ step: "wallets", network: "arc-mainnet", host: "external", walletTreasury: approving })))).toContain("Approve from your wallet");
    const gas = setup({ step: "gas", contract: CONTRACT });
    expect(text(panel(status({ step: "wallets", network: "arc-mainnet", host: "external", walletTreasury: gas })))).toContain("Send 0.50 USDC for gas");
  });

  it("shows the wallet beside Go live once it is set up, with the typed word", () => {
    const ready = setup({ step: "ready", contract: CONTRACT, dailyUsdc: 20, weeklyUsdc: 60, spendableUsdc: 12.5, agentGasUsdc: 0.5 });
    const words = text(panel(status({ step: "go_live", network: "arc-mainnet", host: "external", walletTreasury: ready })));
    expect(words).toContain("Step 3 of 3");
    expect(words).toContain("Check your wallet, then go live");
    expect(words).not.toContain("operating wallet");
    expect(words).toContain("Your contract");
    expect(words).toContain("20 USDC a day");
    expect(words).toContain("Type mainnet to confirm");
    expect(words).not.toContain("Replace Circle credentials");
  });

  it("offers to add USDC from another chain to the owner's wallet through setup, Go live and once live (add USDC B6)", () => {
    const mark = `data-add-usdc="${WALLET}" data-add-usdc-network="arc-mainnet" data-add-usdc-label="Your wallet"`;
    for (const step of ["agent", "deploy", "approve", "gas"] as const) {
      expect(panel(status({ step: "wallets", network: "arc-mainnet", host: "external", walletTreasury: setup({ step }) })), step).toContain(mark);
    }
    const ready = setup({ step: "ready", contract: CONTRACT, dailyUsdc: 20, weeklyUsdc: 60, spendableUsdc: 12.5, agentGasUsdc: 0.5 });
    expect(panel(status({ step: "go_live", network: "arc-mainnet", host: "external", walletTreasury: ready }))).toContain(mark);
    expect(panel(status({ step: "live", network: "arc-mainnet", host: "external", walletTreasury: ready, liveSince: "2026-10-07T09:12:00Z" }))).toContain(mark);
    const halfway = setup({ step: "wallet", wallet: null, agent: null, walletUsdc: null, agentGasUsdc: null });
    expect(panel(status({ step: "wallets", network: "arc-mainnet", host: "external", walletTreasuryAvailable: true, walletTreasury: halfway }))).not.toContain("data-add-usdc");
    // A member who cannot administer the workspace is not asked to fund what the page calls Your wallet (review M5).
    expect(panel(status({ step: "live", network: "arc-mainnet", host: "external", walletTreasury: ready, liveSince: "2026-10-07T09:12:00Z" }), false)).not.toContain("data-add-usdc");
  });

  it("offers to connect the wallet again when the workspace chose its own wallet but holds no address for it", () => {
    // A choice half-written (the host saved, the wallet's address not) must not leave a card with nothing to press.
    const halfway = setup({ step: "wallet", wallet: null, agent: null, walletUsdc: null, agentGasUsdc: null });
    const words = text(panel(status({ step: "wallets", network: "arc-mainnet", host: "external", walletTreasuryAvailable: true, walletTreasury: halfway })));
    expect(words).toContain("Step 2 of 3");
    expect(words).toContain("Connect your wallet");
  });

  describe("on the passkey route (passkey treasury K5, K6, K8)", () => {
    const passkey = (overrides: Partial<NonNullable<GoLiveStatus["walletTreasury"]>>) =>
      status({ step: "wallets", network: "arc-mainnet", host: "external", walletTreasury: setup({ signer: "passkey", setupNeedsUsdc: 0.75, ...overrides }) });

    it("asks for USDC first, at the wallet's address, saying what setup needs", () => {
      const words = text(panel(passkey({ step: "deploy", walletUsdc: 0.2 })));
      expect(words).toContain("Step 2 of 3");
      expect(words).toContain("Add USDC to your wallet");
      expect(words).toContain(WALLET);
      // Named, and not the agent's: the partner asked which of the two addresses to send to (2026-10-07).
      expect(words).toContain("Send USDC on Arc mainnet to Your wallet");
      expect(words).toContain("the first address above, from an exchange or another wallet.");
      expect(words).toContain("Not to the agent's wallet: setup pays the agent's gas from yours.");
      // The first live setup spent 0.071 USDC of the 0.146 set aside (2026-10-07).
      expect(words).toContain("Setup needs about 0.75 USDC: 0.50 for the agent's gas, and up to 0.25 set aside for the network fee, of which about 0.07 is spent.");
      // Only the setup until the recovery phrase is saved (final review I5).
      expect(words).toContain("Add only this for now");
      expect(words).not.toContain("Set up with your passkey");
    });

    it("offers to bring that USDC from another chain, to the passkey wallet, once (add USDC B6)", () => {
      const markup = panel(passkey({ step: "deploy", walletUsdc: 0.2 }));
      expect(markup.split("data-add-usdc=").length - 1).toBe(1);
      expect(markup).toContain(`data-add-usdc="${WALLET}" data-add-usdc-network="arc-mainnet" data-add-usdc-label="Your wallet"`);
      // What setup needs arrives less Circle's fee (review M9).
      expect(text(markup)).toContain("From another chain, send a little more than this: Circle's fee comes out of what you send.");
    });

    it("sets up with one confirmation once the USDC is there, saying what it does, from the workspace's own figures (final review I4)", () => {
      const markup = panel(passkey({ step: "deploy", walletUsdc: 12.5 }));
      expect(markup).toMatch(/<input[^>]*id="passkey-treasury-daily"[^>]*value="50"|<input[^>]*value="50"[^>]*id="passkey-treasury-daily"/);
      expect(markup).toMatch(/<input[^>]*id="passkey-treasury-weekly"[^>]*value="150"|<input[^>]*value="150"[^>]*id="passkey-treasury-weekly"/);
      const words = text(markup);
      expect(words).toContain("Set up with one confirmation");
      expect(words).toContain("deploys your contract");
      expect(words).toContain("approves it to move your USDC");
      expect(words).toContain("sends 0.50 USDC to the agent's wallet for its gas");
      expect(words).toContain("Daily figure (USDC)");
      expect(words).toContain("Cap (USDC)");
      expect(words).toContain("Set up with your passkey");
      expect(words).toContain("The network fee is paid from your wallet's USDC: about 0.07 USDC.");
      expect(words).not.toContain("Deploy from your wallet");
    });

    it("offers to confirm on a phone wherever the passkey signs, and nowhere it does not (2026-10-07)", () => {
      expect(panel(passkey({ step: "deploy", walletUsdc: 12.5 }))).toContain('data-phone-handoff="confirm"');
      expect(panel(passkey({ step: "recovery", contract: CONTRACT, walletUsdc: 12, agentGasUsdc: 0.5 }))).toContain('data-phone-handoff="confirm"');
      expect(panel(passkey({ step: "deploy", walletUsdc: 0.2 }))).not.toContain("data-phone-handoff");
    });

    it("asks for a recovery phrase after setup, and lets the owner skip it knowingly", () => {
      const words = text(panel(passkey({ step: "recovery", contract: CONTRACT, walletUsdc: 12, agentGasUsdc: 0.5 })));
      expect(words).toContain("Save a recovery phrase");
      // The words are a full owner of the wallet, said plainly (final review I5).
      expect(words).toContain("anyone who has them can move every USDC in it");
      expect(words).toContain("Vestiarion will never ask for them");
      expect(words).toContain("Create a recovery phrase");
      expect(words).toContain("Skip: I understand that losing this passkey loses this wallet");
    });

    it("offers the agent's wallet again where Circle could not make it with the choice", () => {
      expect(text(panel(passkey({ step: "agent", agent: null })))).toContain("Create the agent's wallet");
    });
  });

  it("keeps showing the wallet, its contract and its figures once live", () => {
    const ready = setup({ step: "ready", contract: CONTRACT, dailyUsdc: 20, weeklyUsdc: 60, spendableUsdc: 12.5, agentGasUsdc: 0.5 });
    const words = text(panel(status({ step: "live", network: "arc-mainnet", host: "external", walletTreasury: ready, liveSince: "2026-10-07T09:12:00Z" })));
    expect(words).toContain(WALLET);
    expect(words).toContain(CONTRACT);
    expect(words).toContain("20 USDC a day, 60 USDC in 7 days");
    expect(words).toContain("Live since");
  });
});
