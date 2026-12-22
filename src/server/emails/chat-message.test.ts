import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { EMAIL_SETTINGS_KINDS } from "@/schemas";
import { env } from "@/lib/env";
import { buildChatMessage, chatPath, excerpt } from "./chat-message";

const LANGS = ["az", "ru", "en"] as const;
const CHAT = "99999999-8888-7777-6666-555555555555";
const TOKEN = "11111111-2222-3333-4444-555555555555";
const base = {
  chatId: CHAT,
  sender: "Nur <Kafe>",
  title: 'Yay "menyu" & içkilər',
  kind: "text" as const,
  text: "Salam <script>alert(1)</script>\n\nnə vaxt başlayaq?",
  token: TOKEN,
};

describe("chat message e-mails", () => {
  for (const lang of LANGS)
    for (const side of ["brand", "creator"] as const)
      for (const kind of ["text", "video_request"] as const)
        it(`${side}, ${kind} (${lang}): copy rules, escaping, the chat link and the settings`, () => {
          const mail = buildChatMessage({ ...base, side, lang, kind });
          const all = mail.subject + mail.html + mail.text;
          expect(all).not.toContain("\u2014");
          expect(mail.subject).not.toMatch(/\.$|[\r\n]/);
          for (const line of mail.text.split("\n").filter((l) => l && !l.includes("http")))
            expect(line.trim(), line).not.toMatch(/\.$/);
          expect(mail.html).not.toContain("<script>");
          expect(mail.html).not.toContain("<Kafe>");
          expect(mail.subject).toContain("Nur Kafe");
          expect(mail.html).toContain("&quot;menyu&quot; &amp; içkilər");
          const page = side === "brand" ? "brand/messages" : "me/messages";
          expect(mail.url).toBe(`${env.siteUrl}/${lang}/${page}?chat=${CHAT}&from=email`);
          expect(mail.html).toContain(`?chat=${CHAT}&amp;from=email`);
          expect(mail.html).toContain(`/${lang}/email-settings/${TOKEN}`);
          expect(mail.headers["List-Unsubscribe"]).toContain(`${TOKEN}/unsubscribe?kind=chat_messages`);
          expect(mail.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
        });

  it("quotes at most 120 characters on one line, and never cuts an emoji", () => {
    expect(excerpt("  a\n\n b ")).toBe("a b");
    expect(excerpt("a".repeat(120))).toBe("a".repeat(120));
    expect(excerpt("a".repeat(121))).toBe(`${"a".repeat(120)}…`);
    expect(excerpt(`${"a".repeat(119)}👩‍👩‍👧b`)).toBe(`${"a".repeat(119)}👩‍👩‍👧…`);
    expect(
      buildChatMessage({ ...base, side: "brand", lang: "az", text: "b".repeat(500) }).text,
    ).not.toContain("b".repeat(121));
  });

  it("has no settings link without a token, and names for what is missing", () => {
    const mail = buildChatMessage({
      ...base,
      side: "creator",
      lang: "az",
      token: null,
      sender: "",
      title: null,
    });
    expect(mail.headers).toEqual({});
    expect(mail.html).not.toContain("email-settings");
    expect(mail.text).toContain("Brend «Adsız elan»");
  });

  it("marks only the e-mail's link, and can be unsubscribed from", () => {
    expect(chatPath("creator", "ru", CHAT)).toBe(`/ru/me/messages?chat=${CHAT}`);
    expect(EMAIL_SETTINGS_KINDS).toContain("chat_messages");
  });
});
