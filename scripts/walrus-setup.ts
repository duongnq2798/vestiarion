/**
 * One-time setup for bill records on Walrus (docs/superpowers/specs/2026-12-04-walrus-records-design.md WR3), on
 * Walrus testnet, or mainnet when the env file says MORSE_NETWORK=mainnet. Each step reads and writes the env file
 * (`.env.local`, or WALRUS_ENV_FILE), and none prints the key.
 *
 *   npm run walrus:setup -- keygen        a new Sui key, appended as MORSE_PRIVATE_KEY; prints its address to fund
 *   npm run walrus:setup -- status        the address, its SUI and WAL, and the publication when there is one
 *   npm run walrus:setup -- get-wal 0.5   exchanges that much testnet SUI for WAL at Walrus's testnet exchange (testnet only)
 *   npm run walrus:setup -- init          creates the publication and its `invoices`, `receipts` and `checks` collections,
 *                                         appended as MORSE_PUBLICATION_ID and MORSE_PUBLISHER_CAP_ID
 *   npm run walrus:setup -- check         writes a small record to `checks`, reads it back from the aggregator, and says
 *                                         what it cost in SUI and WAL
 *
 * On testnet, fund the address from https://faucet.sui.io between keygen and get-wal. On mainnet, send it SUI for gas
 * and the upload relay's tip, and WAL for storage, from a Sui wallet: Walrus has no exchange on mainnet.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { config } from "dotenv";

const ENV_FILE = process.env.WALRUS_ENV_FILE ?? ".env.local";
config({ path: [ENV_FILE], quiet: true });

const NETWORK_TEXT = process.env.MORSE_NETWORK?.trim() || "testnet";
if (NETWORK_TEXT !== "testnet" && NETWORK_TEXT !== "mainnet") throw new Error(`MORSE_NETWORK in ${ENV_FILE} must be testnet or mainnet`);
const NETWORK: "testnet" | "mainnet" = NETWORK_TEXT;

const MIST_PER_SUI = 1_000_000_000n;
const FROST_PER_WAL = 1_000_000_000n;
const WAL_EXCHANGE = "0xf4d164ea2def5fe07dc573992a029e010dba09b1a8dcbc44c5c2e79567f39073";
const COLLECTIONS = ["invoices", "receipts", "checks"] as const;

/** Writes each value into the env file: in place of an empty `NAME=` line, else at the end; never over a set value. */
function append(lines: Record<string, string>): void {
  let text = existsSync(ENV_FILE) ? readFileSync(ENV_FILE, "utf8") : "";
  const rest: string[] = [];
  for (const [name, value] of Object.entries(lines)) {
    if (new RegExp(`^${name}=[ \\t]*\\S`, "m").test(text)) throw new Error(`${name} is already set in ${ENV_FILE}; remove it first to replace it`);
    const empty = new RegExp(`^${name}=[ \\t]*$`, "m");
    if (empty.test(text)) text = text.replace(empty, `${name}=${value}`);
    else rest.push(`${name}=${value}`);
  }
  if (rest.length > 0) text = `${text}${text.endsWith("\n") || text === "" ? "" : "\n"}${rest.join("\n")}\n`;
  writeFileSync(ENV_FILE, text, { encoding: "utf8" });
}

function amountOf(units: bigint, per: bigint): string {
  const whole = units / per;
  const fraction = (units % per).toString().padStart(9, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : `${whole}`;
}

async function sui() {
  const key = process.env.MORSE_PRIVATE_KEY?.trim();
  if (!key) throw new Error(`MORSE_PRIVATE_KEY is not in ${ENV_FILE}: run keygen first`);
  const [morse, { SuiGrpcClient }, { Ed25519Keypair }] = await Promise.all([
    import("@arcadiasystems/morse-sdk"),
    import("@mysten/sui/grpc"),
    import("@mysten/sui/keypairs/ed25519"),
  ]);
  const morseConfig = morse.morseConfig({ network: NETWORK });
  const client = new SuiGrpcClient({ network: NETWORK, baseUrl: morseConfig.rpcUrl });
  const keypair = Ed25519Keypair.fromSecretKey(key);
  const adapter = morse.KeypairAdapter.fromSecretKey(key, client);
  return { morse, morseConfig, client, keypair, adapter, address: keypair.toSuiAddress() };
}

/** WAL's balance, from the balances the address holds: the coin whose type ends in `::wal::WAL`. */
async function walBalance(client: Awaited<ReturnType<typeof sui>>["client"], owner: string): Promise<bigint> {
  const { balances } = await client.core.listBalances({ owner });
  const wal = balances.find((balance) => balance.coinType.endsWith("::wal::WAL"));
  return wal ? BigInt(wal.balance) : 0n;
}

async function keygen(): Promise<void> {
  if (process.env.MORSE_PRIVATE_KEY) throw new Error(`MORSE_PRIVATE_KEY is already in ${ENV_FILE}`);
  const { Ed25519Keypair } = await import("@mysten/sui/keypairs/ed25519");
  const keypair = Ed25519Keypair.generate();
  append({ MORSE_PRIVATE_KEY: keypair.getSecretKey() });
  console.log(`A new Sui key is in ${ENV_FILE} (not printed). Its address:\n${keypair.toSuiAddress()}`);
  console.log(
    NETWORK === "mainnet"
      ? "Send it SUI and WAL on Sui mainnet from a wallet, then run init."
      : "Fund it with testnet SUI at https://faucet.sui.io, then run get-wal."
  );
}

async function status(): Promise<void> {
  const { client, address, morse, morseConfig } = await sui();
  const suiBalance = await client.core.getBalance({ owner: address });
  console.log(`network     ${NETWORK}`);
  console.log(`address     ${address}`);
  console.log(`SUI         ${amountOf(BigInt(suiBalance.balance.balance), MIST_PER_SUI)}`);
  console.log(`WAL         ${amountOf(await walBalance(client, address), FROST_PER_WAL)}`);
  const publicationId = process.env.MORSE_PUBLICATION_ID;
  if (!publicationId) return console.log("publication none yet: run init");
  const reader = morse.RpcPublicationReader.fromMorseConfig(morseConfig, client);
  const publication = await reader.getPublication(publicationId as Parameters<typeof reader.getPublication>[0]);
  console.log(`publication ${publicationId} (${JSON.stringify(publication, (_k, v) => (typeof v === "bigint" ? v.toString() : v)).slice(0, 300)})`);
}

async function getWal(amountText: string | undefined): Promise<void> {
  const amount = Number(amountText);
  if (NETWORK !== "testnet") throw new Error("Walrus's exchange is on testnet only: on mainnet, send WAL to the address from a Sui wallet");
  if (!Number.isFinite(amount) || amount <= 0 || amount > 5) throw new Error("say how much SUI to exchange, more than 0 and at most 5");
  const { client, keypair, address } = await sui();
  const { Transaction } = await import("@mysten/sui/transactions");
  const { object } = await client.core.getObject({ objectId: WAL_EXCHANGE });
  const exchangePackage = object.type.split("::")[0];
  const tx = new Transaction();
  const [coin] = tx.splitCoins(tx.gas, [BigInt(Math.round(amount * 1e9))]);
  const wal = tx.moveCall({ target: `${exchangePackage}::wal_exchange::exchange_all_for_wal`, arguments: [tx.object(WAL_EXCHANGE), coin] });
  tx.transferObjects([wal], address);
  const result = await client.signAndExecuteTransaction({ transaction: tx, signer: keypair });
  const digest = result.Transaction?.digest ?? result.FailedTransaction?.digest;
  console.log(`exchanged ${amount} SUI for WAL: https://suiscan.xyz/testnet/tx/${digest}`);
  if (result.FailedTransaction) process.exitCode = 1;
}

async function init(): Promise<void> {
  if (process.env.MORSE_PUBLICATION_ID) throw new Error(`MORSE_PUBLICATION_ID is already in ${ENV_FILE}`);
  const { morse, morseConfig, adapter } = await sui();
  const publication = await morse.createPublication(adapter, morseConfig, {
    name: "Vestiarion bill records",
    slug: `vestiarion-records-${Date.now()}`,
  });
  console.log(`publication ${publication.publicationId} (tx ${publication.digest})`);
  for (const name of COLLECTIONS) {
    const created = await morse.createCollection(adapter, morseConfig, {
      publicationId: publication.publicationId,
      publisherCapId: publication.publisherCapId,
      name,
      storageMode: "blob",
    });
    console.log(`collection ${name} (tx ${created.digest})`);
  }
  append({ MORSE_PUBLICATION_ID: publication.publicationId, MORSE_PUBLISHER_CAP_ID: publication.publisherCapId });
  console.log(`MORSE_PUBLICATION_ID and MORSE_PUBLISHER_CAP_ID are in ${ENV_FILE}.`);
}

async function check(): Promise<void> {
  const { walrusSettingsFromEnv } = await import("../src/lib/walrus/settings");
  const { walrusBlobUrl, suiTxUrl } = await import("../src/lib/walrus/links");
  const { morseWriter } = await import("../src/lib/walrus/morse");
  const settings = walrusSettingsFromEnv();
  if (!settings) throw new Error("Walrus settings are incomplete: run keygen and init first");
  const text = `${JSON.stringify({ schema: "vestiarion.setup-check/v1", at: new Date().toISOString() }, null, 2)}\n`;
  const bytes = new TextEncoder().encode(text);
  const { client, address } = await sui();
  const before = { sui: BigInt((await client.core.getBalance({ owner: address })).balance.balance), wal: await walBalance(client, address) };
  const writer = await morseWriter({ ...settings, epochs: 1 });
  const started = Date.now();
  const stored = await writer.addEntry({ collectionName: "checks", name: `check-${started}`, bytes, contentType: "application/json", epochs: 1 });
  console.log(`stored in ${Date.now() - started} ms: entry ${stored.entryId}, blob ${stored.blobId}`);
  console.log(`tx   ${suiTxUrl(settings.network, stored.digest)}`);
  const url = walrusBlobUrl(settings.network, stored.blobId);
  console.log(`blob ${url}`);
  const read = await fetch(url as string);
  const back = await read.text();
  console.log(read.ok && back === text ? "read back from the aggregator: the same bytes" : `read back failed: ${read.status}`);
  const after = { sui: BigInt((await client.core.getBalance({ owner: address })).balance.balance), wal: await walBalance(client, address) };
  console.log(`cost ${amountOf(before.sui - after.sui, MIST_PER_SUI)} SUI and ${amountOf(before.wal - after.wal, FROST_PER_WAL)} WAL for one epoch`);
  if (!read.ok || back !== text) process.exitCode = 1;
}

const [command, argument] = process.argv.slice(2);
const steps: Record<string, () => Promise<void>> = { keygen, status, "get-wal": () => getWal(argument), init, check };
const step = steps[command ?? ""];
if (!step) {
  console.error(`npm run walrus:setup -- <${Object.keys(steps).join(" | ")}>`);
  process.exit(1);
}
step().catch((error: unknown) => {
  console.error(error instanceof Error ? `${error.name}: ${error.message}` : error);
  process.exit(1);
});
