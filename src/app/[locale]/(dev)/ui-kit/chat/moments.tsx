"use client";

import { Logo } from "@/components/shared/logo";
import { formatTime } from "@/components/dashboard/format";
import { Button } from "@/components/ui/button";
import type { ChatMessage } from "@/features/chat/types";
import { LISTING } from "./sample";

/** Moments outside the app: the e-mail and the phone's lock screen. Rough drawings, sample text. */

export function MailMoment({
  to,
  from,
  message,
  time,
  onOpen,
}: {
  to: string;
  from: string;
  message: string;
  time: string;
  onOpen: () => void;
}) {
  return (
    <main className="min-h-dvh bg-card px-6 py-7">
      <header className="flex flex-col gap-3 border-b border-border pb-4">
        <h1 className="m-0 text-xl font-semibold tracking-[-0.02em]">{from} sizə yazdı</h1>
        <div className="flex items-center justify-between gap-3 text-sm">
          <Logo />
          <span className="text-muted-foreground tabular-nums">{time}</span>
        </div>
      </header>
      <div className="flex max-w-[540px] flex-col items-start gap-4 pt-6 text-[15px] leading-relaxed">
        <p className="m-0">Salam, {to}!</p>
        <p className="m-0">
          {from} «{LISTING}» elanı üzrə sizə mesaj göndərib
        </p>
        <p className="m-0 font-semibold [overflow-wrap:anywhere]">
          {message.length > 120 ? `${message.slice(0, 120)}…` : message}
        </p>
        <Button onClick={onOpen}>Cavab yazın</Button>
        <p className="m-0">UGCMarket komandası</p>
        <p className="m-0 text-xs text-muted-foreground">Bildiriş parametrləri</p>
      </div>
    </main>
  );
}

export function LockMoment({
  from,
  message,
  onOpen,
}: {
  from: string;
  message: ChatMessage | undefined;
  onOpen: () => void;
}) {
  return (
    <main className="flex min-h-dvh flex-col items-center bg-[linear-gradient(175deg,oklch(0.36_0.08_285),oklch(0.56_0.15_25)_70%,oklch(0.74_0.13_60))] px-3 pt-20 text-white">
      <time className="text-7xl font-semibold tracking-[-0.04em] tabular-nums">
        {formatTime(message?.created_at)}
      </time>
      <button
        type="button"
        onClick={onOpen}
        className="mt-12 flex w-full max-w-md press items-center gap-3 rounded-3xl bg-white/95 p-3.5 text-left text-foreground outline-none focus-visible:ring-4 focus-visible:ring-white/50"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-card shadow-control">
          <Logo markOnly />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[15px] font-semibold">{from}</span>
          <span className="text-[15px] leading-snug [overflow-wrap:anywhere]">{message?.text}</span>
        </span>
        <span className="self-start text-xs text-muted-foreground">indi</span>
      </button>
    </main>
  );
}
