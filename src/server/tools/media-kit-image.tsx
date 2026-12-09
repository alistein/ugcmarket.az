import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getTranslations } from "next-intl/server";
import type { MediaKitInput } from "@/schemas";

/**
 * Media kit maker (/tools/media-kit): one 1080×1350 PNG (Instagram's 4:5) a creator sends to
 * brands. Drawn on the server with Geist so Azerbaijani and Russian letters always render.
 * Colours are the light theme's tokens in hex (Satori has no oklch).
 */
const C = {
  bg: "#fdfbf9",
  fg: "#1b1511",
  muted: "#f4f1ed",
  mutedFg: "#6e6862",
  line: "#ebe6e0",
  primary: "#da3b21",
};

let fonts: Promise<{ name: string; data: Buffer; weight: 400 | 600; style: "normal" }[]> | null = null;
function loadFonts() {
  fonts ??= Promise.all(
    ([400, 600] as const).map(async (weight) => ({
      name: "Geist",
      weight,
      style: "normal" as const,
      data: await readFile(
        join(process.cwd(), "assets/fonts", weight === 400 ? "Geist-Regular.ttf" : "Geist-SemiBold.ttf"),
      ),
    })),
  ).catch((e) => {
    fonts = null;
    throw e;
  });
  return fonts;
}

export async function mediaKitImage(kit: MediaKitInput) {
  const t = await getTranslations({ locale: kit.locale, namespace: "tools.mediaKit.image" });
  const tc = await getTranslations({ locale: kit.locale, namespace: "taxonomy.categories" });
  const num = new Intl.NumberFormat(kit.locale === "en" ? "en-US" : "ru-RU");
  const prices = (["reels", "stories", "post"] as const).filter((f) => kit.prices[f] != null);

  const stat = (value: number, label: string) => (
    <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
      <div style={{ fontSize: 88, fontWeight: 600, letterSpacing: "-0.04em", lineHeight: 1 }}>
        {num.format(value)}
      </div>
      <div style={{ marginTop: 14, fontSize: 30, color: C.mutedFg }}>{label}</div>
    </div>
  );

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: C.bg,
        color: C.fg,
        fontFamily: "Geist",
        padding: 88,
      }}
    >
      <div style={{ fontSize: 28, color: C.mutedFg, letterSpacing: "0.08em", textTransform: "uppercase" }}>
        {t("label")}
      </div>
      <div
        style={{
          marginTop: 28,
          fontSize: kit.name.length > 22 ? 76 : 96,
          fontWeight: 600,
          letterSpacing: "-0.04em",
          lineHeight: 1.02,
        }}
      >
        {kit.name}
      </div>
      <div style={{ display: "flex", marginTop: 20, fontSize: 34, color: C.mutedFg }}>
        {`@${kit.handle}${kit.city ? `  ·  ${kit.city}` : ""}`}
      </div>

      {kit.categories.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 36 }}>
          {kit.categories.map((c) => (
            <div
              key={c}
              style={{
                display: "flex",
                fontSize: 28,
                padding: "12px 26px",
                borderRadius: 999,
                background: C.muted,
              }}
            >
              {tc(c)}
            </div>
          ))}
        </div>
      )}

      <div style={{ display: "flex", marginTop: 72, gap: 48 }}>
        {stat(kit.followers, t("followers"))}
        {kit.avg_views != null && kit.avg_views > 0 && stat(kit.avg_views, t("avgViews"))}
      </div>

      {kit.about && (
        <div style={{ display: "flex", marginTop: 56, fontSize: 34, lineHeight: 1.4, color: C.fg }}>
          {kit.about}
        </div>
      )}

      <div style={{ flex: 1, display: "flex" }} />

      {prices.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 28, color: C.mutedFg, marginBottom: 8 }}>{t("prices")}</div>
          {prices.map((f) => (
            <div
              key={f}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline",
                padding: "24px 0",
                borderTop: `2px solid ${C.line}`,
                fontSize: 38,
              }}
            >
              <div style={{ display: "flex" }}>{t(`formats.${f}`)}</div>
              <div style={{ display: "flex", fontWeight: 600 }}>
                {t("from", { price: num.format(kit.prices[f]!) })}
              </div>
            </div>
          ))}
        </div>
      )}

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginTop: 40,
          fontSize: 26,
          color: C.mutedFg,
        }}
      >
        <div style={{ display: "flex" }}>{`instagram.com/${kit.handle}`}</div>
        <div style={{ display: "flex" }}>
          <span style={{ color: C.primary, fontWeight: 600 }}>UGC</span>
          <span style={{ fontWeight: 600, color: C.fg }}>Market</span>
        </div>
      </div>
    </div>,
    {
      width: 1080,
      height: 1350,
      fonts: await loadFonts(),
      headers: { "Content-Disposition": `inline; filename="media-kit-${kit.handle}.png"` },
    },
  );
}
