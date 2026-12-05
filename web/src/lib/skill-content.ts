import { Coins, Gift, Lock, Rocket, Search, Wallet, type LucideIcon } from "lucide-react";

/** What the /skill page shows: the install lines, the example chats and the developer scripts. */

export const SKILL_INSTALL = "install the necrolock skill from https://necrolock.fun/skills/necrolock";
export const SKILL_ZIP = "https://necrolock.fun/skills/necrolock.zip";
export const SKILL_CURL = `curl -L ${SKILL_ZIP} -o necrolock.zip && unzip necrolock.zip -d .claude/skills/`;

export type ChatLine = { who: "you" | "agent"; text: string };
export type Chat = { id: string; icon: LucideIcon; title: string; note?: string; lines: ChatLine[] };

export const SKILL_CHATS: Chat[] = [
  {
    id: "launch",
    icon: Rocket,
    title: "Launch a coin",
    note: "One message is enough: the agent launches right away and replies once the coin is live (it can take a few minutes). Use a direct image link; the logo is copied to IPFS.",
    lines: [
      { who: "you", text: 'launch a coin on necrolock called Grave Digger, ticker DIG, logo https://example.com/dig.png, description "shovel ready", pair ETH' },
      {
        who: "agent",
        text: "$DIG is live on Necrolock (Base)\nGrave Digger ($DIG), paired with ETH\nCA: 0x7A3f…c4C9dEaD\nSupply 100B, start ≈ $10k, LP locked forever\nFee 1%, creator gets 0.4% of every trade\nnecrolock.fun/token/0x7A3f…c4C9dEaD",
      },
    ],
  },
  {
    id: "launch-devbuy",
    icon: Rocket,
    title: "Launch with a first buy",
    note: "A first buy spends your ETH (or BNB), so the agent asks first. Native pair only, up to 2% of supply.",
    lines: [
      { who: "you", text: "launch Grave Digger, ticker DIG, logo https://example.com/dig.png, dev buy 0.001 ETH" },
      {
        who: "agent",
        text: "Launch Grave Digger ($DIG) on Necrolock (Base), paired with ETH, with a 0.001 ETH first buy.\nAddress: 0x7A3f…c4C9dEaD. Start market cap ≈ $10k. Sends 0.001 ETH plus gas.\nLaunch it? (yes/no)",
      },
      { who: "you", text: "yes" },
      {
        who: "agent",
        text: "$DIG is live on Necrolock (Base)\nGrave Digger ($DIG), paired with ETH\nCA: 0x7A3f…c4C9dEaD\nSupply 100B, start ≈ $10k, LP locked forever\nFee 1%, creator gets 0.4% of every trade\nnecrolock.fun/token/0x7A3f…c4C9dEaD",
      },
    ],
  },
  {
    id: "launch-bnb",
    icon: Rocket,
    title: "Launch on BNB Chain",
    note: "Say BNB Chain (or BSC). Pairs there: BNB (default), USDT, USDC. Gas is paid in BNB.",
    lines: [
      { who: "you", text: "launch Night Shift, ticker NIGHT, logo https://example.com/night.png, on BNB Chain" },
      {
        who: "agent",
        text: "$NIGHT is live on Necrolock (BNB Chain)\nNight Shift ($NIGHT), paired with BNB\nCA: 0x91c2…7e4bdEaD\nSupply 100B, start ≈ $10k, LP locked forever\nFee 1%, creator gets 0.4% of every trade\nnecrolock.fun/token/0x91c2…7e4bdEaD?chain=bnb",
      },
    ],
  },
  {
    id: "launch-usdc",
    icon: Rocket,
    title: "Launch on USDC or AAPLc",
    note: "A first buy at launch is only available on the ETH (or BNB) pair.",
    lines: [
      { who: "you", text: "launch PUMPKIN, ticker PUMP, logo ipfs://bafy…, paired with USDC" },
      {
        who: "agent",
        text: "$PUMP is live on Necrolock (Base)\nPUMPKIN ($PUMP), paired with USDC\nCA: 0x2b8e…f05adEaD\nSupply 100B, start ≈ $10k, LP locked forever\nFee 1%, creator gets 0.4% of every trade\nnecrolock.fun/token/0x2b8e…f05adEaD",
      },
    ],
  },
  {
    id: "launch-custom",
    icon: Rocket,
    title: "Launch on $BNKR or a stock",
    note: "Only curated pairs with deep live liquidity: $BNKR, NVDAc, GOOGLc, AMZNc, SNDKc, SPCXc, MSTRc, ANTc, METAc, MSFTc, TSLAc. Other tokens are refused. The start is ~$10k at the pair's live price; holder rewards come in that token.",
    lines: [
      { who: "you", text: "launch MOON, ticker MOON, logo https://example.com/moon.png, paired with BNKR" },
      {
        who: "agent",
        text: "$MOON is live on Necrolock (Base)\nMOON ($MOON), paired with BNKR\nCA: 0x5e07…a913dEaD\nSupply 100B, start ≈ $10k, LP locked forever\nFee 1%, creator gets 0.4% of every trade\nnecrolock.fun/token/0x5e07…a913dEaD",
      },
    ],
  },
  {
    id: "buy",
    icon: Coins,
    title: "Buy",
    lines: [
      { who: "you", text: "buy 0.005 ETH of $DEAD on necrolock" },
      { who: "agent", text: "$DEAD at 0x5fD6…4cdEaD: 0.005 ETH gets ~84M DEAD (minimum ~82M at 3% slippage). Buy? (yes/no)" },
    ],
  },
  {
    id: "sell",
    icon: Coins,
    title: "Sell",
    note: "If the pool holds too little ETH to buy your coins back, the agent tells you instead of selling at any price.",
    lines: [
      { who: "you", text: "sell half my $DEAD" },
      { who: "agent", text: "You hold 84M DEAD. Selling 42M gets ~0.0024 ETH (minimum ~0.0023). Sell? (yes/no)" },
    ],
  },
  {
    id: "claim",
    icon: Wallet,
    title: "Claim creator fees",
    lines: [
      { who: "you", text: "how much can I claim on necrolock? claim it" },
      { who: "agent", text: "0.000014 WETH from your coins' trading fees, in 1 transaction. Claim? (yes/no)" },
    ],
  },
  {
    id: "holders",
    icon: Gift,
    title: "Claim holder rewards",
    lines: [
      { who: "you", text: "claim my necrolock holder rewards" },
      { who: "agent", text: "$DEAD: 1,250 DEAD + 0.00002 WETH earned for holding. Claim? (yes/no)" },
    ],
  },
  {
    id: "vesting",
    icon: Lock,
    title: "Release your vest",
    lines: [
      { who: "you", text: "release my vested DIG" },
      { who: "agent", text: "Nothing unlocked yet: your 15B DIG vest has a 30-day cliff that ends 2026-12-25, then unlocks over a year." },
    ],
  },
  {
    id: "lookup",
    icon: Search,
    title: "Look things up",
    lines: [
      { who: "you", text: "show me the newest coins on necrolock" },
      { who: "agent", text: "1. $DEAD (dead) · 0x5fD6…4cdEaD · pair ETH · mcap $9.9k\n2. $NIGHT (BNB Chain) · 0x91c2…7e4bdEaD · pair BNB · mcap $9.8k" },
    ],
  },
];

export const SKILL_SCRIPTS: [string, string][] = [
  ["metadata.ts", "Pin name, ticker, logo, description and links; prints METADATA_URI"],
  ["doctor.ts", "Health check: network, RPC, Necrolock API, Bankr's factory, wallet gas. Run it first when something hangs"],
  ["launch.ts", "Pin the logo, mine the …dead address, print the launch transaction; QUOTE= for other pairs"],
  ["find.ts", "Find coins by name, ticker or address"],
  ["swap.ts", "Quote, then print approvals (if needed) and the buy or sell"],
  ["claim.ts", "Show creator and launchpad fees, print the claim"],
  ["holders.ts", "Show holder rewards, print the claim"],
  ["vesting.ts", "Show vesting, print the release of what has unlocked"],
  ["status.ts", "Pad rules, pairs and newest coins"],
];
