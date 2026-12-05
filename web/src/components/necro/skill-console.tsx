"use client";

import { Bot, Check, Copy, RotateCcw, SendHorizontal } from "lucide-react";
import { useEffect, useState } from "react";

import { CopyCode } from "@/components/copy-code";
import { SKILL_CHATS, SKILL_CURL, SKILL_INSTALL, type ChatLine } from "@/lib/skill-content";

/** An address's "dead" ending, lit the way the rest of the site lights it. */
function withDead(text: string) {
  return text.split(/(dEaD|deaD|dead(?=\b))/).map((part, i) =>
    /^dead$/i.test(part) && i % 2 === 1 ? (
      <span key={i} className="font-semibold text-brand">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

function Bubble({ line, fresh = false }: { line: ChatLine; fresh?: boolean }) {
  const you = line.who === "you";
  return (
    <div className={`flex ${you ? "justify-end" : "justify-start"} ${fresh ? "animate-feed-in" : ""}`}>
      <div
        className={`max-w-[88%] px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-line ${
          you ? "bg-brand text-on-brand" : "border border-line bg-panel-2 text-ink-2"
        }`}
      >
        <span className={`mb-0.5 block text-[11px] font-semibold ${you ? "text-on-brand/70" : "text-ink-3"}`}>{you ? "You" : "Bankr agent"}</span>
        {you ? line.text : withDead(line.text)}
      </div>
    </div>
  );
}

function ConsoleHeader({ right }: { right?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
      <span className="flex items-center gap-2.5">
        <span className="grid size-7 place-items-center border border-line-strong bg-panel-2 text-brand">
          <Bot className="size-4" aria-hidden />
        </span>
        <span className="leading-tight">
          <span className="block text-[13px] font-semibold text-ink">Bankr agent</span>
          <span className="block text-[11px] text-ink-3">with the necrolock skill</span>
        </span>
      </span>
      {right}
    </div>
  );
}

/**
 * The hero's console: the launch chat plays once. The prompt is typed into the composer and sent, the agent "thinks"
 * and answers with the plan, "yes" goes out, and the coin is live. Replay runs it again; with reduced motion the
 * whole chat shows at once. The message area has a fixed height and keeps the newest message at the bottom, like a
 * chat app, so nothing around it moves while it plays.
 */
export function AgentConsole() {
  const lines = SKILL_CHATS[0].lines;
  const [shown, setShown] = useState(0);
  const [composer, setComposer] = useState("");
  const [thinking, setThinking] = useState(false);
  const [done, setDone] = useState(false);
  const [run, setRun] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(lines.length);
      setDone(true);
      return;
    }
    (async () => {
      setShown(0);
      setComposer("");
      setThinking(false);
      setDone(false);
      await wait(700);
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.who === "you") {
          const step = line.text.length > 20 ? 14 : 110;
          for (let c = 1; c <= line.text.length; c++) {
            if (cancelled) return;
            setComposer(line.text.slice(0, c));
            await wait(step);
          }
          await wait(380);
          if (cancelled) return;
          setComposer("");
          setShown(i + 1);
          await wait(450);
        } else {
          if (cancelled) return;
          setThinking(true);
          await wait(i === 1 ? 1300 : 900);
          if (cancelled) return;
          setThinking(false);
          setShown(i + 1);
          await wait(i === 1 ? 2200 : 300);
        }
      }
      if (!cancelled) setDone(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [run, lines]);

  return (
    <div className="border border-line-strong bg-[#09080d] shadow-[0_40px_90px_-50px_rgb(163_224_79/0.45)]">
      <ConsoleHeader
        right={
          done ? (
            <button type="button" onClick={() => setRun((r) => r + 1)} className="flex items-center gap-1.5 text-[12px] text-ink-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-brand">
              <RotateCcw className="size-3.5" aria-hidden /> Replay
            </button>
          ) : (
            <span className="flex items-center gap-1.5 text-[11px] text-ink-3">
              <span className="size-1.5 animate-live rounded-full bg-up" aria-hidden /> typing
            </span>
          )
        }
      />
      {/* Newest message at the bottom; the oldest fades out at the top as the chat grows, like a scrolled chat. */}
      <div className="flex h-[420px] flex-col justify-end gap-3 overflow-hidden p-4 [mask-image:linear-gradient(to_bottom,transparent,black_56px)]" aria-live="off">
        {lines.slice(0, shown).map((l, i) => (
          <Bubble key={`${run}-${i}`} line={l} fresh />
        ))}
        {thinking && (
          <div className="flex animate-feed-in justify-start" aria-hidden>
            <div className="flex gap-1 border border-line bg-panel-2 px-3.5 py-3">
              {[0, 1, 2].map((d) => (
                <span key={d} className="typing-dot size-1.5 rounded-full bg-ink-3" style={{ animationDelay: `${d * 160}ms` }} />
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="flex items-center gap-2 border-t border-line px-3 py-2.5">
        <div className="min-h-9 flex-1 truncate border border-line bg-bg px-3 py-2 text-[13px]">
          {composer ? (
            <span className="text-ink">
              {composer}
              <span className="caret ml-px inline-block h-3.5 w-px translate-y-0.5 bg-brand" aria-hidden />
            </span>
          ) : (
            <span className="text-ink-3">Message your Bankr agent…</span>
          )}
        </div>
        <span className={`grid size-9 place-items-center border ${composer ? "border-brand bg-brand text-on-brand" : "border-line text-ink-3"}`} aria-hidden>
          <SendHorizontal className="size-4" />
        </span>
      </div>
    </div>
  );
}

/** Every chat the skill handles: pick one on the left, read it on the right, copy its prompt. */
export function ChatExplorer() {
  const [id, setId] = useState(SKILL_CHATS[0].id);
  const [copied, setCopied] = useState(false);
  const chat = SKILL_CHATS.find((c) => c.id === id) ?? SKILL_CHATS[0];
  const prompt = chat.lines.find((l) => l.who === "you")?.text ?? "";
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard refused: the prompt is still selectable in the bubble
    }
  };
  return (
    <div className="grid border border-line bg-panel lg:grid-cols-[280px_1fr]">
      <div role="tablist" aria-label="What the skill can do" aria-orientation="vertical" className="flex gap-1 overflow-x-auto border-b border-line p-2 lg:flex-col lg:overflow-visible lg:border-r lg:border-b-0">
        {SKILL_CHATS.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={c.id === id}
            onClick={() => setId(c.id)}
            className={`flex shrink-0 items-center gap-3 border-l-2 px-3 py-2.5 text-left text-[14px] font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand ${
              c.id === id ? "border-brand bg-panel-2 text-ink" : "border-transparent text-ink-2 hover:bg-panel-2 hover:text-ink"
            }`}
          >
            <c.icon className={`size-4 ${c.id === id ? "text-brand" : "text-ink-3"}`} aria-hidden />
            {c.title}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="flex min-h-[360px] flex-col bg-[#09080d]">
        <ConsoleHeader
          right={
            <button type="button" onClick={copy} className="flex items-center gap-1.5 border border-line bg-panel-2 px-2.5 py-1 text-[12px] font-semibold text-ink-2 hover:border-line-strong hover:text-ink">
              {copied ? <Check className="size-3.5 text-up" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
              {copied ? "Copied" : "Copy prompt"}
            </button>
          }
        />
        <div key={chat.id} className="flex flex-1 flex-col gap-3 p-4">
          {chat.lines.map((l, i) => (
            <Bubble key={i} line={l} fresh />
          ))}
        </div>
        {chat.note && <p className="border-t border-line px-4 py-3 text-[12px] text-ink-3">{chat.note}</p>}
      </div>
    </div>
  );
}

/** The one thing to do first: install. Bankr agent by default, Claude Code and other agents on the second tab. */
export function InstallBox() {
  const [tab, setTab] = useState<"bankr" | "other">("bankr");
  return (
    <div className="border border-line-strong bg-panel">
      <div role="tablist" aria-label="Where to install" className="grid grid-cols-2 border-b border-line text-[13px] font-semibold">
        {(
          [
            ["bankr", "Bankr agent"],
            ["other", "Claude Code & other agents"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`relative px-4 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand ${tab === key ? "text-ink" : "text-ink-3 hover:text-ink-2"}`}
          >
            {label}
            {tab === key && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-brand" aria-hidden />}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="space-y-2.5 p-4">
        {tab === "bankr" ? (
          <>
            <p className="text-[13px] text-ink-2">Send this message to your Bankr agent:</p>
            <CopyCode>{SKILL_INSTALL}</CopyCode>
            <p className="text-[12px] text-ink-3">The agent confirms when it&apos;s installed. No private key, no .env: it uses your Bankr wallet.</p>
          </>
        ) : (
          <>
            <p className="text-[13px] text-ink-2">Ask the agent to install it from the same link, or unzip it into your skills folder:</p>
            <CopyCode>{SKILL_CURL}</CopyCode>
            <p className="text-[12px] text-ink-3">
              <a href="/skills/necrolock.zip" className="text-brand hover:underline">
                necrolock.zip
              </a>{" "}
              ·{" "}
              <a href="/skills/necrolock/SKILL.md" target="_blank" rel="noreferrer" className="text-brand hover:underline">
                read SKILL.md
              </a>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
