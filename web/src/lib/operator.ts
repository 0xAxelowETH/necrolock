/**
 * Gasless launches: Necrolock's operator wallet sends the launch and pays the gas, so a user (an agent on X, say)
 * needs no transaction of their own. The coin still belongs to the user: they are its fee recipient and its creator
 * vest's recipient; the operator is only `msg.sender` at the factory.
 *
 * The operator key lives only in the server's environment (NECROLOCK_OPERATOR_KEY, a fresh wallet holding a little
 * gas money on each network, never the deployer). Without it, gasless launches are simply off.
 *
 * Limits (in memory, per server instance; good enough against casual spam, not a hard guarantee):
 *   3 gasless launches per user wallet per 24 h, 40 per network per 24 h, one at a time per predicted address.
 */
import { createWalletClient, formatEther, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";

import { publicClientOf, transportFor } from "@/lib/bankr";
import { NETWORKS, type Net } from "@/lib/networks";

const PER_WALLET_DAY = 3;
const PER_NET_DAY = 40;
const DAY = 24 * 60 * 60_000;

function operatorAccount() {
  const raw = process.env.NECROLOCK_OPERATOR_KEY?.trim();
  const hex = raw?.match(/^(?:0x)?([0-9a-fA-F]{64})$/)?.[1];
  return hex ? privateKeyToAccount(`0x${hex}` as Hex) : null;
}

/** The operator's address, or null when gasless launches are off. */
export function operatorAddress(): Address | null {
  return operatorAccount()?.address ?? null;
}

const used = new Map<string, number[]>();
function recent(key: string) {
  const now = Date.now();
  const list = (used.get(key) ?? []).filter((t) => now - t < DAY);
  used.set(key, list);
  return list;
}

/** Null when this wallet may launch gasless on this network now, else why not. */
export function gaslessLimit(net: Net, user: Address): string | null {
  if (recent(`w:${user.toLowerCase()}`).length >= PER_WALLET_DAY) return `This wallet already made ${PER_WALLET_DAY} gasless launches in the last 24 hours.`;
  if (recent(`n:${net}`).length >= PER_NET_DAY) return `Gasless launches on ${NETWORKS[net].name} are at today's limit.`;
  return null;
}

/** A launch's gas, rounded up (Base ~8.2M; the same contracts elsewhere). Used only for the early balance check. */
const LAUNCH_GAS = 9_000_000n;

/**
 * Null when the operator holds enough gas money on this network for one launch, else the detail for
 * OPERATOR_LOW_BALANCE. Checked before the metadata pin and the salt mining, so an unfunded network fails at once
 * instead of after a minute. A failed read doesn't block: sendGasless checks again with the real estimate.
 */
export async function gaslessFunds(net: Net): Promise<string | null> {
  const address = operatorAddress();
  if (!address) return null;
  try {
    const pc = publicClientOf(net);
    const [balance, fees] = await Promise.all([pc.getBalance({ address }), pc.estimateFeesPerGas().catch(() => null)]);
    const price = fees?.maxFeePerGas ?? (await pc.getGasPrice());
    const need = (LAUNCH_GAS * price * 12n) / 10n;
    return balance < need ? `needs ~${formatEther(need)} ${NETWORKS[net].native.symbol}, has ${formatEther(balance)}.` : null;
  } catch {
    return null;
  }
}

const inFlight = new Map<string, Promise<GaslessResult>>();
export type GaslessResult = { hash: Hex; status: "success" | "reverted" } | { alreadyLaunched: true };

/**
 * Sends a planned launch from the operator wallet and waits for its receipt. A coin already at `token` is reported,
 * not launched again; the same address in flight is awaited, not sent twice.
 */
export function sendGasless(net: Net, user: Address, token: Address, tx: { to: Address; data: Hex; value: bigint; gas?: bigint }): Promise<GaslessResult> {
  const key = `${net}:${token.toLowerCase()}`;
  const running = inFlight.get(key);
  if (running) return running;
  const job = (async (): Promise<GaslessResult> => {
    const account = operatorAccount();
    if (!account) throw new Error("OPERATOR_UNAVAILABLE");
    const pc = publicClientOf(net);
    if ((await pc.getCode({ address: token }))?.length) return { alreadyLaunched: true };
    if (tx.value > 0n) throw new Error("A gasless launch never carries value.");
    const gas = tx.gas ?? (await pc.estimateGas({ account: account.address, to: tx.to, data: tx.data }));
    const fees = await pc.estimateFeesPerGas().catch(() => null);
    const price = fees?.maxFeePerGas ?? (await pc.getGasPrice());
    const need = (gas * price * 12n) / 10n;
    const balance = await pc.getBalance({ address: account.address });
    if (balance < need)
      throw new Error(`OPERATOR_LOW_BALANCE: needs ~${formatEther(need)} ${NETWORKS[net].native.symbol}, has ${formatEther(balance)}.`);
    const wallet = createWalletClient({ account, chain: NETWORKS[net].chain, transport: transportFor(net) });
    const hash = await wallet.sendTransaction({ to: tx.to, data: tx.data, value: 0n, gas });
    recent(`w:${user.toLowerCase()}`).push(Date.now());
    recent(`n:${net}`).push(Date.now());
    console.log(`[operator] sent ${net} launch ${token} for ${user}: ${hash}`);
    const receipt = await pc.waitForTransactionReceipt({ hash, timeout: 120_000 });
    return { hash, status: receipt.status };
  })();
  inFlight.set(key, job);
  job.finally(() => setTimeout(() => inFlight.delete(key), 10 * 60_000)).catch(() => undefined);
  return job;
}
