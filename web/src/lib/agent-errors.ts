/**
 * Every error the agent API (and the necrolock skill) can answer with: a stable code, what went wrong in plain words,
 * and what the agent should do next. Agents get `{ error, code, fix, retry }` so they can explain the problem to the
 * user instead of guessing. GET /api/agent/errors lists them all; the skill's references/errors.md mirrors the table.
 */
export type AgentErrorSpec = { status: number; message: string; fix: string; retry?: boolean };

export const AGENT_ERRORS = {
  // Usage mistakes: the request itself is wrong. Fix the call, don't retry it as is.
  MISSING_PARAM: { status: 400, message: "A required parameter is missing.", fix: "Check the parameters listed in SKILL.md for this action and send them all." },
  BAD_ACCOUNT: {
    status: 400,
    message: "`account` is not a wallet address.",
    fix: "Send the user's own Bankr wallet address (0x… with 40 hex characters) for the network used. Never a private key, ENS name or token address.",
  },
  BAD_TOKEN: { status: 400, message: "`token` is not a token address.", fix: "Send the coin's contract address (0x…). Look it up with /api/agent/coins?q=TICKER." },
  BAD_CHAIN: { status: 400, message: "`chain` must be base, bnb, robinhood or arbitrum.", fix: "Use chain=base (default), chain=bnb, chain=robinhood or chain=arbitrum; leave it out to let swap/vesting find the coin's network." },
  BAD_NAME: { status: 400, message: "The name is empty, longer than 100 characters, or has line breaks/control characters.", fix: "Ask the user for a name of at most 100 characters on one line." },
  BAD_TICKER: {
    status: 400,
    message: "The ticker is empty, longer than 20 characters, or contains spaces/invisible characters.",
    fix: "Ask for a ticker of 1–20 visible characters with no spaces. Letters, Chinese characters and emoji are all fine; a leading $ is dropped.",
  },
  BAD_IMAGE: {
    status: 400,
    message: "The logo link can't be used.",
    fix: "Ask the user for a direct, public https:// image link (png/jpg/gif/webp, under 5 MB) or an ipfs:// link. Necrolock copies it to IPFS, so it must open without a login. Chat attachments, web pages and data: URLs don't work.",
  },
  BAD_AMOUNT: {
    status: 400,
    message: "The amount is not a positive number.",
    fix: "Send a plain decimal amount (e.g. 0.005) in the input asset, or a percentage of the balance between 1% and 100% (e.g. 50%).",
  },
  BAD_SIDE: { status: 400, message: "`side` must be buy or sell.", fix: "Use side=buy (spend the pair currency) or side=sell (sell the coin)." },
  PAIR_NOT_ALLOWED: {
    status: 400,
    message: "That pair is not allowed on this network.",
    fix: "Base: ETH, USDC, AAPLc, BNKR or a curated tokenized stock (NVDAc, GOOGLc, AMZNc, TSLAc…). BNB Chain: BNB, USDT or USDC. Robinhood Chain: ETH or USDG. Arbitrum: ETH or USDC.",
  },
  DEVBUY_NATIVE_ONLY: { status: 400, message: "A first buy (devbuy) only works on the native pair.", fix: "Drop devbuy, or launch on ETH (Base, Robinhood Chain, Arbitrum) / BNB (BNB Chain)." },
  RETIRED_TOKEN: { status: 400, message: "That is the retired $Necro token, no longer Necrolock's.", fix: "Tell the user; the official token is $NECRO (see SKILL.md)." },
  NOT_A_COIN: {
    status: 404,
    message: "That address is not a coin launched on Bankr's contracts.",
    fix: "Check the address (and chain=). Find coins with /api/agent/coins?q=TICKER. A coin launched elsewhere can't be traded here.",
  },
  UNKNOWN_ACTION: { status: 404, message: "Unknown action.", fix: "Use ping, errors, coins, launch, register, swap, claim, holders or vesting." },
  BAD_TX: { status: 400, message: "`tx` is not a transaction hash.", fix: "Send the launch transaction's hash (0x followed by 64 hex characters) and chain=." },

  // Market conditions: the call was right; the market or a price feed isn't ready.
  PAIR_ILLIQUID: { status: 409, message: "The curated pair doesn't have enough live liquidity right now.", fix: "Offer ETH, USDC or AAPLc instead, or try later.", retry: true },
  PRICE_UNAVAILABLE: { status: 503, message: "Couldn't price the pair token right now.", fix: "Wait a minute and call again, or use ETH/USDC/AAPLc (BNB/USDT/USDC on BNB Chain).", retry: true },
  NO_QUOTE: {
    status: 409,
    message: "The pool can't fill that amount.",
    fix: "Try a smaller amount. On a sell, the pool may not hold enough of the pair currency yet.",
  },

  // Our side or the network's: temporary. Retry once after `retryAfterSeconds`, then tell the user.
  RATE_LIMITED: { status: 429, message: "Too many requests from this agent.", fix: "Wait 5–10 minutes before calling again. Don't loop.", retry: true },
  METADATA_FAILED: {
    status: 502,
    message: "Couldn't pin the logo and details to IPFS.",
    fix: "Check that the image link opens publicly (no login, under 5 MB), then call again. Or launch without image.",
    retry: true,
  },
  RPC_UNAVAILABLE: { status: 503, message: "The network's RPC didn't answer.", fix: "Call again in a minute. Nothing was sent.", retry: true },
  BANKR_API_UNAVAILABLE: { status: 503, message: "Bankr's index API is down or slow.", fix: "Call again in a minute. Nothing was sent.", retry: true },

  // From Bankr's launch SDK (code passed through).
  PAUSED: { status: 503, message: "Bankr's factory is paused.", fix: "Nothing can launch right now. Tell the user and try later.", retry: true },
  LAUNCHPAD_PAUSED: { status: 503, message: "The Necrolock launchpad is paused.", fix: "Tell the user launches are paused; try later.", retry: true },
  LAUNCHPAD_GATED: { status: 503, message: "Bankr is only accepting gated launches right now.", fix: "Try later.", retry: true },
  QUOTE_NOT_ALLOWED: { status: 400, message: "The launchpad refused that pair.", fix: "Use one of the pairs listed under PAIR_NOT_ALLOWED." },
  DEV_BUY_UNAVAILABLE: { status: 400, message: "A first buy isn't available for this launch.", fix: "Drop devbuy, or use the native pair." },
  DEV_BUY_TOO_LARGE: {
    status: 400,
    message: "The first buy is too big: a launch may buy at most 2% of supply.",
    fix: "Ask for a smaller first buy: at the ~$10k start, 2% of supply is worth about $200 (e.g. under 0.05 ETH).",
  },
  INVALID_PARAMS: { status: 400, message: "Bankr's SDK rejected a parameter.", fix: "Check name, ticker, pair and amounts; the message says which." },
  START_TICK_CHANGED: { status: 409, message: "The pair's price moved while the launch was being planned.", fix: "Call launch again to plan a fresh one.", retry: true },
  TERMS_CHANGED: { status: 409, message: "The launchpad's terms changed during planning.", fix: "Call launch again to plan a fresh one.", retry: true },
  LAUNCHPAD_TERMS_CHANGED: { status: 409, message: "The launchpad's terms changed during planning.", fix: "Call launch again to plan a fresh one.", retry: true },
  AUTHORIZATION_INVALID: { status: 409, message: "The launch plan expired.", fix: "Call launch again; send the new transaction within 30 minutes.", retry: true },
  VANITY_UNAVAILABLE: { status: 503, message: "Couldn't find an address ending in dead in time.", fix: "Call launch again.", retry: true },
  PREDICTION_MISMATCH: { status: 409, message: "The planned address no longer matches.", fix: "Call launch again for a fresh plan.", retry: true },
  POOL_ALREADY_INITIALIZED: {
    status: 409,
    message: "That exact coin was already launched: the same request always gives the same address.",
    fix: "It's probably your earlier launch landing. Find it with /api/agent/coins?q=TICKER; to launch another coin, change the name, ticker or logo.",
  },
  LAUNCHER_IS_FORWARDER: { status: 400, message: "The account is a forwarder contract, not a wallet.", fix: "Send the user's Bankr wallet address." },
  NOT_A_LAUNCH: { status: 404, message: "That token isn't a Bankr launch.", fix: "Check the address and chain=." },
  NOT_A_BENEFICIARY: { status: 403, message: "This wallet has nothing to release for that coin.", fix: "Only the creator's wallet can release the creator vest." },
  NO_VESTING: { status: 404, message: "This coin has no vesting.", fix: "Nothing to release." },
  CLAIM_NOT_ALLOWED: { status: 403, message: "This wallet can't claim those fees.", fix: "Claim from the wallet that launched the coin." },
  SIMULATION_REVERTED: {
    status: 409,
    message: "The transaction would fail on chain.",
    fix: "Usually not enough balance for value + gas. Ask the user to top up, then call again.",
    retry: true,
  },
  INDEX_UNAVAILABLE: { status: 503, message: "Bankr's index is temporarily unavailable.", fix: "Call again in a minute.", retry: true },
  API_ERROR: { status: 502, message: "Bankr's API returned an error.", fix: "Call again in a minute.", retry: true },
  GASLESS_OFF: { status: 503, message: "Gasless launches are off right now.", fix: "Call launch again without gasless=1: the user's wallet sends it." },
  GASLESS_NO_DEVBUY: { status: 400, message: "A gasless launch can't include a first buy.", fix: "Drop devbuy, or launch without gasless=1 so the user's wallet pays for the first buy." },
  GASLESS_LIMIT: { status: 429, message: "The gasless launch limit was reached.", fix: "Call launch again without gasless=1 (the user's wallet sends it), or try tomorrow." },
  OPERATOR_LOW_BALANCE: { status: 503, message: "Necrolock's gasless wallet is low on gas money on this network.", fix: "Call launch again without gasless=1: the user's wallet sends it." },
  GASLESS_FAILED: { status: 502, message: "The gasless launch transaction reverted. Nothing was created.", fix: "Call launch again without gasless=1, or try later.", retry: true },

  INTERNAL: { status: 500, message: "Something failed on Necrolock's side.", fix: "Call again once. If it fails again, tell the user and share the error text.", retry: true },
} satisfies Record<string, AgentErrorSpec>;

export type AgentErrorCode = keyof typeof AGENT_ERRORS;

/** Symptoms an agent or user sees with no error at all, and what they mean. */
export const AGENT_SYMPTOMS = [
  {
    symptom: "The agent keeps spinning on 'call http endpoint' and never answers.",
    cause:
      "The agent's HTTP tool is waiting on a slow answer (a launch mining its …dead address) or its own connection hung. Our API always answers within ~20 s: with the transaction, or with status 'working'.",
    fix: "Stop after 30 s. Call /api/agent/ping: if ping answers fast, call the same launch URL again (the work continues and the second call picks it up). If ping also hangs, the agent's HTTP tool is the problem: give the user the prefilled page https://necrolock.fun/launch?name=…&symbol=… to sign in their own wallet (scripts/launch.ts only if the sandbox already has the scripts and packages; never install them just for this).",
  },
  {
    symptom: "The API answered status 'working'.",
    cause: "Still mining the …dead address. Nothing has been sent.",
    fix: "Call the exact same URL again after retryAfterSeconds (15 s). Up to 4 times; then tell the user and hand them the prefilled launch page instead.",
  },
  {
    symptom: "The launch was sent, but the coin hasn't appeared after a few minutes.",
    cause: "Bankr's own queue: on X it has taken 12+ minutes between the request and the send. Necrolock answers in seconds.",
    fix: "Wait up to 15 minutes and don't launch again: the same request gives the same address, so check that coin page or /api/agent/coins?q=TICKER. The plan stays valid for 30 minutes.",
  },
  {
    symptom: "The agent said it would send, but nothing happened on chain.",
    cause: "The transaction prompt wasn't submitted, or 'Enable arbitrary contract calls' is off in the user's Bankr security settings.",
    fix: "Submit each transaction's `prompt` exactly as given, in order. Ask the user to turn on arbitrary contract calls (Bankr → Settings → Security).",
  },
  {
    symptom: "The launch transaction failed / reverted.",
    cause: "Not enough ETH/BNB for value + gas, or the plan expired (older than 30 minutes).",
    fix: "Check the balance, then call launch again for a fresh plan and send it right away.",
  },
  {
    symptom: "BNB Chain transaction refused by the agent.",
    cause: "The user's Bankr wallet can't send on BNB Chain (chainId 56).",
    fix: "Ask the user to enable BNB Chain in Bankr, or launch on Base instead.",
  },
] as const;

export class AgentError extends Error {
  constructor(
    public code: AgentErrorCode,
    public detail?: string,
  ) {
    super(detail ?? AGENT_ERRORS[code].message);
  }
}

/** Maps anything thrown (ours, Bankr's SDK, viem/RPC, fetch) to a catalogue code plus a one-line detail. */
export function classifyError(e: unknown): { code: AgentErrorCode; detail: string } {
  if (e instanceof AgentError) return { code: e.code, detail: e.message };
  const err = e as { code?: unknown; name?: string; message?: string; shortMessage?: string };
  const text = String(err?.shortMessage ?? err?.message ?? e).split("\n")[0].slice(0, 300);
  if (typeof err?.code === "string" && err.code in AGENT_ERRORS) return { code: err.code as AgentErrorCode, detail: text };
  if (err?.code === "RATE_LIMITED") return { code: "RATE_LIMITED", detail: text };
  const lower = text.toLowerCase();
  if (err?.name === "TimeoutError" || err?.name === "AbortError" || /timed? ?out|timeout/.test(lower)) return { code: "RPC_UNAVAILABLE", detail: text };
  if (/fetch failed|econnrefused|econnreset|enotfound|http request failed|socket|network/.test(lower)) return { code: "RPC_UNAVAILABLE", detail: text };
  if (/insufficient funds/.test(lower)) return { code: "SIMULATION_REVERTED", detail: text };
  if (/dev buy exceeds/.test(lower)) return { code: "DEV_BUY_TOO_LARGE", detail: text };
  if (/invalid decimal|cannot convert|not a valid|invalid number/.test(lower)) return { code: "BAD_AMOUNT", detail: text };
  return { code: "INTERNAL", detail: text };
}

/** The JSON body for an error: what went wrong, why, and what to do. */
export function errorBody(code: AgentErrorCode, detail?: string) {
  const spec: AgentErrorSpec = AGENT_ERRORS[code];
  const message = detail && detail !== spec.message ? `${spec.message} ${detail}` : spec.message;
  return {
    ok: false,
    error: `${code}: ${message}`,
    code,
    fix: spec.fix,
    retry: Boolean(spec.retry),
    ...(spec.retry ? { retryAfterSeconds: code === "RATE_LIMITED" ? 600 : 30 } : {}),
    tellUser: `Necrolock couldn't do that: ${message} ${spec.retry ? "Nothing was sent; it's worth trying again shortly." : "Nothing was sent."}`,
    docs: "https://necrolock.fun/api/agent/errors",
  };
}
