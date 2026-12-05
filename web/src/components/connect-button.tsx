"use client";

import { Check, ChevronDown, Copy, ExternalLink, Loader2, LogOut, Wallet } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Connector } from "wagmi";
import { useBalance, useConnect, useConnection, useConnectors, useDisconnect, useSwitchChain } from "wagmi";

import { chain, chainLabel, explorerAddress, isMainnet } from "@/lib/config";
import { netOfChainId, NETWORKS } from "@/lib/networks";
import { humanizeError } from "@/lib/errors";
import { formatEth, shortAddress } from "@/lib/format";
import { ChainLogo, NativeLogo, WalletLogo } from "./brand-icons";
import { Modal } from "./modal";

export function ConnectButton({ className = "", label = "Connect", variant = "primary" }: { className?: string; label?: string; variant?: "primary" | "ghost" }) {
  const { address, isConnected, chainId } = useConnection();
  const [open, setOpen] = useState(false);

  if (isConnected && address) {
    // Base and BNB Chain both work; pages switch the wallet to the coin's network when it sends.
    if (!netOfChainId(chainId)) return <SwitchNetworkButton className={className} />;
    return <AccountMenu address={address} />;
  }

  return (
    <>
      <button type="button" className={`btn ${variant === "ghost" ? "btn-ghost" : "btn-primary"} ${className}`} onClick={() => setOpen(true)}>
        <Wallet className="size-4" />
        {label}
      </button>
      {open && <WalletModal onClose={() => setOpen(false)} />}
    </>
  );
}

function SwitchNetworkButton({ className }: { className: string }) {
  const { mutate, isPending } = useSwitchChain();
  return (
    <button type="button" className={`btn btn-ghost !border-amber/50 text-amber ${className}`} onClick={() => mutate({ chainId: chain.id })}>
      {isPending ? <Loader2 className="size-4 animate-spin" /> : <ChainLogo chainId={chain.id} size={16} />}
      <span className="hidden sm:inline">Switch to</span> {chainLabel}
    </button>
  );
}

function useOrderedConnectors(): readonly Connector[] {
  const connectors = useConnectors();
  const discovered = connectors.filter((c) => c.type === "injected" && c.id !== "injected");
  const hasWindowProvider = typeof window !== "undefined" && "ethereum" in window;
  const generic = discovered.length === 0 && hasWindowProvider ? connectors.filter((c) => c.id === "injected") : [];
  return [...discovered, ...generic, ...connectors.filter((c) => c.type !== "injected")];
}

const CONNECTOR_COPY: Record<string, { name: string; hint: string }> = {
  baseAccount: { name: "Base Account", hint: "Smart wallet with a passkey, no extension needed" },
  walletConnect: { name: "WalletConnect", hint: "Scan a QR code with a mobile wallet" },
  injected: { name: "Browser wallet", hint: "The wallet installed in this browser" },
};

function ConnectorIcon({ connector }: { connector: Connector }) {
  if (connector.icon) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={connector.icon} alt="" className="size-8 rounded" />;
  }
  if (connector.id === "baseAccount" || connector.id === "walletConnect") {
    return (
      <span className="grid size-8 place-items-center overflow-hidden rounded bg-panel-3">
        <WalletLogo wallet={connector.id === "baseAccount" ? "base" : "walletconnect"} size={22} />
      </span>
    );
  }
  return (
    <span className="grid size-8 place-items-center rounded bg-panel-3">
      <Wallet className="size-4 text-ink-2" />
    </span>
  );
}

/** Official download pages, shown when the browser has no wallet extension. */
const GET_A_WALLET = [
  { wallet: "metamask", name: "MetaMask", href: "https://metamask.io/download/" },
  { wallet: "coinbase", name: "Coinbase Wallet", href: "https://www.coinbase.com/wallet/downloads" },
  { wallet: "rabby", name: "Rabby", href: "https://rabby.io/" },
] as const;

function WalletModal({ onClose }: { onClose: () => void }) {
  const connectors = useOrderedConnectors();
  const hasBrowserWallet = connectors.some((c) => c.type === "injected");
  const { mutate, isPending, variables, error, reset } = useConnect();

  return (
    <Modal
      title="Connect a wallet"
      size="sm"
      onClose={onClose}
      description={
        <span className="inline-flex items-center gap-1.5">
          Trade and launch on <ChainLogo chainId={chain.id} size={13} /> {chainLabel}, <ChainLogo chainId={56} size={13} /> BNB Chain, <ChainLogo chainId={4663} size={13} /> Robinhood Chain and <ChainLogo chainId={42161} size={13} /> Arbitrum
        </span>
      }
    >
      <div className="p-3">
        <ul className="space-y-1.5">
          {connectors.map((connector) => {
            const copy = CONNECTOR_COPY[connector.id];
            const busy = isPending && variables?.connector && "id" in variables.connector && variables.connector.id === connector.id;
            return (
              <li key={connector.uid}>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    reset();
                    mutate({ connector, chainId: chain.id }, { onSuccess: onClose });
                  }}
                  className="flex min-h-12 w-full min-w-0 items-center gap-3 rounded border border-line bg-panel-2 px-3 py-2 text-left hover:border-line-strong hover:bg-panel-3 disabled:opacity-60"
                >
                  <ConnectorIcon connector={connector} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium">{copy?.name ?? connector.name}</span>
                    {copy && <span className="block truncate text-[12px] text-ink-3">{copy.hint}</span>}
                  </span>
                  {busy && <Loader2 className="size-4 shrink-0 animate-spin text-brand-ink" />}
                </button>
              </li>
            );
          })}
        </ul>

        {!hasBrowserWallet && (
          <div className="mt-3 rounded border border-line p-3">
            <p className="text-[12px] text-ink-3">No browser wallet found. Get one:</p>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {GET_A_WALLET.map((w) => (
                <a
                  key={w.wallet}
                  href={w.href}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-w-0 flex-col items-center gap-1 rounded border border-line bg-panel-2 px-1 py-2 text-center text-[11px] text-ink-2 hover:text-ink"
                >
                  <WalletLogo wallet={w.wallet} size={22} />
                  <span className="w-full truncate">{w.name}</span>
                </a>
              ))}
            </div>
          </div>
        )}

        {error && <p className="mt-3 rounded bg-down/10 px-3 py-2 text-[13px] text-down">{humanizeError(error)}</p>}
        <p className="mt-3 text-[12px] leading-relaxed text-ink-3">
          {isMainnet ? "" : `${chainLabel} uses test ETH with no real value. `}New tokens are highly speculative; only use funds you can afford to
          lose. This app has not been audited.
        </p>
      </div>
    </Modal>
  );
}

function AccountMenu({ address }: { address: `0x${string}` }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { mutate: disconnect } = useDisconnect();
  const { chainId: walletChain } = useConnection();
  const net = NETWORKS[netOfChainId(walletChain) ?? "base"];
  const { data: balance } = useBalance({ address, chainId: net.chain.id, query: { refetchInterval: 15_000 } });

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const explorer = explorerAddress(address);
  const item = "flex min-h-10 w-full items-center gap-2.5 rounded px-2.5 py-2 text-[13px] text-ink-2 hover:bg-panel-3 hover:text-ink";

  return (
    <div className="relative" ref={ref}>
      <button type="button" className="btn btn-ghost btn-sm !gap-2 !px-2" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="true">
        <AddressAvatar address={address} size={18} />
        <span className="num hidden sm:inline">{shortAddress(address)}</span>
        {balance && (
          <span className="num hidden items-center gap-1 text-ink-3 xl:inline-flex">
            <NativeLogo chainId={net.chain.id} size={12} /> {formatEth(balance.value)}
          </span>
        )}
        <ChevronDown className="size-3.5 text-ink-3" />
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-1 w-64 animate-pop-in rounded-[6px] border border-line-strong bg-panel-2 p-1 shadow-[0_16px_40px_-12px_rgb(0_0_0/0.85)]">
          <div className="px-2.5 py-2">
            <p className="flex items-center gap-1.5 text-[12px] text-ink-3">
              <ChainLogo chainId={net.chain.id} size={12} /> {net.key === "base" ? chainLabel : net.name}
            </p>
            <p className="num mt-0.5 text-[13px]">{shortAddress(address, 6)}</p>
            {balance && (
              <p className="num flex items-center gap-1.5 text-[13px] text-ink-2">
                <NativeLogo chainId={net.chain.id} size={13} /> {formatEth(balance.value)} {net.native.symbol}
              </p>
            )}
          </div>
          <div className="my-1 h-px bg-line" />
          <Link href="/profile" className={item} onClick={() => setOpen(false)}>
            <Wallet className="size-4" /> Portfolio
          </Link>
          <button
            type="button"
            className={item}
            onClick={() => {
              void navigator.clipboard?.writeText(address);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? <Check className="size-4 text-up" /> : <Copy className="size-4" />}
            {copied ? "Copied" : "Copy address"}
          </button>
          {explorer && (
            <a href={explorer} target="_blank" rel="noreferrer" className={item}>
              <ExternalLink className="size-4" /> View on explorer
            </a>
          )}
          <button type="button" className={item} onClick={() => disconnect()}>
            <LogOut className="size-4" /> Disconnect
          </button>
        </div>
      )}
    </div>
  );
}

export function AddressAvatar({ address, size = 20 }: { address: string; size?: number }) {
  const hue = parseInt(address.slice(2, 8), 16) % 360;
  return (
    <span
      aria-hidden="true"
      className="inline-block shrink-0 rounded-[3px]"
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, hsl(${hue} 60% 55%), hsl(${(hue + 90) % 360} 55% 35%))`,
      }}
    />
  );
}
