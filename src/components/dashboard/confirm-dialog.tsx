"use client";

import { useState, type ReactNode, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useT } from "./i18n";

/**
 * Confirmation for destructive or irreversible actions (block, delete, reject with reason).
 * `onConfirm` may be async: the button shows the pending state and the dialog closes when it resolves
 * (stays open if it throws; the mutation's toast shows the error).
 * `typeToConfirm`: the user must type this exact text (e.g. the e-mail before deleting an account).
 * `children`: extra fields (reason select / textarea), controlled by the caller.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  confirmLabel,
  cancelLabel,
  destructive = false,
  typeToConfirm,
  disabled = false,
  initialFocus,
  onConfirm,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  typeToConfirm?: string;
  /** Extra guard from the caller (e.g. reason not chosen yet). */
  disabled?: boolean;
  /** Where the cursor starts; the first control unless given. */
  initialFocus?: RefObject<HTMLElement | null>;
  onConfirm: () => void | Promise<unknown>;
  children?: ReactNode;
}) {
  const { t } = useT();
  const [typed, setTyped] = useState("");
  const [pending, setPending] = useState(false);
  const matches = !typeToConfirm || typed.trim().toLowerCase() === typeToConfirm.trim().toLowerCase();

  const close = (next: boolean) => {
    if (pending) return;
    if (!next) setTyped("");
    onOpenChange(next);
  };

  const run = async () => {
    setPending(true);
    try {
      await onConfirm();
      setTyped("");
      onOpenChange(false);
    } catch {
      // The mutation cache shows the error toast; keep the dialog open.
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent showCloseButton={false} initialFocus={initialFocus} className="gap-5">
        <DialogTitle className="text-base leading-snug font-semibold">{title}</DialogTitle>
        {children}
        {typeToConfirm && (
          <Input
            aria-label={t("common.typeToConfirm", { value: typeToConfirm })}
            placeholder={typeToConfirm}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
          />
        )}
        <DialogFooter>
          <Button variant="outline" size="dash" onClick={() => close(false)} disabled={pending}>
            {cancelLabel ?? t("common.cancel")}
          </Button>
          <Button
            variant={destructive ? "destructive" : "default"}
            size="dash"
            onClick={run}
            disabled={pending || disabled || !matches}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
