import { Check, ImageIcon, Link2, MessageSquareText, ShieldAlert, ShieldCheck, Terminal, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { CopyCode } from "@/components/copy-code";
import { AgentConsole, ChatExplorer, InstallBox } from "@/components/necro/skill-console";
import { site } from "@/lib/site";
import { SKILL_SCRIPTS } from "@/lib/skill-content";

export const metadata: Metadata = {
  title: "Bankr skill",
  description: `Use ${site.name} from your Bankr agent: install the necrolock skill, then launch (name, ticker, logo, pair), trade, claim fees, holder rewards and vesting by chatting.`,
};

const NAV: [string, string][] = [
  ["#how", "How it works"],
  ["#before", "Before you start"],
  ["#chats", "What it can do"],
  ["#launch-checklist", "Launch checklist"],
  ["#links", "No signing? Links"],
  ["#scripts", "Scripts"],
  ["#rules", "Rules"],
];

const BEATS = [
  { n: "01", title: "Ask in plain words", body: "Name, ticker, logo and pair, or “buy 0.005 ETH of $DEAD”. The agent asks for anything missing." },
  { n: "02", title: "Necrolock builds it", body: "With live numbers from the chain: the coin's address, the fees, what you get, what it costs." },
  {
    n: "03",
    title: "Your wallet sends it",
    body: "A launch goes out right away: your message was the go-ahead. A first buy, trades, claims and vesting wait for your yes; say no and nothing happens.",
  },
];

const CHECKLIST: [string, string, string, string][] = [
  ["Name", "required", "Grave Digger", "Up to 100 characters. Permanent."],
  ["Ticker", "required", "DIG", "Up to 20 characters, no spaces (emoji and Chinese are fine). Permanent."],
  ["Logo", "recommended", "https://….png or ipfs://…", "A direct link to a square PNG, JPG, WEBP or GIF, under 5 MB. Copied to IPFS, so it never disappears."],
  ["Description", "optional", '"shovel ready"', "Up to 600 characters."],
  ["Links", "optional", "website, X, Telegram", "https:// links."],
  ["Network", "optional", "Base · BNB Chain · Robinhood Chain · Arbitrum", "Base if you don't say."],
  ["Pair", "optional", "ETH · USDC · AAPLc · BNKR · NVDAc…", "ETH if you don't say (BNB, USDT or USDC on BNB Chain; ETH or USDG on Robinhood Chain; ETH or USDC on Arbitrum). BNKR and stocks: curated, deep liquidity only."],
  ["First buy", "optional", "0.001 ETH", "ETH or BNB pair only, up to 2% of supply. The agent asks for a yes first."],
];

const RULES = [
  "Base, BNB Chain, Robinhood Chain and Arbitrum mainnet: real money, no testnet.",
  "Launches on your command; first buys, trades, claims and vesting wait for your yes.",
  "Never launches twice: the same request always gives the same coin address.",
  "Tickers aren't unique: it confirms the full address before trading.",
  "Never asks for a private key: it only uses your wallet address.",
  "Every error says what went wrong and how to fix it; nothing is sent.",
  "Refuses names that impersonate real companies, people or Bankr.",
  "No wash trading, no fake volume, no selling with a zero minimum.",
];

export default function SkillPage() {
  return (
    <div className="mx-auto max-w-[1180px] px-4 pb-16">
      {/* Hero: the promise and the one thing to do (install) on the left; the product itself, a chat, on the right. */}
      <section className="grid items-center gap-10 py-12 lg:grid-cols-[1fr_500px] lg:gap-14 lg:py-16">
        <div>
          <p className="eyebrow">The necrolock skill for Bankr agents</p>
          <h1 className="headline mt-4 text-[52px] leading-[0.92] sm:text-[72px]">
            Launch
            <br />
            by <span className="text-brand">chatting.</span>
          </h1>
          <p className="mt-5 max-w-[46ch] text-[16px] leading-relaxed text-ink-2">
            Ask your Bankr agent in plain words to launch, trade or claim on {site.name}. One message launches a coin; trades and claims show live numbers
            and wait for your yes.
          </p>
          <div className="mt-7 max-w-xl" id="install">
            <InstallBox />
          </div>
        </div>
        <div>
          <AgentConsole />
          <p className="mt-2.5 text-[12px] text-ink-3">An example conversation. Your agent replies with the real details, read from the chain.</p>
        </div>
      </section>

      <nav className="flex flex-wrap gap-x-5 gap-y-2 border-y border-line py-3 text-[13px]" aria-label="On this page">
        {NAV.map(([href, label]) => (
          <a key={href} href={href} className="text-ink-3 transition-colors hover:text-ink">
            {label}
          </a>
        ))}
      </nav>

      {/* The three beats of every request: a sequence, so numbered. */}
      <section id="how" className="mt-16 scroll-mt-24">
        <Title title="Every request goes the same way" lead="Launches, trades and claims all follow three beats. Anything that spends your money waits for your yes." />
        <ol className="mt-8 grid gap-px overflow-hidden border border-line bg-line md:grid-cols-3">
          {BEATS.map((b, i) => (
            <li key={b.n} className="relative bg-panel p-6">
              <span className={`headline text-[44px] leading-none ${i === 2 ? "text-brand" : "text-ink-3"}`}>{b.n}</span>
              <p className="mt-4 text-[17px] font-semibold text-ink">{b.title}</p>
              <p className="mt-1.5 text-[14px] leading-relaxed text-ink-2">{b.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Before the first transaction: the wallet and the one Bankr switch. */}
      <section id="before" className="mt-20 scroll-mt-24">
        <Title title="Before your first launch" lead="Two things to know once. After that, it's just chatting." />
        <div className="mt-8 grid gap-4 lg:grid-cols-2">
          <Fact icon={<Wallet className="size-5 text-brand" aria-hidden />} title="Your Bankr wallet signs. No private key.">
            {site.name} builds each transaction for your Bankr wallet address and shows the agent a plain summary. The agent shows it to you, and only after you say{" "}
            <b className="text-ink">yes</b> does your Bankr wallet sign and send it. Nobody asks for a private key or a .env file.
          </Fact>
          <Fact icon={<ShieldAlert className="size-5 text-amber" aria-hidden />} title="One switch in Bankr, once">
            Turn on <b className="text-ink">Enable arbitrary contract calls</b> in your Bankr <b className="text-ink">Security</b> settings (it asks for MFA). That lets
            your agent send transactions to launch and trading contracts. You can set it to switch itself off again after 10 minutes to a day.
            <span className="mt-2 block text-[12px] text-ink-3">Bankr&apos;s own spending limits still apply (by default $500 per transaction and per day).</span>
          </Fact>
        </div>
      </section>

      {/* Everything it can do, one chat at a time. */}
      <section id="chats" className="mt-20 scroll-mt-24">
        <Title title="What it can do" lead="Pick a request to see how the conversation goes. Copy the prompt and send it to your agent." />
        <div className="mt-8">
          <ChatExplorer />
        </div>
      </section>

      {/* The launch checklist as a spec sheet, with the template beside it. */}
      <section id="launch-checklist" className="mt-20 scroll-mt-24">
        <Title title="What to tell it for a launch" lead="Name and ticker are all it needs. The rest has good defaults; the agent asks if something is unclear." />
        <div className="mt-8 grid gap-4 lg:grid-cols-[1.25fr_1fr]">
          <div className="border border-line">
            {CHECKLIST.map(([k, req, ex, note]) => (
              <div key={k} className="grid grid-cols-[110px_1fr] gap-3 border-b border-line bg-panel px-4 py-3 text-[13px] last:border-0 sm:grid-cols-[110px_96px_1fr]">
                <span className="font-semibold text-ink">{k}</span>
                <span className={`hidden text-[12px] sm:block ${req === "required" ? "text-brand" : "text-ink-3"}`}>{req}</span>
                <span className="text-ink-2">
                  <span className="num text-ink">{ex}</span>
                  <span className="block text-[12px] text-ink-3">{note}</span>
                </span>
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-4">
            <Fact icon={<MessageSquareText className="size-5 text-brand" aria-hidden />} title="Copy this template">
              <CopyCode>{'launch a coin on necrolock called <NAME>, ticker <TICKER>, logo <IMAGE LINK>, description "<TEXT>", pair <ETH | USDC | AAPLc | BNKR | NVDAc …>'}</CopyCode>
            </Fact>
            <Fact icon={<ImageIcon className="size-5 text-brand" aria-hidden />} title="No logo link yet?">
              Host the image anywhere that gives an https:// link, or skip the agent and use the{" "}
              <Link href="/launch" className="text-brand hover:underline">
                Launch page
              </Link>
              , which uploads it for you.
            </Fact>
          </div>
        </div>
      </section>

      {/* Fallbacks and developers, side by side. */}
      <section className="mt-20 grid gap-10 lg:grid-cols-2">
        <div id="links" className="scroll-mt-24">
          <Title title="If the agent can't sign" lead="It hands you a page that's already filled in. You check it and sign in your own wallet." />
          <div className="mt-6 space-y-4">
            <Fact icon={<Link2 className="size-5 text-brand" aria-hidden />} title="Launch, prefilled">
              <CopyCode>{"https://necrolock.fun/launch?name=Grave%20Digger&symbol=DIG&image=https://example.com/dig.png&pair=ETH&devbuy=0.001"}</CopyCode>
              <span className="mt-2 block text-[12px] text-ink-3">
                Also: description, website, x, telegram; pair=USDC, AAPLc, or a featured pair such as BNKR or NVDAc (optionally fdv=&lt;starting market cap&gt;).
              </span>
            </Fact>
            <Fact icon={<Link2 className="size-5 text-brand" aria-hidden />} title="Trade, prefilled">
              <CopyCode>{"https://necrolock.fun/token/0x5fD61CB2F642cf5673f95599427daA7b914cdEaD?side=buy&amount=0.005"}</CopyCode>
            </Fact>
            <Fact icon={<Link2 className="size-5 text-brand" aria-hidden />} title="Fees, holder rewards and vesting">
              <Link href="/portfolio" className="text-brand hover:underline">
                necrolock.fun/portfolio
              </Link>{" "}
              for fees and holder rewards; each coin&apos;s page for its vesting.
            </Fact>
          </div>
        </div>
        <div id="scripts" className="scroll-mt-24">
          <Title title="For developers" lead="Run the same steps as scripts. They print transactions for your Bankr wallet to submit." />
          <p className="mt-6 text-[13px] leading-relaxed text-ink-2">
            Install <span className="num text-ink">@bankr/launch-sdk</span> and <span className="num text-ink">viem</span> (Node 22+ or Bun). Every script takes the wallet{" "}
            <span className="num text-ink">ACCOUNT=0x…</span> address and needs no private key. Add <span className="num text-brand">CHAIN=bnb</span> for BNB Chain , <span className="num text-brand">CHAIN=robinhood</span> for Robinhood Chain or <span className="num text-brand">CHAIN=arbitrum</span> for Arbitrum.
            Anything wrong prints <span className="num text-ink">NECROLOCK ERROR &lt;CODE&gt;</span> with the fix.
          </p>
          <div className="mt-4 border border-line">
            {SKILL_SCRIPTS.map(([k, v]) => (
              <div key={k} className="grid gap-1 border-b border-line bg-panel px-4 py-2.5 last:border-0 sm:grid-cols-[120px_1fr] sm:gap-4">
                <span className="num flex items-center gap-2 text-[13px] font-semibold text-ink">
                  <Terminal className="size-3.5 text-ink-3" aria-hidden />
                  {k}
                </span>
                <span className="text-[13px] text-ink-2">{v}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* The rules: the one red block on the page. */}
      <section id="rules" className="mt-20 scroll-mt-24 border border-down/40 bg-down/5 p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <ShieldCheck className="size-6 text-down" aria-hidden="true" />
          <h2 className="headline text-[30px]">Rules the skill follows</h2>
        </div>
        <ul className="mt-5 grid gap-x-8 gap-y-2.5 text-[14px] text-ink-2 sm:grid-cols-2">
          {RULES.map((r) => (
            <li key={r} className="flex items-start gap-2.5">
              <Check className="mt-0.5 size-4 shrink-0 text-down" aria-hidden />
              {r}
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border border-line bg-panel p-6">
        <p className="text-[15px] text-ink-2">
          Rather click than chat? <span className="text-ink">Launch from your own wallet in the browser.</span>
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/docs" className="btn btn-ghost btn-cut">
            Read the docs
          </Link>
          <Link href="/launch" className="btn btn-primary btn-cut">
            Launch in the browser
          </Link>
        </div>
      </div>
    </div>
  );
}

function Title({ title, lead }: { title: string; lead?: string }) {
  return (
    <div>
      <h2 className="headline text-[36px] sm:text-[42px]">{title}</h2>
      {lead && <p className="mt-2 max-w-[60ch] text-[14px] leading-relaxed text-ink-2">{lead}</p>}
    </div>
  );
}

function Fact({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-4 border border-line bg-panel p-5">
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div className="min-w-0 flex-1 space-y-2.5 text-[14px] leading-relaxed text-ink-2">
        <p className="text-[15px] font-semibold text-ink">{title}</p>
        <div>{children}</div>
      </div>
    </div>
  );
}
