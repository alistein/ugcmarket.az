"use client";

import { useEffect, useRef, useState } from "react";
import { MagnifierIcon } from "@solar-icons/react/linear/magnifier";
import { useT } from "./i18n";
import { cn } from "@/lib/utils";

/**
 * Filled pill search (prototype header). The URL owns the value: pass `value` from the route search and
 * `onChange` that navigates. Typing is debounced; the local draft lives only while typing, so a value
 * changed elsewhere (clear filters, back button) always shows.
 * Phones: full width, 44px tall, 16px text (no iOS zoom on focus); the keyboard's return key says "search".
 */
export function SearchInput({
  value,
  onChange,
  label,
  placeholder,
  delay = 250,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  /** Accessible name, e.g. t("creators.searchLabel"). Defaults to "Axtar". */
  label?: string;
  placeholder?: string;
  delay?: number;
  className?: string;
}) {
  const { t } = useT();
  const [draft, setDraft] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });
  useEffect(() => () => clearTimeout(timer.current), []);

  const commit = (v: string) => {
    clearTimeout(timer.current);
    onChangeRef.current(v.trim());
    setDraft(null);
  };

  return (
    <label
      className={cn(
        "flex h-9 w-[260px] max-w-full items-center gap-2 rounded-full bg-muted pr-3.5 pl-3 text-muted-foreground focus-within:shadow-[0_0_0_3px_oklch(0.59_0.2_32/0.2)]",
        className,
        // Phones: full width, 44px, 16px text (iOS zooms into anything smaller).
        "max-md:h-11 max-md:w-full max-md:pl-3.5",
      )}
    >
      <MagnifierIcon className="size-4 shrink-0 max-md:size-[18px]" />
      <input
        type="search"
        enterKeyHint="search"
        aria-label={label ?? t("common.search")}
        placeholder={placeholder ?? t("common.search")}
        value={draft ?? value}
        onChange={(e) => {
          const v = e.target.value;
          setDraft(v);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => commit(v), delay);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            commit(e.currentTarget.value);
            // Touch: the keyboard's search key also closes the keyboard, as native search fields do.
            if (window.matchMedia("(pointer: coarse)").matches) e.currentTarget.blur();
          }
          if (e.key === "Escape" && (draft ?? value)) {
            e.preventDefault();
            commit("");
          }
        }}
        className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-foreground outline-none placeholder:text-muted-foreground max-md:text-base [&::-webkit-search-cancel-button]:appearance-none"
      />
    </label>
  );
}
