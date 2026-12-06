"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";
import type { FieldError } from "react-hook-form";
import { CheckmarkCircle02Icon, Loading03Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type FieldProps = {
  label: React.ReactNode;
  error?: Pick<FieldError, "message">;
  hint?: string;
  /** Marks the label with a red asterisk and the control as aria-required. */
  required?: boolean;
  aside?: React.ReactNode;
  /**
   * Autosave feedback inside the control's right edge: a spinner while the change waits for the
   * debounce or is being saved, a check for a moment after. `statusAt`: "select" sits left of the
   * chevron, "top" pins it to the first line of a textarea.
   */
  status?: "saving" | "saved";
  statusAt?: "input" | "select" | "top";
  className?: string;
  children: (props: {
    id: string;
    "aria-invalid"?: boolean;
    "aria-describedby"?: string;
    "aria-required"?: boolean;
  }) => React.ReactNode;
};

/** Label + control + hint/error, wired with aria-describedby. Error messages are i18n keys. */
export function Field({
  label,
  error,
  hint,
  required,
  aside,
  status,
  statusAt = "input",
  className,
  children,
}: FieldProps) {
  const t = useTranslations();
  const id = useId();
  const msgId = `${id}-msg`;
  const message = error?.message;
  return (
    <div className={className ? `grid content-start gap-2 ${className}` : "grid content-start gap-2"}>
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id}>
          {label}
          {required && (
            <span aria-hidden className="-ml-1 text-destructive">
              *
            </span>
          )}
        </Label>
        {aside}
      </div>
      <div className={cn("relative", status && "[&>button]:pr-16 [&>input]:pr-10 [&>textarea]:pr-10")}>
        {children({
          id,
          "aria-invalid": !!error || undefined,
          "aria-describedby": message || hint ? msgId : undefined,
          "aria-required": required || undefined,
        })}
        {status && (
          <span
            role="status"
            aria-label={t(status === "saving" ? "common.saving" : "common.saved")}
            className={cn(
              "pointer-events-none absolute flex items-center text-muted-foreground",
              statusAt === "top" ? "top-2.5" : "inset-y-0",
              statusAt === "select" ? "right-10" : "right-3.5",
              status === "saved" && "text-mint-ink",
            )}
          >
            <HugeiconsIcon
              icon={status === "saving" ? Loading03Icon : CheckmarkCircle02Icon}
              strokeWidth={2}
              className={cn("size-4", status === "saving" && "animate-spin")}
            />
          </span>
        )}
      </div>
      {message ? (
        <p id={msgId} className="text-xs text-destructive">
          {/* zod messages are keys like "validation.email" */}
          {t.has(message as never) ? t(message as never) : t("validation.required")}
        </p>
      ) : hint ? (
        <p id={msgId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
