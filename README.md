<p align="center">
  <img src="web/public/logo.webp" alt="NecroLock logo" width="96" />
</p>

<h1 align="center">NecroLock</h1>

<p align="center"><b>Launch coins on Bankr with liquidity locked forever.</b></p>

<p align="center">
  <a href="https://necrolock.fun">Website</a> ·
  <a href="https://x.com/NecroLockDotFun">X</a> ·
  <a href="https://t.me/necrolockfun">Telegram channel</a> ·
  <a href="https://t.me/necrolockfun_chat">Community chat</a> ·
  <a href="https://t.me/necrolockfun_bot">Telegram bot</a> ·
  <a href="https://necrolock.fun/skill">Bankr skill</a>
</p>

![The NecroLock home page](assets/screenshots/home.webp)

NecroLock is an independent coin launchpad built on [Bankr's Launch SDK](https://docs.bankr.bot/token-launching/launch-sdk). Anyone can launch a coin in one transaction on Base, BNB Chain, Robinhood Chain or Arbitrum. The coin trades from its first block in its own Uniswap v4 pool, its liquidity can never be removed, and its address always ends in `dead`.

> [!WARNING]
> NecroLock is not operated or endorsed by Bankr. Coins are highly risky and can go to zero. This app has not been audited. Trades and launches on a blockchain can't be undone.

## Contents

- [Why NecroLock](#why-necrolock)
- [Networks](#networks)
- [Coin rules](#coin-rules)
- [Fees](#fees)
- [Launch a coin](#launch-a-coin)
- [Trade, track and claim](#trade-track-and-claim)
- [For agents and developers](#for-agents-and-developers)
- [Telegram bot](#telegram-bot)
- [Run the site locally](#run-the-site-locally)
- [Repository layout](#repository-layout)
- [Security](#security)
- [FAQ](#faq)
- [License](#license)

## Why NecroLock

- **Nothing to rug.** The pool's liquidity sits in Bankr's locker. No contract has a function to pull it, not even ours.
- **One transaction.** The coin, its pool and its locked liquidity are created together, from your own wallet.
- **A fair start.** Fixed supply, a fixed starting market cap, no presale and no team allocation.
- **Snipe protection.** A launch fee that starts high and falls to normal within seconds, plus a wallet cap for the first day.
- **Creators keep earning.** The creator gets a share of every trade, for as long as the coin trades.
- **Launch by chatting.** A Bankr agent with the `necrolock` skill launches, trades and claims from plain-language requests.

## Networks

| Network | Chain id | NecroLock pad | Default pair | Other pairs |
| --- | --- | --- | --- | --- |
| Base | 8453 | #4 | ETH | USDC, BNKR and tokenized stocks (AAPLc, NVDAc, TSLAc and others) |
| BNB Chain | 56 | #1 | BNB | USDT, USDC |
| Robinhood Chain | 4663 | #4 | ETH | USDG, ANT |
| Arbitrum | 42161 | #1 | ETH | USDC, WBTC, USD₮0, ARB |

Only these pairs are allowed: curated pairs must have deep, live liquidity. Addresses and the full list are in [`bankr-skill/necrolock/references/constants.md`](bankr-skill/necrolock/references/constants.md).

## Coin rules

Every coin is born with the same rules, enforced by Bankr's contracts:

| Rule | Value |
| --- | --- |
| Supply | 100,000,000,000 tokens |
| Starting market cap | ≈ $10k, fixed |
| Trading fee | 1% |
| Snipe fee at open | 50%, falling to 1% over the first 20 seconds |
| Wallet cap | 2% of supply for the first 24 hours |
| Creator vest | 15% of supply, 30-day cliff, vested over 1 year |
| Liquidity | Locked for good |
| Address | Ends in `dead` |
| Name and ticker | Permanent |

![The launch form with the rules panel](assets/screenshots/launch.webp)

## Fees

Every trade pays the coin's 1% fee. On coins launched since 2026-12-03, it splits like this:

| Share of each trade | Goes to |
| --- | --- |
| 0.40% | The coin's creator |
| 0.35% | The launchpad (NecroLock) |
| 0.10% | Holders (streamed) |
| 0.10% | Auto-LP (added to the locked pool) |
| 0.05% | Bankr |

Older coins keep the split they launched with. A coin's exact split is on chain: read it with `client.launchInfo(token)` from `@bankr/launch-sdk`, or on the coin's page. During the snipe window, the fee above 1% is shared between the creator and the launchpad.

## Launch a coin

**On the website**

1. Open [necrolock.fun/launch](https://necrolock.fun/launch) and connect a wallet.
2. Pick a network and a pair.
3. Fill in the name, ticker and logo. Description, website, X and Telegram links are optional.
4. Optionally make a first buy, then send the one launch transaction.

The coin page is live right away, and the coin is listed on Bankr within a few minutes.

**With a Bankr agent**

Send your Bankr agent this message once:

```
install the necrolock skill from https://necrolock.fun/skills/necrolock
```

Then ask in plain words, for example:

```
launch a coin on necrolock called Grave Digger, ticker DIG, logo https://example.com/dig.png
```

The agent replies with the coin's address and page. Gasless launches are available: NecroLock's own wallet pays the gas, and the coin's fees and creator vest still go to your wallet.

![The Bankr skill page](assets/screenshots/skill.webp)

## Trade, track and claim

- **[Explore](https://necrolock.fun/explore)** lists every NecroLock coin on all four networks. Sort by newest, market cap, volume or 24h move, and filter by network or pair.
- **Coin pages** show the price chart, latest trades, the pool, the fee split and vesting. They have a built-in swap that routes through Uniswap's Universal Router into the coin's pool.
- **[Portfolio](https://necrolock.fun/portfolio)** shows your coins, your launches, and every fee and vest you can claim, each with one transaction.
- **[Activity](https://necrolock.fun/activity)** is a live feed of trades and launches.

![A coin page: chart, trades and swap](assets/screenshots/coin.webp)

![Explore: every NecroLock coin](assets/screenshots/explore.webp)

## For agents and developers

**HTTP API.** Plain `GET` requests that return JSON, with no API key. Each answer has a human summary plus ready transactions for the user's own wallet to send. Nothing here can move funds by itself.

| Endpoint | What it does |
| --- | --- |
| `/api/agent/launch?account=&name=&symbol=` | Builds a launch. Optional: `chain`, `image`, `description`, `website`, `x`, `telegram`, `pair`, `devbuy`, `gasless=1` |
| `/api/agent/coins?q=` | Finds NecroLock coins by name, ticker or address |
| `/api/agent/swap?account=&token=&side=&amount=` | Builds a buy or sell |
| `/api/agent/claim?account=` | Builds creator and launchpad fee claims |
| `/api/agent/holders?account=` | Builds holder reward claims |
| `/api/agent/vesting?account=&token=` | Shows vesting and builds releases |
| `/api/agent/register?tx=` | Lists a sent launch on Bankr with its logo and links |
| `/api/agent/errors` | Every error code with its fix |

All endpoints are on `https://necrolock.fun`. Add `chain=bnb`, `robinhood` or `arbitrum` for the other networks; Base is the default.

**Bankr skill.** The full agent instructions are in [`bankr-skill/necrolock/SKILL.md`](bankr-skill/necrolock/SKILL.md), with references for constants, errors, trading and developers.

**SDK.** NecroLock coins are standard Bankr v4 launches, so `@bankr/launch-sdk` reads and trades them directly. Use launchpad id `4` on Base and Robinhood Chain, and `1` on BNB Chain and Arbitrum.

## Telegram bot

[@necrolockfun_bot](https://t.me/necrolockfun_bot) answers in private chats and in groups:

| Command | What it does |
| --- | --- |
| `/coins` | The newest NecroLock coins on every network |
| `/coin <ticker or address>` | Finds a coin |
| `/launch` | How to launch, on the website or with a Bankr agent |
| `/links` | Website, channel, chat and X |
| `/help` | What the bot does |

New coins are posted to the [channel](https://t.me/necrolockfun) with their logo, network, pair and address.

## Run the site locally

Requires Node.js 24.

```bash
cd web
npm install                  # also patches the SDK's address miner for speed
cp .env.example .env.local   # every value is optional for local dev
npm run dev                  # http://localhost:3000
npm run typecheck
```

The site reads everything from Bankr's contracts and index, so it runs without its own contracts or database. Each variable is explained in [`web/.env.example`](web/.env.example). Without IPFS keys, logo uploads are off and creators paste an image link instead. Without an operator key, gasless launches are off.

## Repository layout

```
web/                  The necrolock.fun site, agent API and Telegram bot (Next.js 16, React 19, wagmi, viem, Tailwind 4)
  src/app/            Pages: home, launch, explore, token, portfolio, activity, skill, docs
  src/app/api/        Agent API, Telegram webhook, RPC proxy, logo and metadata services
  src/lib/            Networks, Bankr SDK clients, swaps, metadata pinning, the bot
  public/skills/      The served copy of the Bankr skill
bankr-skill/necrolock/  The "necrolock" Bankr agent skill (source)
assets/screenshots/   Images used in this README
```

<p align="center"><img src="assets/screenshots/mobile.webp" alt="NecroLock on a phone" width="260" /></p>

## Security

- NecroLock deploys no contracts of its own. Launches, pools, fees, vesting and the liquidity lock are Bankr's contracts.
- The site and API never ask for a private key or seed phrase. Every transaction is built for the user's own wallet to review and send.
- The gasless operator is a separate, fresh wallet that only sends launches. Its key is only stored in the hosting provider's secret settings.
- Found a problem? Contact [@NecroLockDotFun](https://x.com/NecroLockDotFun) on X before disclosing it publicly.

## FAQ

**Can the creator or NecroLock remove the liquidity?** No. It's locked in Bankr's contracts, and no function exists to withdraw it.

**Why does every address end in `dead`?** The launch mines a salt so the address ends in `dead`: an easy way to tell a NecroLock coin.

**Can I change the name, ticker or logo later?** The name and ticker are permanent. The logo and links come from metadata fixed at launch.

**Why doesn't my coin show a logo on bankr.bot yet?** Bankr shows logos for some launchpads through its own backend. The logo always shows on necrolock.fun.

**Is there an official token?** Yes: $NECRO on Base, `0xAE452f9E515921230179A408C166DEDa8322deaD`. Anything else using the name is not ours.

## License

[Business Source License 1.1](LICENSE). You may read, audit, modify and use the code, but not to run a launchpad, launch service or trading interface for others. On 2030-12-05 it becomes available under the MIT License.
