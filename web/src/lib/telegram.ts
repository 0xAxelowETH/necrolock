/**
 * Necrolock's Telegram bot (@necrolockfun_bot): answers commands through a webhook (/api/telegram) and posts every new
 * Necrolock coin to the channel (t.me/necrolockfun). Server only: the bot token lives in TELEGRAM_BOT_TOKEN (Vercel,
 * Sensitive) and never leaves the server. Without it the bot is off and every call here is a no-op.
 *
 * New coins are announced from the launch paths themselves (site launch, gasless launch, an agent's register call),
 * not by polling: Vercel Hobby crons run once a day. Each launch is checked on chain (our pad, mined in the last
 * 30 minutes, not hidden) and announced once per server instance.
 */
import { createHash } from "node:crypto";
import { erc20Abi, type Hex } from "viem";

import { bankrRead, listPadLaunches, publicClientOf, quoteMeta, type IndexedLaunch } from "./bankr";
import { hiddenTokens } from "./config";
import { coinHref, explorerTokenUrl, NETS, NETWORKS, type Net } from "./networks";

export const SITE = "https://necrolock.fun";
export const CHANNEL_URL = "https://t.me/necrolockfun";
export const CHAT_URL = "https://t.me/necrolockfun_chat";
export const BOT_URL = "https://t.me/necrolockfun_bot";
const X_URL = "https://x.com/NecroLockDotFun";
/** Where new coins are posted. The bot must be an admin of this channel with "Post messages". */
const CHANNEL = process.env.TELEGRAM_CHANNEL || "@necrolockfun";
/** Launches older than this are never announced (stops replays of old transactions). */
const ANNOUNCE_MAX_AGE_S = 30 * 60;

const token = () => process.env.TELEGRAM_BOT_TOKEN?.trim() || "";
export const telegramEnabled = () => /^\d+:[\w-]{30,}$/.test(token());

/** The secret Telegram sends back with every webhook call, derived from the token (no second env var to manage). */
export const webhookSecret = () => createHash("sha256").update(`necrolock-telegram:${token()}`).digest("hex");

type Button = { text: string; url: string };

/** Calls the Bot API. Throws with Telegram's description on an error; the token never appears in the message. */
export async function tg<T = unknown>(method: string, body: Record<string, unknown> = {}): Promise<T> {
  if (!telegramEnabled()) throw new Error("TELEGRAM_OFF");
  const res = await fetch(`https://api.telegram.org/bot${token()}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json().catch(() => ({}))) as { ok?: boolean; result?: T; description?: string };
  if (!json.ok) throw new Error(`telegram ${method}: ${json.description ?? res.status}`);
  return json.result as T;
}

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const keyboard = (rows: Button[][]) => ({ inline_keyboard: rows });

export function sendText(chatId: number | string, html: string, buttons?: Button[][], replyTo?: number) {
  return tg("sendMessage", {
    chat_id: chatId,
    text: html,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...(buttons ? { reply_markup: keyboard(buttons) } : {}),
    ...(replyTo ? { reply_parameters: { message_id: replyTo, allow_sending_without_reply: true } } : {}),
  });
}

const coinUrl = (net: Net, address: string) => `${SITE}${coinHref(address, net)}`;
const logoUrl = (net: Net, address: string) => `${SITE}/api/coin-logo/${address}${net === "base" ? "" : `?chain=${net}`}`;
const pairOf = (quote: string | null | undefined) => quoteMeta(quote as never, undefined).symbol;
const usd = (v: number | null | undefined) =>
  v == null ? "" : v >= 1e6 ? `$${(v / 1e6).toFixed(2)}M` : v >= 1e3 ? `$${(v / 1e3).toFixed(1)}k` : `$${v.toFixed(0)}`;

// ── New coin announcements ───────────────────────────────────────────────────

const announced = new Set<string>();

/**
 * Posts a new coin to the channel once its launch transaction is mined: checks it is a launch on our pad on `net`,
 * at most 30 minutes old and not hidden. Best effort: never throws; resolves false when nothing was posted.
 */
export async function announceLaunch(net: Net, hash: Hex): Promise<boolean> {
  if (!telegramEnabled()) return false;
  const key = `${net}:${hash.toLowerCase()}`;
  if (announced.has(key)) return false;
  announced.add(key);
  try {
    const pc = publicClientOf(net);
    const receipt = await pc.waitForTransactionReceipt({ hash, confirmations: 2, timeout: 180_000 });
    if (receipt.status !== "success") return false;
    const launch = bankrRead(net).parseLaunchReceipt(receipt);
    if (launch.launchpadId !== NETWORKS[net].padId) return false;
    const token = launch.token;
    if (hiddenTokens.has(token.toLowerCase())) return false;
    const block = await pc.getBlock({ blockNumber: receipt.blockNumber });
    if (Date.now() / 1000 - Number(block.timestamp) > ANNOUNCE_MAX_AGE_S) return false;
    const [name, symbol] = await Promise.all([
      pc.readContract({ address: token, abi: erc20Abi, functionName: "name" }),
      pc.readContract({ address: token, abi: erc20Abi, functionName: "symbol" }),
    ]);
    const network = NETWORKS[net];
    const caption = [
      `🪦 <b>New coin on NecroLock</b>`,
      ``,
      `<b>${esc(name)}</b> ($${esc(symbol)})`,
      `Network: ${network.name} · Pair: ${esc(pairOf(launch.quote))}`,
      `CA: <code>${token}</code>`,
      ``,
      `Supply 100B · start ≈ $10k · LP locked forever`,
    ].join("\n");
    const buttons: Button[][] = [[{ text: `Trade $${symbol}`, url: coinUrl(net, token) }, { text: "Explorer", url: explorerTokenUrl(net, token) }]];
    try {
      await tg("sendPhoto", { chat_id: CHANNEL, photo: logoUrl(net, token), caption, parse_mode: "HTML", reply_markup: keyboard(buttons) });
    } catch {
      await sendText(CHANNEL, caption, buttons);
    }
    console.info(`[telegram] announced ${net} ${symbol} ${token}`);
    return true;
  } catch (e) {
    announced.delete(key);
    console.warn(`[telegram] announce ${key}: ${String((e as Error)?.message ?? e).slice(0, 200)}`);
    return false;
  }
}

// ── Commands ─────────────────────────────────────────────────────────────────

export const COMMANDS = [
  { command: "coins", description: "Newest NecroLock coins" },
  { command: "coin", description: "Find a coin: /coin <ticker or address>" },
  { command: "launch", description: "How to launch a coin" },
  { command: "links", description: "Website, channel, chat and X" },
  { command: "help", description: "What this bot does" },
];

const LINK_BUTTONS: Button[][] = [
  [{ text: "Launch a coin", url: `${SITE}/launch` }, { text: "Explore coins", url: `${SITE}/explore` }],
  [{ text: "Channel", url: CHANNEL_URL }, { text: "Chat", url: CHAT_URL }, { text: "X", url: X_URL }],
];

const HELP = [
  `🪦 <b>NecroLock</b>: launch coins on Bankr with liquidity locked forever.`,
  `Base, BNB Chain, Robinhood Chain and Arbitrum. Every coin address ends in <code>dead</code>.`,
  ``,
  `/coins: newest coins`,
  `/coin &lt;ticker or address&gt;: find a coin`,
  `/launch: how to launch`,
  `/links: website, channel, chat and X`,
].join("\n");

const LAUNCH = [
  `<b>Launch a coin on NecroLock</b>`,
  ``,
  `<b>On the website:</b> open ${SITE}/launch, connect a wallet, pick a network, fill in the name, ticker and logo, and launch. One transaction.`,
  ``,
  `<b>With a Bankr agent:</b> install the skill once with <i>install the necrolock skill from ${SITE}/skills/necrolock</i>, then ask e.g. <i>launch Dead Cat (DCAT) on necrolock</i>. Gasless launches are available.`,
  ``,
  `Supply 100B, start ≈ $10k, LP locked forever, the creator earns a share of every trade.`,
].join("\n");

const coinLine = (l: IndexedLaunch, net: Net) => {
  const cap = usd(l.market?.marketCapUsd);
  return `• <a href="${coinUrl(net, l.tokenAddress)}"><b>$${esc(l.symbol ?? "?")}</b></a> ${esc(l.name ?? "")} · ${NETWORKS[net].name}${cap ? ` · MC ${cap}` : ""}\n  <code>${l.tokenAddress}</code>`;
};

async function findCoins(q?: string, limit = 8) {
  const pages = await Promise.all(NETS.map(async (net) => ((await listPadLaunches({ q, limit: 10, net }).catch(() => null))?.launches ?? []).map((l) => ({ l, net }))));
  return pages
    .flat()
    .sort((a, b) => Date.parse(b.l.deployedAt) - Date.parse(a.l.deployedAt))
    .slice(0, limit);
}

type Message = { message_id: number; chat: { id: number; type: string }; text?: string };

/** Answers one incoming message. Ignores anything that is not a command (the bot never chats in groups). */
export async function handleMessage(msg: Message): Promise<void> {
  const text = msg.text?.trim() ?? "";
  const m = text.match(/^\/([a-z_]+)(?:@(\w+))?(?:\s+([\s\S]*))?$/i);
  if (!m) {
    if (msg.chat.type === "private") await sendText(msg.chat.id, HELP, LINK_BUTTONS);
    return;
  }
  const [, cmd, botName, arg = ""] = m;
  if (botName && botName.toLowerCase() !== "necrolockfun_bot") return;
  const chat = msg.chat.id;
  const reply = msg.chat.type === "private" ? undefined : msg.message_id;
  switch (cmd.toLowerCase()) {
    case "start":
    case "help":
      return void (await sendText(chat, HELP, LINK_BUTTONS, reply));
    case "launch":
      return void (await sendText(chat, LAUNCH, [[{ text: "Launch a coin", url: `${SITE}/launch` }]], reply));
    case "links":
      return void (await sendText(chat, `<b>NecroLock links</b>\nWebsite: ${SITE}\nChannel: ${CHANNEL_URL}\nChat: ${CHAT_URL}\nX: ${X_URL}`, LINK_BUTTONS, reply));
    case "coins": {
      const coins = await findCoins();
      const body = coins.length ? coins.map(({ l, net }) => coinLine(l, net)).join("\n") : "No coins found right now. Try again in a minute.";
      return void (await sendText(chat, `<b>Newest NecroLock coins</b>\n\n${body}`, [[{ text: "Explore all", url: `${SITE}/explore` }]], reply));
    }
    case "coin": {
      const q = arg.trim().replace(/^\$/, "").slice(0, 64);
      if (!q) return void (await sendText(chat, "Send a ticker or address, e.g. <code>/coin NECRO</code>.", undefined, reply));
      const coins = await findCoins(q, 5);
      const body = coins.length
        ? coins.map(({ l, net }) => coinLine(l, net)).join("\n") + (coins.length > 1 ? "\n\nSeveral coins can share a ticker: check the address." : "")
        : `No NecroLock coin matches “${esc(q)}”.`;
      return void (await sendText(chat, body, coins[0] ? [[{ text: `Open $${coins[0].l.symbol ?? "coin"}`, url: coinUrl(coins[0].net, coins[0].l.tokenAddress) }]] : undefined, reply));
    }
    default:
      if (msg.chat.type === "private") await sendText(chat, HELP, LINK_BUTTONS);
  }
}

// ── Setup ────────────────────────────────────────────────────────────────────

/** Points the bot's webhook at our site and sets its command menu. Idempotent; returns a status without secrets. */
export async function setupBot() {
  const me = await tg<{ id: number; username: string }>("getMe");
  const url = `${SITE}/api/telegram`;
  const info = await tg<{ url: string; pending_update_count: number; last_error_message?: string }>("getWebhookInfo");
  if (info.url !== url) await tg("setWebhook", { url, secret_token: webhookSecret(), allowed_updates: ["message"], drop_pending_updates: true });
  await tg("setMyCommands", { commands: COMMANDS });
  const member = await tg<{ status: string; can_post_messages?: boolean }>("getChatMember", { chat_id: CHANNEL, user_id: me.id }).catch(() => null);
  return {
    bot: `@${me.username}`,
    webhook: url,
    webhookWasSet: info.url === url,
    lastError: info.last_error_message ?? null,
    channel: CHANNEL,
    canPostToChannel: member?.status === "creator" || (member?.status === "administrator" && member.can_post_messages !== false),
  };
}
