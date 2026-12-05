import Link from "next/link";

import { BaseLogo, BrandLogo, ChainLogo, TelegramLogo, UniswapLogo, XLogo } from "@/components/brand-icons";
import { LogoMark } from "@/components/logo";
import { officialToken, site } from "@/lib/site";

const PRODUCT: [string, string][] = [
  ["/explore", "Explore"],
  ["/activity", "Live activity"],
  ["/launch", "Launch a coin"],
  ["/portfolio", "Portfolio & fees"],
];
const LEARN: [string, string][] = [
  ["/skill", "Bankr skill for agents"],
  ["/docs", "Docs"],
  ["/terms", "Terms of Use"],
];

export function SiteFooter() {
  return (
    <footer className="mt-16 overflow-hidden border-t border-line">
      <div className="mx-auto grid max-w-[1280px] grid-cols-2 gap-10 px-4 pt-12 pb-10 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="col-span-2 lg:col-span-1">
          <div className="flex items-center gap-2.5">
            <LogoMark size={36} />
            <span className="headline text-[26px]">{site.name}</span>
          </div>
          <p className="mt-4 max-w-sm text-[13px] leading-relaxed text-ink-2">
            NecroLock #4 on Base, NecroLock #1 on BNB Chain, NecroLock #4 on Robinhood Chain and NecroLock #1 on Arbitrum, launchpads on Bankr&apos;s Launch SDK. Coins launch from your own wallet into a Uniswap v4 pool whose liquidity can never be removed.
          </p>
          <p className="mt-5 text-[13px] text-ink-2">
            Official token:{" "}
            <Link href="/#necro" className="font-semibold text-brand-ink hover:underline">
              ${officialToken.symbol}
            </Link>
            <span className="num mt-1 block text-[11px] break-all text-ink-3">{officialToken.address}</span>
          </p>
        </div>
        <FooterList title="Product" items={PRODUCT} />
        <FooterList title="Learn" items={LEARN} />
        <div className="col-span-2 text-[13px] lg:col-span-1">
          <p className="eyebrow">Built on</p>
          <ul className="mt-4 space-y-2.5 text-ink-2">
            <li>
              <a href="https://docs.bankr.bot/token-launching/launch-sdk/overview" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:text-ink">
                <BrandLogo name="bankr" size={18} tile /> Bankr Launch SDK
              </a>
            </li>
            <li>
              <a href="https://docs.uniswap.org/contracts/v4/overview" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:text-ink">
                <UniswapLogo size={18} tile /> Uniswap v4
              </a>
            </li>
            <li>
              <a href="https://base.org" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:text-ink">
                <BaseLogo size={18} tile /> Base
              </a>
            </li>
            <li>
              <a href="https://www.bnbchain.org" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:text-ink">
                <ChainLogo chainId={56} size={18} tile /> BNB Chain
              </a>
            </li>
            <li>
              <a href="https://robinhood.com/us/en/chain/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:text-ink">
                <ChainLogo chainId={4663} size={18} tile /> Robinhood Chain
              </a>
            </li>
            <li>
              <a href="https://arbitrum.io" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:text-ink">
                <ChainLogo chainId={42161} size={18} tile /> Arbitrum
              </a>
            </li>
          </ul>
          {site.socials.x && (
            <a href={site.socials.x} target="_blank" rel="noreferrer" className="mt-6 inline-flex items-center gap-2 text-ink-2 hover:text-ink">
              <span className="grid size-8 place-items-center border border-line text-ink">
                <XLogo size={13} />
              </span>
              @{site.socials.x.split("/").pop()}
            </a>
          )}
          {site.socials.telegram && (
            <a href={site.socials.telegram} target="_blank" rel="noreferrer" className="mt-3 flex w-fit items-center gap-2 text-ink-2 hover:text-ink">
              <span className="grid size-8 place-items-center border border-line text-ink">
                <TelegramLogo size={14} />
              </span>
              Telegram
            </a>
          )}
        </div>
      </div>

      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t border-line px-4 py-5 text-[11px] leading-relaxed text-ink-3">
        <p className="max-w-[100ch]">
          {site.name} is an independent launchpad built on Bankr&apos;s public contracts; it is not operated or endorsed by Bankr. Coins are highly risky and can go to zero. This app
          has not been audited.
        </p>
        <p className="shrink-0">Base #4 · BNB Chain #1 · Robinhood Chain #4 · Arbitrum #1</p>
      </div>

      {/* The sign-off: the name, outlined and sinking out of view like a stone into the ground. */}
      <p
        aria-hidden="true"
        className="headline pointer-events-none -mb-[0.28em] text-center text-[clamp(72px,18vw,280px)] leading-none text-transparent select-none [-webkit-text-stroke:1px_var(--color-line-strong)] [mask-image:linear-gradient(to_bottom,black_30%,transparent_95%)]"
      >
        {site.name}
      </p>
    </footer>
  );
}

function FooterList({ title, items }: { title: string; items: [string, string][] }) {
  return (
    <div className="text-[13px]">
      <p className="eyebrow">{title}</p>
      <ul className="mt-4 space-y-2.5 text-ink-2">
        {items.map(([href, label]) => (
          <li key={href}>
            <Link href={href} className="hover:text-ink">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
