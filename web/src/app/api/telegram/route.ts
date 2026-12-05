/**
 * Telegram bot webhook (@necrolockfun_bot).
 *
 *   POST /api/telegram   Telegram's updates; refused without the secret header set by setWebhook.
 *   GET  /api/telegram   Points the webhook here and sets the command menu (idempotent), then reports the status:
 *                        webhook, whether the bot can post to the channel. No secrets in the answer.
 *
 * Off (503) until TELEGRAM_BOT_TOKEN is set in Vercel.
 */
import { timingSafeEqual } from "node:crypto";
import { after } from "next/server";

import { handleMessage, setupBot, telegramEnabled, webhookSecret } from "@/lib/telegram";

export const maxDuration = 60;

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

function secretOk(header: string | null) {
  const want = Buffer.from(webhookSecret());
  const got = Buffer.from(header ?? "");
  return got.length === want.length && timingSafeEqual(got, want);
}

export async function POST(req: Request) {
  if (!telegramEnabled()) return json({ ok: false, error: "TELEGRAM_OFF" }, 503);
  if (!secretOk(req.headers.get("x-telegram-bot-api-secret-token"))) return json({ ok: false }, 401);
  const update = (await req.json().catch(() => null)) as { message?: Parameters<typeof handleMessage>[0] } | null;
  // Answer Telegram at once; the reply goes out right after (a slow index read must not make Telegram retry).
  if (update?.message) {
    const msg = update.message;
    after(() => handleMessage(msg).catch((e) => console.warn(`[telegram] reply: ${String((e as Error)?.message ?? e).slice(0, 200)}`)));
  }
  return json({ ok: true });
}

let lastSetup: { at: number; result: unknown } | null = null;

export async function GET() {
  if (!telegramEnabled()) return json({ ok: false, error: "TELEGRAM_OFF", detail: "Set TELEGRAM_BOT_TOKEN in Vercel and redeploy." }, 503);
  // Cached for a minute so the public URL can't be used to hammer Telegram's API.
  if (lastSetup && Date.now() - lastSetup.at < 60_000) return json({ ok: true, cached: true, ...(lastSetup.result as object) });
  try {
    const result = await setupBot();
    lastSetup = { at: Date.now(), result };
    return json({ ok: true, ...result });
  } catch (e) {
    return json({ ok: false, error: String((e as Error)?.message ?? e).slice(0, 200) }, 502);
  }
}
