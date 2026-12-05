import type { Metadata } from "next";
import Link from "next/link";

import { LogoMark } from "@/components/logo";

export const metadata: Metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <LogoMark size={64} />
      <p className="eyebrow mt-8">Error 404</p>
      <h1 className="headline mt-3 text-[48px] sm:text-[64px]">Nothing buried here</h1>
      <p className="mt-3 max-w-[46ch] text-[14px] text-ink-2">
        The page doesn’t exist or has moved. If you followed a coin link, check the address: every Necrolock coin ends in dead.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/explore" className="btn btn-primary btn-lg btn-cut px-6">
          Explore coins
        </Link>
        <Link href="/" className="btn btn-ghost btn-lg btn-cut px-6">
          Home
        </Link>
      </div>
    </div>
  );
}
