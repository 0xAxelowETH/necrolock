import type { Metadata } from "next";

import { site } from "@/lib/site";
import { TERMS_VERSION } from "@/lib/terms";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: `Terms of Use and Risk Disclosure for ${site.name}.`,
};

const SECTIONS: { id: string; title: string; body: string[] }[] = [
  {
    id: "about",
    title: "1. What this site is",
    body: [
      `${site.name} is a website that helps you build blockchain transactions for four launchpads on Bankr's Launch SDK: #4 on the Base network, #1 on BNB Chain, #4 on Robinhood Chain and #1 on Arbitrum. Coins, pools, fees and vesting are handled by Bankr's public smart contracts and Uniswap v4, not by ${site.name}.`,
      `${site.name} is independent. It is not operated, endorsed or audited by Bankr, Uniswap, Coinbase, Base, BNB Chain, Robinhood or Arbitrum.`,
      "The site never holds your funds or your private keys. Every transaction is signed by you, in your own wallet.",
    ],
  },
  {
    id: "eligibility",
    title: "2. Who may use it",
    body: [
      "You must be at least 18 years old and able to enter a binding agreement.",
      "You may not use the site if you are located in, a resident of, or acting for anyone in a country or region under comprehensive sanctions, or where using this kind of service is prohibited. You are responsible for knowing and following the laws that apply to you.",
    ],
  },
  {
    id: "risks",
    title: "3. Risk disclosure",
    body: [
      "Coins launched here are highly speculative and can lose all of their value. Most do. Never use money you cannot afford to lose.",
      "Blockchain transactions are final. Launches, trades and claims cannot be reversed, refunded or cancelled once confirmed.",
      "A coin's name, ticker and image are chosen by whoever launched it. Anyone can launch anything; a coin's name does not mean any company, person or project is involved. Always check the contract address.",
      "Prices can move sharply, pools can lack liquidity to buy coins back, and trades can fail or fill at worse prices within your slippage setting.",
      "Smart contracts, wallets, RPC providers, data providers (such as Bankr's index and GeckoTerminal) and this site can contain bugs, be attacked or be unavailable. This site has not been audited.",
      "Nothing on this site is financial, investment, legal or tax advice.",
    ],
  },
  {
    id: "launching",
    title: "4. Launching coins",
    body: [
      "If you launch a coin, you are solely responsible for its name, ticker, image, description, links and anything you say about it.",
      "You may not launch coins that impersonate real companies, people or projects (including Bankr), infringe anyone's rights, promote illegal activity, or are designed to mislead buyers.",
      `${site.name} may hide coins from this site's listings at its discretion. Hiding a coin here does not stop it from existing or trading on the blockchain.`,
    ],
  },
  {
    id: "conduct",
    title: "5. Prohibited use",
    body: [
      "Do not use the site for market manipulation (including wash trading or fake volume), fraud, money laundering, sanctions evasion or any other illegal activity.",
      "Do not attack, overload, scrape at harmful rates or interfere with the site or the services it relies on.",
    ],
  },
  {
    id: "fees",
    title: "6. Fees",
    body: [
      "Launching costs network gas only. Each trade pays the coin's fee, split on-chain between Bankr, NecroLock #4 and NecroLock #1 (the launchpads operated by the Necrolock team), the coin's creator, its holders and locked liquidity, as shown on each coin's page.",
      "You pay all network fees and are responsible for any taxes on your activity.",
    ],
  },
  {
    id: "liability",
    title: "7. No warranty, limited liability",
    body: [
      'The site is provided "as is" and "as available", without warranties of any kind.',
      `To the fullest extent allowed by law, ${site.name} and its team are not liable for any loss of funds, profits or data, or any indirect or consequential damages, arising from your use of the site, the blockchain, smart contracts or any coin.`,
    ],
  },
  {
    id: "changes",
    title: "8. Changes",
    body: [
      "These terms can change. When they do, the version date below changes and you will be asked to agree again before using the site.",
      "If you do not agree, do not use the site.",
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <p className="eyebrow">Legal</p>
      <h1 className="headline mt-2 text-[40px] sm:text-[52px]">Terms of Use</h1>
      <p className="mt-3 text-[13px] text-ink-3">Version {TERMS_VERSION}. By using {site.name} you agree to these terms.</p>

      <nav className="mt-6 flex flex-wrap gap-2 text-[12px]" aria-label="Sections">
        {SECTIONS.map((s) => (
          <a key={s.id} href={`#${s.id}`} className="border border-line px-2.5 py-1 text-ink-3 hover:border-brand hover:text-ink">
            {s.title.replace(/^\d+\.\s/, "")}
          </a>
        ))}
      </nav>

      <div className="mt-10 space-y-10 text-[14px] leading-relaxed text-ink-2">
        {SECTIONS.map((s) => (
          <section key={s.id} id={s.id} className="scroll-mt-24">
            <h2 className={`headline text-[26px] ${s.id === "risks" ? "text-down" : "text-ink"}`}>{s.title}</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              {s.body.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
