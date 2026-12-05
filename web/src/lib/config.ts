import { type Chain } from "viem";
import { base, baseSepolia, hardhat } from "viem/chains";

const SUPPORTED_CHAINS: Record<number, Chain> = {
  [base.id]: base,
  [baseSepolia.id]: baseSepolia,
  [hardhat.id]: hardhat,
};

/** Target chain. Necrolock runs on Bankr's Launch SDK, which is Base mainnet only, so Base is the default. */
export const chain: Chain = SUPPORTED_CHAINS[Number(process.env.NEXT_PUBLIC_CHAIN_ID)] ?? base;
export const isMainnet = chain.id === base.id;
export const chainLabel = isMainnet ? "Base" : chain.id === baseSepolia.id ? "Base Sepolia" : "Local chain";

export const rpcUrl = process.env.NEXT_PUBLIC_RPC_URL || undefined;
export const walletConnectProjectId = process.env.NEXT_PUBLIC_WC_PROJECT_ID || "";
// Filebase's public gateway answers in ~0.5 s; Pinata's takes 4–8 s and ipfs.io/dweb.link now refuse non-browser use.
export const ipfsGateway = (process.env.NEXT_PUBLIC_IPFS_GATEWAY || "https://ipfs.filebase.io/ipfs/").replace(/\/?$/, "/");

/** Our own test launches (Base pad #4, BNB pad #1, Robinhood pad #4, Arbitrum pad #1): kept off every list. They still exist and trade on-chain. */
const TEST_TOKENS = [
  "0x6762ab63c2a6cd848acd38584b6b5c9818fedead", // SPEED, Base
  "0x528bf165ad946d2644993960d511cc8ac89edead", // NMETA, Base (metadata test for Bankr's index, 2026-12-04)
  "0x1c461b66040a5dd0939efe595f3e2b3017b9dead", // NREG, Base (index registration test, 2026-12-04)
  "0x3148d40db1702427780a5d299869f7fafa14dead", // NWEBP, Base (WebP logo index test, 2026-12-04)
  "0xc770fad629cba23984a476d8bbc4382be2bbdead", // NCASE, Base (lowercase initial_deployer index test, 2026-12-04)
  "0xdb3fd0404977e9fa797aaf12008fa4bead12dead", // PUMP (Pumpkin), Base, hidden on request 2026-12-04
  "0xabb7fe06f1590e9d3bc1a01fde7c49bbbab2dead", // PUMP (Pumpkin), Base, hidden on request 2026-12-04
  "0x345cf613a6841a35cb5e1585fb9609017a20dead", // #4, Base
  "0xea4a6a6b8a802edacbb95bde94150c5c5687dead", // #4 (duplicate), Base
  "0x939e05d51fc836778f670a8aa9c66b70c250dead", // TEST2, Base
  "0x002773caca9f6d9c0672eac112ce0c7df54edead", // BANKR4, Base
  "0x9d2294b84df399127c3cb40c2bac33a8f2eddead", // TEST, Base
  "0x5fd61cb2f642cf5673f95599427daa7b914cdead", // DEAD, Base
  "0x4c291e117784ce3ed34a18adf9f04a7048b6b0dc", // SDK, Base
  "0xc25169e3ada84e2976aaf413538c221c5a49dead", // BSTEST, BNB
  "0x970862bf2a47a3733a7d39fce0dc849bf5eddead", // SKCHK (skill check), Base
  "0xa539fe462d6f02cc47de25887308225a5e6edead", // SKCHKX (Skill Check X), Base, hidden 2026-12-05
  "0xf6fac192770af88eeded6cf52c6a450d8fabdead", // NTGAS (NecroTest Gasless), Robinhood, hidden 2026-12-05
  "0x637ceb0488f3263581f866e528d29955fb70dead", // NTEST (NecroTest RH), Robinhood
  "0xb00d378fb68fba04aa9d0e30e5cc5b99fce2dead", // NTARB (NecroTest ARB), Arbitrum
  "0x6985d94bcf32659e700b9bd8102340d59603dead", // BARB, Arbitrum: launched with a leftover "do not buy" description, relaunched (2026-12-04)
  "0x5a29a3e45cceb679877fe318251da1932420dead", // BARB, Arbitrum: duplicate of the above, same wrong description
];

/** Coins hidden from listings: our test launches plus any the operator moderates (comma separated env). */
export const hiddenTokens = new Set([
  ...TEST_TOKENS,
  ...(process.env.NEXT_PUBLIC_HIDDEN_TOKENS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
]);

const explorer = chain.blockExplorers?.default.url;
export const explorerTx = (hash: string) => (explorer ? `${explorer}/tx/${hash}` : undefined);
export const explorerAddress = (address: string) => (explorer ? `${explorer}/address/${address}` : undefined);
