# NecroLock web app

The [necrolock.fun](https://necrolock.fun) site and agent API: Next.js 16, React 19, wagmi 3, viem, Tailwind 4 and `@bankr/launch-sdk`. Overview: see [`../README.md`](../README.md).

```bash
npm install                  # also runs scripts/patch-launch-sdk.mjs (faster salt mining)
cp .env.example .env.local   # every value is optional for local dev
npm run dev                  # http://localhost:3000
npm run typecheck
```

| Path | What it is |
| --- | --- |
| `src/app/page.tsx` | Home: newest coins, live activity, the $NECRO token |
| `src/app/launch` | Launch a coin on any network |
| `src/app/explore` | All NecroLock coins |
| `src/app/token/[address]` | Coin page: trade, chart, fees, vesting (`?chain=bnb`, `robinhood`, `arbitrum`) |
| `src/app/portfolio` | Holdings, launched coins, fee claims |
| `src/app/api/agent/[action]` | HTTP API for agents: `launch`, `coins`, `swap`, `claim`, `vesting`, `register` |
| `src/app/api/telegram` | Telegram bot webhook |
| `src/lib/networks.ts` | Networks, pad ids and contract addresses |
| `src/lib/bankr.ts` | Bankr SDK clients, quotes, swaps, featured pairs |
| `src/lib/site.ts` | Brand name, socials and the official token |
