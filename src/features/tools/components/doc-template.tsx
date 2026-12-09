"use client";

import { Copy01Icon, PrinterIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toolCard } from "./tool-shell";

/** The two fill-in documents. Their fields and sections live in messages `tools.<kind>`. */
const DOCS = {
  agreement: {
    fields: ["brand", "creator", "handle", "deliverables", "payment", "date", "usage"],
    multiline: ["deliverables"],
    sections: ["s1", "s2", "s3", "s4", "s5", "s6", "s7"],
  },
  brief: {
    fields: ["brand", "product", "goal", "audience", "message", "deliverables", "show", "avoid", "deadline"],
    multiline: ["message", "show", "avoid"],
    sections: ["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8"],
  },
} as const;

const BLANK = "________";

/**
 * A fill-in template (barter agreement, UGC brief): fields on the left, the document on the right,
 * filling in as you type. Copy puts it on the clipboard as plain text; Print prints only the paper.
 */
export function DocTemplate({ kind }: { kind: keyof typeof DOCS }) {
  const t = useTranslations(`tools.${kind}`);
  const doc = DOCS[kind];
  const [values, setValues] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(id);
  }, [copied]);

  const v = Object.fromEntries(doc.fields.map((f) => [f, values[f]?.trim() || BLANK]));
  const title = t("doc.title", v);
  const sections = doc.sections.map((s) => ({
    heading: t(`doc.${s}Title`),
    body: t(`doc.${s}Body`, v),
  }));
  const plain = [title, "", ...sections.flatMap((s) => [s.heading, s.body, ""]), t("doc.sign", v)].join("\n");

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <div className={cn(toolCard, "grid gap-4 p-5 sm:p-6 print:hidden")}>
        {doc.fields.map((f) => {
          const multi = (doc.multiline as readonly string[]).includes(f);
          const props = {
            id: `doc-${f}`,
            value: values[f] ?? "",
            onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
              setValues((s) => ({ ...s, [f]: e.target.value })),
            placeholder: t(`fields.${f}Ph`),
            maxLength: multi ? 400 : 120,
          };
          return (
            <div key={f} className="grid gap-2">
              <Label htmlFor={props.id}>{t(`fields.${f}`)}</Label>
              {multi ? <Textarea {...props} rows={2} /> : <Input {...props} />}
            </div>
          );
        })}
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap justify-end gap-2 print:hidden">
          <Button
            variant="outline"
            onClick={() => navigator.clipboard.writeText(plain).then(() => setCopied(true))}
          >
            <HugeiconsIcon icon={copied ? Tick02Icon : Copy01Icon} strokeWidth={2} data-icon="inline-start" />
            {copied ? t("copied") : t("copy")}
          </Button>
          <Button variant="outline" onClick={() => window.print()}>
            <HugeiconsIcon icon={PrinterIcon} strokeWidth={2} data-icon="inline-start" />
            {t("print")}
          </Button>
        </div>
        <article className="rounded-[1.5rem] bg-card px-6 py-8 text-[15px] leading-relaxed shadow-(--shadow-raised) ring-1 ring-foreground/[0.04] sm:px-12 sm:py-12 dark:ring-white/[0.07] print:rounded-none print:p-0 print:shadow-none print:ring-0">
          <h2 className="text-center text-xl font-semibold tracking-[-0.02em]">{title}</h2>
          <div className="mt-8 space-y-6">
            {sections.map((s) => (
              <section key={s.heading}>
                <h3 className="font-semibold">{s.heading}</h3>
                <p className="mt-1.5 text-pretty whitespace-pre-line text-foreground/85">{s.body}</p>
              </section>
            ))}
          </div>
          <p className="mt-10 whitespace-pre-line text-foreground/85">{t("doc.sign", v)}</p>
        </article>
      </div>
    </div>
  );
}
