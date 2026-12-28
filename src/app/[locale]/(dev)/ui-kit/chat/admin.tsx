"use client";

import { useState } from "react";
import { Avatar } from "@/components/dashboard/avatar";
import { Card } from "@/components/dashboard/card";
import { SegmentedControl } from "@/components/dashboard/segmented-control";
import { Button } from "@/components/ui/button";
import type { ChatSide } from "@/features/chat/types";

/** The admin panel's part, drawn with the dashboard kit (the panel is its own app). Sample numbers. */
const WAITING: Record<ChatSide, { name: string; who: string; time: string }[]> = {
  brand: [
    { name: "Nümunə Beauty", who: "Kamran Quliyev gözləyir", time: "3 gün" },
    { name: "Nümunə Bistro", who: "Günel Əhmədova gözləyir", time: "2 gün 6 saat" },
    { name: "Nur Kafe", who: "Aysel Məmmədova gözləyir", time: "1 gün 4 saat" },
  ],
  creator: [
    { name: "Rəşad Vəliyev", who: "Nümunə Beauty gözləyir", time: "2 gün 20 saat" },
    { name: "Səbinə Kərimli", who: "Nümunə Bistro gözləyir", time: "1 gün 3 saat" },
  ],
};

const BIG = "text-[34px] leading-[1.1] font-semibold tracking-[-0.03em] tabular-nums";

export function AdminMoment() {
  const [side, setSide] = useState<ChatSide>("brand");
  const [reading, setReading] = useState(false);
  return (
    <div className="dashboard flex flex-col gap-4 rounded-[22px] bg-canvas p-6 max-md:p-4">
      <h2 className="m-0 text-2xl font-semibold tracking-[-0.025em]">Söhbətlər</h2>
      <div className="grid items-start gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="m-0 text-lg font-bold tracking-[-0.02em]">24 saatdan çox cavab gözləyir</h3>
            <SegmentedControl
              label="Kimdən cavab gözlənilir"
              value={side}
              onChange={setSide}
              segments={[
                { value: "brand", label: `Brenddən ${WAITING.brand.length}` },
                { value: "creator", label: `Kreatordan ${WAITING.creator.length}` },
              ]}
            />
          </div>
          <ul className="m-0 flex list-none flex-col p-0">
            {WAITING[side].map((w) => (
              <li key={w.name} className="flex min-h-13 items-center gap-3">
                <Avatar name={w.name} kind={side === "brand" ? "brand" : "person"} size={32} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">{w.name}</span>
                  <span className="truncate text-xs text-muted-foreground">{w.who}</span>
                </span>
                <span className="shrink-0 tabular-nums">{w.time}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Şikayətlər">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="flex min-w-0 flex-col">
              <span className="font-medium">Spam və ya reklam</span>
              <span className="text-xs text-muted-foreground">Kreator şikayət edib · 2 saat əvvəl</span>
            </span>
            <Button variant="outline" size="dash" onClick={() => setReading(!reading)}>
              {reading ? "Söhbəti bağlayın" : "Söhbəti oxuyun"}
            </Button>
          </div>
          {reading && (
            <div className="flex flex-col gap-2 border-t border-border pt-3">
              <p className="m-0">
                <span className="font-medium">Brend:</span> Salam! Yeni kursumuza yazılın, 50% endirim
              </p>
              <p className="m-0">
                <span className="font-medium">Kreator:</span> Bu, elana aid deyil
              </p>
              <p className="m-0 text-xs text-muted-foreground">Bu baxış Fəaliyyət bölməsində qeydə alındı</p>
            </div>
          )}
        </Card>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Question title="Seçilən kreatorlarla brendlər danışırmı?" share={68}>
          <Number value="68%" label="hər iki tərəf yazıb" />
        </Question>
        <Question title="Nə qədər tez cavab verirlər?">
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <Number value="3 saat" label="brendlər" />
            <Number value="40 dəq" label="kreatorlar" />
          </div>
        </Question>
        <Question title="Neçə nəfər cavabsız qalıb?">
          <Number
            value={String(WAITING.brand.length + WAITING.creator.length)}
            label="24 saatdan çox gözləyir"
          />
        </Question>
        <Question title="Söhbət videoya çevrilirmi?" share={54}>
          <Number value="54%" label="söhbətsiz 31%" />
        </Question>
      </div>
    </div>
  );
}

function Question({ title, share, children }: { title: string; share?: number; children: React.ReactNode }) {
  return (
    <Card>
      <h3 className="m-0 text-[15px] leading-snug font-semibold text-balance">{title}</h3>
      <div className="mt-auto">{children}</div>
      {share !== undefined && (
        <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div className="h-full rounded-full bg-foreground" style={{ width: `${share}%` }} />
        </div>
      )}
    </Card>
  );
}

function Number({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col">
      <span className={BIG}>{value}</span>
      <span className="text-muted-foreground">{label}</span>
    </div>
  );
}
