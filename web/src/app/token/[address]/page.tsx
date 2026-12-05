import type { Metadata } from "next";
import { Suspense } from "react";

import { ClientIsland } from "@/components/client-island";
import { TokenView } from "@/components/necro/token-view";
import { readLaunchForMetadata } from "@/lib/server";
import { NETWORKS } from "@/lib/networks";
import { isOfficialToken, officialToken, site } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/token/[address]">): Promise<Metadata> {
  const { address } = await params;
  if (isOfficialToken(address)) {
    const title = `${officialToken.name} ($${officialToken.symbol}), the official ${site.name} token`;
    const description = `${officialToken.name} ($${officialToken.symbol}) on Base: ${officialToken.address}. Launched on ${site.name} (NecroLock #4) on Bankr's Launch SDK.`;
    return { title, description, openGraph: { title, description }, twitter: { card: "summary_large_image", title, description } };
  }
  const launch = await readLaunchForMetadata(address);
  if (!launch?.name) return { title: "Coin" };
  const title = `${launch.name} ($${launch.symbol})`;
  const where = `on ${NETWORKS[launch.net].name}`;
  const description = `Trade ${launch.symbol} on ${site.name}, built on Bankr's Launch SDK ${where}. Liquidity locked for good.`;
  return { title, description, openGraph: { title, description }, twitter: { card: "summary_large_image", title, description } };
}

const Skeleton = () => (
  <div className="mx-auto max-w-[1280px] px-4 py-10">
    <div className="skeleton h-[560px] rounded-2xl" />
  </div>
);

export default function TokenPage({ params, searchParams }: PageProps<"/token/[address]">) {
  return (
    <Suspense fallback={<Skeleton />}>
      {Promise.all([params, searchParams]).then(([{ address }, query]) => (
        <ClientIsland fallback={<Skeleton />}>
          <TokenView address={address} chain={typeof query.chain === "string" ? query.chain : undefined} />
        </ClientIsland>
      ))}
    </Suspense>
  );
}
