"use client";

import { Activity, BookOpen, Bot, Compass, Home, Menu, Rocket, Search, Wallet, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { ChainLogo, TelegramLogo, XLogo } from "@/components/brand-icons";
import { ConnectButton } from "@/components/connect-button";
import { Logo } from "@/components/logo";
import { useLaunches } from "@/lib/bankr-hooks";
import { coinHref, NETWORKS } from "@/lib/networks";
import { officialToken, site } from "@/lib/site";
import { CoinAvatar } from "./coin-avatar";

const NAV = [
  { href: "/", label: "Home", icon: Home, exact: true },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/activity", label: "Activity", icon: Activity },
  { href: "/launch", label: "Launch", icon: Rocket },
  { href: "/portfolio", label: "Portfolio", icon: Wallet },
  { href: "/skill", label: "Skill", icon: Bot },
  { href: "/docs", label: "Docs", icon: BookOpen },
];

const isActive = (pathname: string, item: (typeof NAV)[number]) => (item.exact ? pathname === item.href : pathname.startsWith(item.href));

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  // Close the drawer on navigation and on Escape; lock page scroll while it is open.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  const search = (value: string) => router.push(value.trim() ? `/explore?q=${encodeURIComponent(value.trim())}` : "/explore");

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center gap-3 px-4">
          <button type="button" onClick={() => setOpen(true)} className="grid size-9 shrink-0 place-items-center border border-line text-ink-2 hover:border-line-strong hover:text-ink lg:hidden" aria-label="Open menu" aria-expanded={open}>
            <Menu className="size-5" />
          </button>
          <Link href="/" aria-label={`${site.name} home`} className="flex shrink-0 items-center">
            <Logo />
          </Link>
          <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="Main">
            {NAV.slice(1).filter((item) => item.href !== "/launch").map((item) => {
              const active = isActive(pathname, item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative px-3 py-1.5 text-[14px] font-semibold transition-colors ${active ? "text-ink" : "text-ink-3 hover:text-ink"}`}
                >
                  {item.label}
                  {active && <span className="absolute inset-x-3 -bottom-[13px] h-0.5 bg-brand" aria-hidden="true" />}
                </Link>
              );
            })}
          </nav>
          <HeaderSearch onSearch={search} />
          <div className="ml-auto flex items-center gap-2 xl:ml-0">
            <Link href="/launch" className="btn btn-primary btn-sm btn-cut hidden sm:inline-flex">
              Launch a coin
            </Link>
            <ConnectButton className="btn-sm btn-cut" variant="ghost" />
          </div>
        </div>
      </header>

      <Sidebar open={open} onClose={() => setOpen(false)} pathname={pathname} onSearch={search} />
    </>
  );
}

/**
 * The header's search box. Typing two or more characters lists matching coins from both launchpads right under it
 * (name, ticker, network); Enter or "See all results" opens Explore with the query. Escape or a click outside closes it.
 */
function HeaderSearch({ onSearch }: { onSearch: (q: string) => void }) {
  const pathname = usePathname();
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [show, setShow] = useState(false);
  const box = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => setShow(false), [pathname]);
  useEffect(() => {
    if (!show) return;
    const onDown = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setShow(false);
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [show]);

  const searching = term.length >= 2;
  const results = useLaunches({ q: term, limit: 6, enabled: searching });
  const list = results.data?.launches ?? [];
  const typedAhead = q.trim() !== term; // still typing: the list is for an older query

  return (
    <form
      ref={box}
      className="relative ml-auto hidden w-full max-w-64 xl:flex"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        setShow(false);
        onSearch(q);
      }}
    >
      <label className="relative w-full">
        <span className="sr-only">Search coins</span>
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setShow(true);
          }}
          onFocus={() => setShow(true)}
          onKeyDown={(e) => e.key === "Escape" && setShow(false)}
          placeholder="Name, ticker or 0x…dead"
          className="input h-9 pl-9 text-[13px]"
          aria-expanded={show && searching}
          aria-controls="header-search-results"
          autoComplete="off"
        />
      </label>
      {show && searching && (
        <div id="header-search-results" className="absolute top-full right-0 z-50 mt-1.5 w-[340px] border border-line-strong bg-panel shadow-[0_16px_40px_-16px_rgb(0_0_0/0.9)]">
          {results.isPending || (typedAhead && !list.length) ? (
            <p className="px-3 py-3 text-[13px] text-ink-3">Searching…</p>
          ) : list.length === 0 ? (
            <p className="px-3 py-3 text-[13px] text-ink-3">No coin matches “{term}”.</p>
          ) : (
            <ul>
              {list.map((l) => (
                <li key={`${l.net}-${l.tokenAddress}`}>
                  <Link href={coinHref(l.tokenAddress, l.net)} className="flex items-center gap-3 px-3 py-2 hover:bg-panel-2 focus-visible:bg-panel-2 focus-visible:outline-none">
                    <CoinAvatar token={l.tokenAddress} symbol={l.symbol} size={28} net={l.net} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold text-ink">{l.name}</span>
                      <span className="block truncate text-[12px] text-ink-3">${l.symbol}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-ink-3">
                      <ChainLogo chainId={NETWORKS[l.net].chain.id} size={12} />
                      {NETWORKS[l.net].name}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <button type="submit" className="block w-full border-t border-line px-3 py-2 text-left text-[12px] font-semibold text-brand-ink hover:bg-panel-2">
            See all results in Explore
          </button>
        </div>
      )}
    </form>
  );
}

function Sidebar({ open, onClose, pathname, onSearch }: { open: boolean; onClose: () => void; pathname: string; onSearch: (q: string) => void }) {
  const [q, setQ] = useState("");
  const tab = open ? 0 : -1;
  return (
    <div className={`fixed inset-0 z-50 ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
      <div onClick={onClose} className={`absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-200 ${open ? "opacity-100" : "opacity-0"}`} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        className={`absolute inset-y-0 left-0 flex w-[300px] max-w-[85vw] flex-col border-r border-line bg-panel transition-transform duration-200 ${open ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex h-14 items-center justify-between border-b border-line px-4">
          <Logo />
          <button type="button" onClick={onClose} className="grid size-9 place-items-center text-ink-3 hover:text-ink" aria-label="Close menu" tabIndex={tab}>
            <X className="size-5" />
          </button>
        </div>

        <form
          className="border-b border-line p-4"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            onSearch(q);
            onClose();
          }}
        >
          <label className="relative block">
            <span className="sr-only">Search coins</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search coins" className="input h-10 pl-9 text-[13px]" tabIndex={tab} />
          </label>
        </form>

        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Sidebar">
          <ul className="space-y-1">
            {NAV.map((item) => {
              const active = isActive(pathname, item);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    tabIndex={tab}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3.5 border-l-2 px-4 py-3 text-[15px] font-semibold transition-colors ${
                      active ? "border-brand bg-panel-2 text-ink" : "border-transparent text-ink-2 hover:bg-panel-2 hover:text-ink"
                    }`}
                  >
                    <item.icon className={`size-[18px] ${active ? "text-brand" : "text-ink-3"}`} aria-hidden="true" />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Kept short: one action, then the token and the X account on one line. Stats and the disclaimer live on the
            page and in the footer. */}
        <div className="space-y-4 border-t border-line p-4">
          <Link href="/launch" tabIndex={tab} className="btn btn-primary btn-cut w-full">
            Launch a coin
          </Link>
          <div className="flex items-center justify-between text-[13px]">
            <Link href="/#necro" tabIndex={tab} className="text-ink-2 hover:text-ink">
              Official token <span className="font-semibold text-brand-ink">${officialToken.symbol}</span>
            </Link>
            <span className="flex gap-2">
              {site.socials.telegram && (
                <a
                  href={site.socials.telegram}
                  target="_blank"
                  rel="noreferrer"
                  tabIndex={tab}
                  aria-label={`${site.name} on Telegram`}
                  className="grid size-8 place-items-center border border-line text-ink-2 hover:border-line-strong hover:text-ink"
                >
                  <TelegramLogo size={14} />
                </a>
              )}
              {site.socials.x && (
                <a
                  href={site.socials.x}
                  target="_blank"
                  rel="noreferrer"
                  tabIndex={tab}
                  aria-label={`${site.name} on X`}
                  className="grid size-8 place-items-center border border-line text-ink-2 hover:border-line-strong hover:text-ink"
                >
                  <XLogo size={13} />
                </a>
              )}
            </span>
          </div>
        </div>
      </aside>
    </div>
  );
}
