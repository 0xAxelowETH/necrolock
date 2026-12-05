import { createConfig, fallback, http } from "wagmi";
import { baseAccount, injected, walletConnect } from "wagmi/connectors";

import { chain, rpcUrl, walletConnectProjectId } from "./config";
import { NETWORKS } from "./networks";
import { site } from "./site";

// Browser reads go through our /api/rpc proxy first (provider RPC domains can be ISP-blocked), then the chain's
// public RPC. NEXT_PUBLIC_RPC_URL, if still set, is only a last resort.
const baseTransports = fallback(
  [
    ...(typeof window !== "undefined" ? [http(`${window.location.origin}/api/rpc`, { batch: true })] : []),
    http(NETWORKS.base.publicRpc, { batch: true }),
    ...(rpcUrl ? [http(rpcUrl, { batch: true })] : []),
  ],
  { retryCount: 1 },
);
// BNB Chain (launchpad #1): the same proxy with ?chain=bnb, then BNB's public RPC.
const bnbTransports = fallback(
  [
    ...(typeof window !== "undefined" ? [http(`${window.location.origin}/api/rpc?chain=bnb`, { batch: true })] : []),
    http(NETWORKS.bnb.publicRpc, { batch: true }),
  ],
  { retryCount: 1 },
);

// Robinhood Chain: the same proxy with ?chain=robinhood, then its public RPC.
const robinhoodTransports = fallback(
  [
    ...(typeof window !== "undefined" ? [http(`${window.location.origin}/api/rpc?chain=robinhood`, { batch: true })] : []),
    http(NETWORKS.robinhood.publicRpc, { batch: true }),
  ],
  { retryCount: 1 },
);

// Arbitrum: the same proxy with ?chain=arbitrum, then its public RPC.
const arbitrumTransports = fallback(
  [
    ...(typeof window !== "undefined" ? [http(`${window.location.origin}/api/rpc?chain=arbitrum`, { batch: true })] : []),
    http(NETWORKS.arbitrum.publicRpc, { batch: true }),
  ],
  { retryCount: 1 },
);

export const wagmiConfig = createConfig({
  chains: [chain, NETWORKS.bnb.chain, NETWORKS.robinhood.chain, NETWORKS.arbitrum.chain],
  batch: {
    multicall: true,
  },
  connectors: [
    // Browser wallets (MetaMask, Rabby, Coinbase Wallet extension, …) are discovered via EIP-6963.
    injected(),
    // Base Account (smart wallet with passkeys) — the native wallet of the Base app.
    baseAccount({ appName: site.name, appLogoUrl: `${site.url}/logo.png` }),
    // Mobile wallets via QR code, enabled when a Reown/WalletConnect project id is configured.
    ...(walletConnectProjectId
      ? [
          walletConnect({
            projectId: walletConnectProjectId,
            showQrModal: true,
            metadata: {
              name: site.name,
              description: site.description,
              url: site.url,
              icons: [`${site.url}/logo.png`],
            },
          }),
        ]
      : []),
  ],
  transports: { [chain.id]: baseTransports, [NETWORKS.bnb.chain.id]: bnbTransports, [NETWORKS.robinhood.chain.id]: robinhoodTransports, [NETWORKS.arbitrum.chain.id]: arbitrumTransports },
  ssr: true,
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}
