import "server-only";

/**
 * The fixed e-mail shell, copied from the admin panel (`ugcmarket-admin/server/emails/shell.ts`; keep the
 * two in step by hand): white page, 560px column, logo chip, Helvetica 15/1.7, coral links, signature.
 * Copy rules: no em dash, no closing period, formal siz / вы.
 */

export type EmailLang = "az" | "ru" | "en";

export const toEmailLang = (locale: string | null | undefined): EmailLang =>
  locale === "ru" || locale === "en" ? locale : "az";

export type BuiltEmail = { subject: string; html: string; text: string };

const LOGO_URL = "https://www.ugcmarket.az/brand/ugcmarket-logo.png";
const LINK_COLOR = "#D9472B";

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const SIGNATURE: Record<EmailLang, string> = {
  az: "UGCMarket komandası",
  ru: "Команда UGCMarket",
  en: "The UGCMarket team",
};

/** One body row, the same way the mail-service templates are built. */
export const row = (inner: string, gap = 20) => `<tr><td style="padding-bottom:${gap}px;">${inner}</td></tr>`;

/** The coral pill button. */
export const button = (label: string, url: string) =>
  `<a href="${escapeHtml(url)}" style="display:inline-block;padding:10px 22px;border-radius:999px;background:${LINK_COLOR};color:#ffffff;font-weight:bold;text-decoration:none;">${escapeHtml(label)}</a>`;

/** The brand's logo (when it has one) and name, in place of the UGCMarket chip. */
function senderHeader(sender: { name: string; logoUrl: string | null }) {
  const logo = sender.logoUrl
    ? `<td style="padding-right:12px;"><img src="${escapeHtml(sender.logoUrl)}" alt="" width="40" height="40" style="display:block;width:40px;height:40px;border:0;border-radius:10px;object-fit:cover;" /></td>`
    : "";
  return `        <tr><td style="padding-bottom:24px;">
          <table cellpadding="0" cellspacing="0" border="0"><tr>${logo}<td style="font-size:17px;font-weight:bold;">${escapeHtml(sender.name)}</td></tr></table>
        </td></tr>`;
}

export function shell(opts: {
  lang: EmailLang;
  subject: string;
  /** Hidden inbox preview line. */
  preheader?: string | null;
  /** Body rows (`row()` output), already escaped. */
  bodyHtml: string;
  /** Plain-text body. */
  bodyText: string;
  /**
   * An e-mail sent in a brand's name (application results): the brand's logo and name replace the
   * UGCMarket chip, and `signature` replaces the team signature. Main app only, not in the admin copy.
   */
  sender?: { name: string; logoUrl: string | null; signature: string };
  /** Replaces the team signature under the UGCMarket chip; lines split by "\n". Main app only. */
  signature?: string;
}): BuiltEmail {
  const { lang, subject, preheader, bodyHtml, bodyText, sender } = opts;
  const ownSignature = sender?.signature ?? opts.signature;
  const signature = ownSignature ? escapeHtml(ownSignature).replace(/\n/g, "<br />") : SIGNATURE[lang];
  const html = `<!DOCTYPE html>
<html lang="${lang}">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>${escapeHtml(subject)}</title>
<meta name="color-scheme" content="light dark" /><meta name="supported-color-schemes" content="light dark" />
</head>
<body style="margin:0;padding:0;background:#ffffff;font-family:Helvetica,Arial,sans-serif;color:#222222;">
${preheader ? `  <div style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:#ffffff;">${escapeHtml(preheader)}</div>\n` : ""}  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="padding:32px 16px;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;font-size:15px;line-height:1.7;">
${
  sender
    ? senderHeader(sender)
    : `        <tr><td style="padding-bottom:24px;">
          <table cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;">
            <tr><td bgcolor="#ffffff" style="padding:8px 12px;border:1px solid #e6e6e6;border-radius:10px;background-color:#ffffff;background-image:linear-gradient(#ffffff,#ffffff);">
              <img src="${LOGO_URL}" alt="UGCMarket" width="110" height="23" style="display:block;width:110px;height:23px;border:0;" />
            </td></tr>
          </table>
        </td></tr>`
}
${bodyHtml
  .split("\n")
  .filter(Boolean)
  .map((l) => `        ${l}`)
  .join("\n")}
        <tr><td style="padding-top:4px;padding-bottom:4px;">${signature}</td></tr>
        <tr><td style="font-size:13px;color:#888888;">ugcmarket.az</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  const text = [bodyText.trim(), "", ownSignature ?? SIGNATURE[lang], "ugcmarket.az"].join("\n").trim();
  return { subject, html, text };
}
