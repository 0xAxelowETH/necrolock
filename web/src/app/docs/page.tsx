import type { Metadata } from "next";
import Link from "next/link";

import { FEE_COLORS } from "@/lib/fee-colors";
import { officialToken, retiredToken, site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Docs",
  description: `How ${site.name} works: launching on Bankr's Launch SDK, where every fee goes, the rules every coin is born with, pairs, contracts and the Bankr skill.`,
};

const SECTIONS = [
  { id: "how", label: "How it works" },
  { id: "fees", label: "Where fees go" },
  { id: "rules", label: "Coin rules" },
  { id: "pairs", label: "Pairs" },
  { id: "trading", label: "Trading" },
  { id: "official-token", label: "Official token" },
  { id: "contracts", label: "Contracts" },
  { id: "skill", label: "Bankr skill" },
  { id: "risks", label: "Risks" },
];

// Same colors as each coin's "Where the fee goes" bar.
const FEE_SWATCHES = [FEE_COLORS.bankr, FEE_COLORS.launchpad, FEE_COLORS.creator, FEE_COLORS.holders, FEE_COLORS.autoLp];

const FEES: [string, string, string][] = [
  ["Bankr", "0.10% of the trade (10% of the fee)", "Half (0.05%) goes on to the coin's holders"],
  ["Launchpad", "0.35% of the trade", "Necrolock's share (#4 on Base, #1 on BNB Chain, #4 on Robinhood Chain, #1 on Arbitrum); runs the site and the agent API"],
  ["Creator", "0.40% of the trade", "The coin's fee recipient; claim in Portfolio"],
  ["Holders", "0.05% of the trade, 0.10% with Bankr's half", "Streamed to whoever holds"],
  ["Auto-LP", "0.10% of the trade", "Added to the locked pool"],
];

const RULES: [string, string][] = [
  ["Supply", "100,000,000,000 tokens, 18 decimals"],
  ["Trading fee", "1% on buys and sells (pad range 1–2%)"],
  ["Sniper tax", "50% at open, decaying to 1% over 20 seconds; the surplus splits 50/50 between creator and launchpad"],
  ["Wallet cap", "No wallet above 2% of supply for the first 24 hours"],
  ["Creator vesting", "15% of supply, 30-day cliff, unlocking over a year"],
  ["Holders", "0.10% of every trade streams to holders (half from Bankr's cut)"],
  ["Liquidity", "In Bankr's locker. No function exists to remove it"],
  ["Start market cap", "~$10,000 for every coin, fixed: the pads accept only $9,500–$10,500 on Bankr's listed pairs, and curated pairs start at $10k at the live price"],
  ["Ticker", "Up to 20 characters: letters, numbers, Chinese, Japanese, emoji… no spaces. Name up to 100"],
  ["Address", "Every token address ends in dead (the pad's vanity suffix)"],
  ["Launch cost", "Gas only (about 8M gas), in ETH on Base, Robinhood Chain and Arbitrum or BNB on BNB Chain. No launch fee"],
];

const CONTRACTS: [string, string][] = [
  ["Launchpad ids", "4 on Base, 1 on BNB Chain, 4 on Robinhood Chain, 1 on Arbitrum (Bankr Launch SDK)"],
  ["Bankr hook", "0xf8Df392d399aF9c1235B02e5df8c56fEdb7978Cc"],
  ["Universal Router (Base)", "0x6fF5693b99212Da76ad316178A184AB56D299b43"],
  ["Universal Router (BNB Chain)", "0x1906c1d672b88cd1b9ac7593301ca990f94eae07"],
  ["v4 Quoter (Base)", "0x0d5e0f971ed27fbff6c2837bf31316121532048d"],
  ["v4 Quoter (BNB Chain)", "0x9f75dd27d6664c475b90e105573e550ff69437b0"],
  ["Universal Router (Robinhood Chain)", "0x8876789976decbfcbbbe364623c63652db8c0904"],
  ["v4 Quoter (Robinhood Chain)", "0x8dc178efb8111bb0973dd9d722ebeff267c98f94"],
  ["Universal Router (Arbitrum)", "0xa51afafe0263b40edaef0df8781ea9aa03e381a3"],
  ["v4 Quoter (Arbitrum)", "0x3972c00f7ed4885e145823eb7c655375d275a1c5"],
  ["Permit2 (all four)", "0x000000000022D473030F116dDEE9F6B43aC78BA3"],
  ["WETH (Base)", "0x4200000000000000000000000000000000000006"],
  ["WBNB (BNB Chain)", "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c"],
  ["WETH (Robinhood Chain)", "0x0bd7d308f8e1639fab988df18a8011f41eacad73"],
  ["WETH (Arbitrum)", "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1"],
];

export default function DocsPage() {
  return (
    <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-10 px-4 py-10 lg:grid-cols-[200px_minmax(0,1fr)]">
      <aside className="hidden lg:block">
        <nav className="sticky top-24 space-y-1 text-[13px]" aria-label="Docs">
          <p className="eyebrow mb-3">On this page</p>
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="block border-l border-line py-1 pl-3 text-ink-3 hover:border-brand hover:text-ink">
              {s.label}
            </a>
          ))}
        </nav>
      </aside>

      <article className="max-w-3xl min-w-0 space-y-14 text-[14px] leading-relaxed text-ink-2">
        <header>
          <p className="eyebrow">Docs</p>
          <h1 className="headline mt-2 text-[40px] text-ink sm:text-[52px]">How {site.name} works</h1>
          <p className="mt-4">
            {site.name} runs four launchpads on Bankr&apos;s Launch SDK: <b className="text-ink">#4 on Base</b>, <b className="text-ink">#1 on BNB Chain</b>,{" "}
            <b className="text-ink">#4 on Robinhood Chain</b> and <b className="text-ink">#1 on Arbitrum</b>, with the same
            rules. You launch from your own wallet; Bankr&apos;s contracts create the coin, its Uniswap v4 pool and the fee ledger. This site only builds the transactions
            your wallet signs.
          </p>
        </header>

        <Section id="how" title="How it works">
          <ol className="list-decimal space-y-2 pl-5">
            <li>You fill in a name, ticker, image and links. The details are pinned to IPFS and the link is written into the coin.</li>
            <li>Your browser plans the launch with Bankr&apos;s SDK and mines a salt so the address ends in dead (up to a minute).</li>
            <li>Your wallet signs one transaction. It deploys the coin, opens its pool on Bankr&apos;s hook and locks the liquidity.</li>
            <li>The launch is registered with Bankr&apos;s index, and the coin shows up here and on GeckoTerminal after its first trades.</li>
          </ol>
        </Section>

        <Section id="fees" title="Where fees go">
          <p>Each trade pays the coin&apos;s fee (1%), split like this on coins launched from 3 December 2026 (older coins keep the split they launched with: creator 0.42%, launchpad 0.18%):</p>
          <Table head={["Who", "Share", "Notes"]} rows={FEES} swatches={FEE_SWATCHES} />
          <p className="text-[13px] text-ink-3">On a 1 ETH buy: 0.001 ETH to Bankr (half to holders), 0.0035 to the launchpad, 0.004 to the creator, 0.0005 more to holders, 0.001 to auto-LP. Exact shares per coin are on its page under &ldquo;Where the fee goes&rdquo;.</p>
        </Section>

        <Section id="rules" title="Coin rules">
          <p>Read live from the launchpad when a coin launches; a coin keeps the terms it was born with. All four launchpads use the same rules.</p>
          <Table head={["Rule", "Value"]} rows={RULES} />
        </Section>

        <Section id="pairs" title="Pairs">
          <p>
            On <b className="text-ink">Base</b> you can pair a coin with what Bankr lists there: <b className="text-ink">ETH</b>, <b className="text-ink">USDC</b> and{" "}
            <b className="text-ink">AAPLc</b> (tokenized Apple stock). On <b className="text-ink">BNB Chain</b>: <b className="text-ink">BNB</b>, <b className="text-ink">USDT</b> and{" "}
            <b className="text-ink">USDC</b>. On <b className="text-ink">Robinhood Chain</b>: <b className="text-ink">ETH</b> and <b className="text-ink">USDG</b>. On <b className="text-ink">Arbitrum</b>: <b className="text-ink">ETH</b> and <b className="text-ink">USDC</b>. ETH and BNB pairs are bought and sold with the native coin; other pairs pay with that token through Permit2.
          </p>
          <p>
            Beyond those, the launch form offers a short, curated list of pairs with deep, live liquidity: <b className="text-ink">$BNKR</b> and Coinbase&apos;s tokenized stocks (NVDAc, GOOGLc,
            AMZNc, SNDKc, SPCXc, MSTRc, ANTc, METAc, MSFTc, TSLAc). These are on Base only. Each is checked live and shown only while its liquidity is at least $250k and its 24h volume
            at least $50k; the start is set to $10k at the current price. Bankr doesn&apos;t price these pairs, auto-LP is off and holder rewards are paid in the pair token. Other tokens can&apos;t be picked, to keep scam or taxed tokens out. On NecroLock #4 a $BNKR-paired coin also has Bankr&apos;s own half of its
            cut waived.
          </p>
        </Section>

        <Section id="trading" title="Trading">
          <p>Trades go through Uniswap&apos;s Universal Router straight into the coin&apos;s pool, with a quote from the v4 Quoter and your slippage as the minimum.</p>
          <p>
            A pool opens holding only the coin. The pair currency in it comes from buyers, so if earlier buys were sold back, a sell can fail to quote: the pool simply
            can&apos;t buy the coin back yet.
          </p>
        </Section>

        <Section id="official-token" title="Official token">
          <p>
            {site.name}&apos;s own token is <span className="text-ink">{officialToken.name} (${officialToken.symbol})</span> on Base, launched on {site.name} itself
            (NecroLock #4) under the same rules as every coin here: locked liquidity, the same fees, and an address ending in dead. It is the only token run by{" "}
            {site.name}; anything else using the name is not ours. Trade it on{" "}
            <Link href={`/token/${officialToken.address}`} className="text-brand hover:underline">its coin page</Link> or on Bankr.
          </p>
          <pre className="num overflow-x-auto border border-line bg-panel p-4 text-[12px] text-ink">{officialToken.address}</pre>
          <p className="text-[13px] text-ink-3">
            The earlier ${retiredToken.symbol} (<span className="num break-all">{retiredToken.address}</span>), launched through the Bankr app on 28 November
            2026, has been replaced and is no longer {site.name}&apos;s token.
          </p>
          <p className="text-[13px] text-ink-3">
            <a href={officialToken.bankrUrl} target="_blank" rel="noreferrer noopener" className="text-brand hover:underline">Buy on Bankr</a>
            {" · "}
            <a href={officialToken.gecko} target="_blank" rel="noreferrer noopener" className="text-brand hover:underline">Chart</a>
            {" · "}
            <a href={officialToken.basescan} target="_blank" rel="noreferrer noopener" className="text-brand hover:underline">BaseScan</a>
          </p>
        </Section>

        <Section id="contracts" title="Contracts">
          <Table head={["Contract", "Address"]} rows={CONTRACTS} mono />
        </Section>

        <Section id="skill" title="Bankr skill">
          <p>Agents can launch, trade and claim on {site.name} with the necrolock skill for Bankr:</p>
          <pre className="num overflow-x-auto border border-line bg-panel p-4 text-[12px] text-ink">install the necrolock skill from https://necrolock.fun/skills/necrolock</pre>
          <p className="text-[13px] text-ink-3">Or download it as a zip from necrolock.fun/skills/necrolock.zip. <Link href="/skill" className="text-brand hover:underline">Full guide: install, prompts, scripts →</Link></p>
        </Section>

        <Section id="risks" title="Risks">
          <ul className="list-disc space-y-2 pl-5">
            <li>Coins are extremely risky. Most go to zero.</li>
            <li>Names and tickers are permanent. Anyone can launch anything; check the address before you buy.</li>
            <li>This site has not been audited. Bankr&apos;s contracts are Bankr&apos;s; {site.name} is not operated or endorsed by Bankr.</li>
            <li>Only use money you can afford to lose.</li>
          </ul>
          <Link href="/launch" className="btn btn-primary btn-lg btn-cut mt-4 inline-flex">
            Launch a coin
          </Link>
        </Section>
      </article>
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 space-y-4">
      <h2 className="headline text-[30px] text-ink">{title}</h2>
      {children}
    </section>
  );
}

function Table({ head, rows, mono = false, swatches }: { head: string[]; rows: string[][]; mono?: boolean; swatches?: string[] }) {
  return (
    <div className="scroll-x border border-line">
      <table className="w-full text-[13px]">
        <thead className="bg-panel text-left text-[12px] text-ink-3">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-4 py-2.5 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, row) => (
            <tr key={r[0]} className="border-t border-line">
              {r.map((c, i) => (
                <td key={i} className={`px-4 py-2.5 ${i === 0 ? "font-semibold text-ink" : ""} ${mono && i > 0 ? "num break-all" : ""}`}>
                  {i === 0 && swatches?.[row] ? (
                    <span className="flex items-center gap-2">
                      <span className="size-2.5 shrink-0 rounded-[2px]" style={{ backgroundColor: swatches[row] }} aria-hidden />
                      {c}
                    </span>
                  ) : (
                    c
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
