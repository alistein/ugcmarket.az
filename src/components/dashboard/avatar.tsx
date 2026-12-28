"use client";

import { useState } from "react";
import { thumb } from "@/lib/image";
import { cn } from "@/lib/utils";

const TONES = [
  "bg-brand-soft text-brand-ink",
  "bg-sky text-sky-ink",
  "bg-mint text-mint-ink",
  "bg-sun text-sun-ink",
  "bg-rose text-rose-ink",
] as const;

/** Stable tone for a name (same name → same colour everywhere). */
export function toneFor(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  return TONES[h % TONES.length]!;
}

const SIZES = {
  20: "size-5 text-xs",
  24: "size-6 text-xs",
  32: "size-8 text-[13px]",
  40: "size-10 text-sm",
  48: "size-12 text-base",
  88: "size-22 text-[32px]",
} as const;

export type AvatarProps = {
  name: string;
  /** person → round; brand → rounded tile (logo shape). */
  kind?: "person" | "brand";
  /** 20 in filter menus, 24 in table rows, 32 in sheets and lists, 40/48 in sheet headers, 88 on the applicant sheet. */
  size?: keyof typeof SIZES;
  /** Image URL (avatar or logo). Falls back to the tinted initial when missing or broken. */
  src?: string | null;
  className?: string;
};

/** Initial on a joy tint picked by a stable hash of the name; image when there is one. Decorative (aria-hidden). */
export function Avatar({ name, kind = "person", size = 24, src, className }: AvatarProps) {
  const [broken, setBroken] = useState(false);
  const initial = (
    name.trim().codePointAt(0) ? String.fromCodePoint(name.trim().codePointAt(0)!) : "?"
  ).toLocaleUpperCase();
  const radius =
    kind === "brand"
      ? size <= 24
        ? size === 20
          ? "rounded-[6px]"
          : "rounded-[7px]"
        : "rounded-[10px]"
      : "rounded-full";
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden font-semibold",
        SIZES[size],
        radius,
        toneFor(name),
        className,
      )}
    >
      {src && !broken ? (
        // Small avatars and logos from storage, resized by our server (lib/image).
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={thumb(src, size > 48 ? 256 : 128)}
          alt=""
          className="size-full object-cover"
          onError={() => setBroken(true)}
        />
      ) : (
        initial
      )}
    </span>
  );
}
