"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import type { Hash, TransactionReceipt } from "viem";
import { useConnection, useSwitchChain } from "wagmi";

import { useToast } from "@/components/toast";
import { publicClientOf } from "./bankr";
import { explorerTxUrl, NETWORKS, type Net } from "./networks";
import { humanizeError } from "./errors";

/**
 * Runs a wallet transaction end to end: switches to the right chain, waits for the receipt,
 * reports progress with toasts and refreshes on-chain data afterwards.
 *
 * Once the wallet returns a hash the transaction is out of our hands: if waiting for the receipt
 * fails (RPC error, timeout, tab asleep) it may still confirm, so that case is reported as
 * "status unknown" with an explorer link, never as failed.
 *
 * Resolves to the receipt, or `undefined` when it did not confirm (already reported).
 */
export function useTx(net: Net = "base") {
  const target = NETWORKS[net].chain.id;
  const publicClient = publicClientOf(net);
  const { chainId } = useConnection();
  const { mutateAsync: switchChain } = useSwitchChain();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [pending, setPending] = useState(false);

  const run = useCallback(
    async (
      label: string,
      write: () => Promise<Hash>,
      opts: { landed?: () => Promise<boolean> } = {},
    ): Promise<TransactionReceipt | "landed" | undefined> => {
      setPending(true);
      const id = toast.show({ kind: "pending", title: label, description: "Confirm in your wallet…" });
      let hash: Hash | undefined;
      try {
        if (chainId !== target) await switchChain({ chainId: target });
        hash = await write();
      } catch (error) {
        toast.update(id, { kind: "error", title: `${label}: not sent`, description: humanizeError(error) });
        setPending(false);
        return undefined;
      }
      const href = explorerTxUrl(net, hash);
      toast.update(id, { kind: "pending", title: label, description: "Sent. Waiting for confirmation…", href });
      try {
        // `landed` catches a replacement: the wallet's own "Speed up" (OKX does this when its first gas limit is over
        // the chain's cap) sends a new hash we never see, so we also watch for the result itself.
        let stop = false;
        const watchLanded = opts.landed
          ? (async () => {
              const check = opts.landed!;
              while (!stop) {
                await new Promise((r) => setTimeout(r, 3000));
                if (!stop && (await check().catch(() => false))) return "landed" as const;
              }
              return new Promise<never>(() => undefined);
            })()
          : new Promise<never>(() => undefined);
        const receipt = await Promise.race([publicClient.waitForTransactionReceipt({ hash, timeout: 600_000 }), watchLanded]).finally(() => {
          stop = true;
        });
        if (receipt === "landed") {
          toast.update(id, { kind: "success", title: `${label}: confirmed` });
          await queryClient.invalidateQueries();
          return "landed";
        }
        if (receipt.status !== "success") {
          toast.update(id, { kind: "error", title: `${label} failed`, description: "The transaction reverted on-chain.", href });
          return undefined;
        }
        toast.update(id, { kind: "success", title: `${label}: confirmed`, href });
        await queryClient.invalidateQueries();
        return receipt;
      } catch {
        // A hash the network has never seen: the wallet returned it but didn't broadcast (some wallets' relays refuse
        // a transaction after signing). Nothing was sent or charged, so say so plainly.
        const seen = await publicClient
          .getTransaction({ hash })
          .then(() => true)
          .catch(() => false);
        if (!seen) {
          toast.update(id, {
            kind: "error",
            title: `${label}: your wallet didn't send it`,
            description: "The wallet signed but never broadcast the transaction, so nothing was sent or charged. Try again, or use another wallet.",
          });
          void queryClient.invalidateQueries();
          return undefined;
        }
        toast.update(id, {
          kind: "unknown",
          title: `${label}: status unknown`,
          description: "It was sent, but we couldn't confirm it yet. Check the explorer before trying again.",
          href,
        });
        void queryClient.invalidateQueries();
        return undefined;
      } finally {
        setPending(false);
      }
    },
    [chainId, publicClient, queryClient, switchChain, toast],
  );

  return { run, pending };
}
