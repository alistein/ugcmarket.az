import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { BRAND_NOTIFICATIONS } from "@/schemas/notifications";
import { buildBrandNotification, buildBrandSummary, SUMMARY_TOP } from "./brand-notify";

const LANGS = ["az", "ru", "en"] as const;
const ID = "11111111-2222-3333-4444-555555555555";
const TITLE = "Yay kolleksiyası <b>üçün</b> video";
const NAME = "Aysel <i>M</i>";

describe("brand notification e-mails", () => {
  for (const kind of BRAND_NOTIFICATIONS)
    for (const lang of LANGS)
      it(`${kind} (${lang}) follows the copy rules`, () => {
        const mail = buildBrandNotification({
          kind,
          lang,
          title: TITLE,
          name: NAME,
          campaignId: ID,
          applicationId: ID,
        });
        expect(mail.subject).toContain(kind === "team_joined" ? NAME : TITLE);
        expect(mail.subject + mail.html + mail.text).not.toContain("\u2014");
        // No closing period: checked with a title that itself ends without one.
        expect(mail.subject.trim()).not.toMatch(/\.$/);
        for (const line of mail.text.split("\n").filter((l) => l && !l.includes("http")))
          expect(line.trim(), line).not.toMatch(/\.$/);
        // The title is user text: escaped in HTML.
        expect(mail.html).not.toContain("<b>üçün</b>");
        expect(mail.html).not.toContain("<i>M</i>");
        if (kind !== "team_joined") expect(mail.html).toContain("&lt;b&gt;üçün&lt;/b&gt;");
      });

  it("falls back to a neutral name when there is none", () => {
    const p = buildBrandNotification({ kind: "post_submitted", lang: "az", title: TITLE, applicationId: ID });
    expect(p.text.startsWith("Kreator ")).toBe(true);
    const t = buildBrandNotification({ kind: "team_joined", lang: "en" });
    expect(t.subject).toBe("A new member joined your team");
  });

  it("links to the listing's applications and to the listing, in the reader's language", () => {
    const a = buildBrandNotification({ kind: "new_application", lang: "ru", title: TITLE, campaignId: ID });
    expect(a.url).toMatch(new RegExp(`/ru/brand/applications\\?campaign=${ID}$`));
    expect(a.text).toContain(a.url);
    const d = buildBrandNotification({ kind: "deadline_soon", lang: "az", title: TITLE, campaignId: ID });
    expect(d.url).toMatch(new RegExp(`/az/brand/campaigns\\?open=${ID}$`));
    expect(d.html).toContain(`open=${ID}`);
    const p = buildBrandNotification({ kind: "post_submitted", lang: "en", applicationId: ID });
    expect(p.url).toMatch(new RegExp(`/en/brand/applications\\?open=${ID}$`));
    expect(buildBrandNotification({ kind: "team_joined", lang: "az" }).url).toMatch(/\/az\/brand\/team$/);
  });

  it("a listing about to end: 3 days or 1, and who still waits for an answer", () => {
    const base = { kind: "deadline_soon", title: TITLE, campaignId: ID } as const;
    for (const lang of ["az", "ru", "en"] as const) {
      const three = buildBrandNotification({ ...base, lang });
      const one = buildBrandNotification({ ...base, lang, daysLeft: 1, waiting: 5 });
      expect(three.subject).toContain("3");
      expect(one.subject).toContain("1");
      expect(three.text).not.toMatch(/avtomatik|автоматически|automatically/);
      expect(one.text).toMatch(/avtomatik|автоматически|automatically/);
      expect(one.text).toContain("5");
      // Somebody waits: the button opens them.
      expect(one.url).toMatch(new RegExp(`/${lang}/brand/applications\\?campaign=${ID}$`));
      expect(one.text + one.html).not.toContain("\u2014");
    }
    const ru = (waiting: number) =>
      buildBrandNotification({ ...base, lang: "ru", daysLeft: 1, waiting }).text;
    expect(ru(1)).toContain("ждёт ещё 1 отклик.");
    expect(ru(3)).toContain("ждут ещё 3 отклика.");
    expect(ru(12)).toContain("ждут ещё 12 откликов.");
  });

  it("links to the reader's own settings and sends one-click unsubscribe headers", () => {
    const TOKEN = "99999999-8888-7777-6666-555555555555";
    const a = buildBrandNotification({
      kind: "new_application",
      lang: "az",
      title: TITLE,
      campaignId: ID,
      token: TOKEN,
    });
    expect(a.html).toContain(`/az/email-settings/${TOKEN}`);
    expect(a.text).toContain(`Bildiriş parametrləri: `);
    expect(a.headers["List-Unsubscribe"]).toMatch(
      new RegExp(`/api/email-settings/${TOKEN}/unsubscribe\\?kind=new_application>$`),
    );
    expect(a.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    const none = buildBrandNotification({ kind: "team_joined", lang: "en" });
    expect(none.headers).toEqual({});
    expect(none.html).not.toContain("email-settings");
  });

  it("says when it is the last new-application e-mail of the day", () => {
    const vars = { kind: "new_application" as const, title: TITLE, campaignId: ID };
    expect(buildBrandNotification({ ...vars, lang: "az", last: true }).text).toContain(
      "bugünkü sonuncu məktubdur",
    );
    expect(buildBrandNotification({ ...vars, lang: "ru", last: true }).text).toContain("последнее письмо");
    expect(buildBrandNotification({ ...vars, lang: "en" }).text).not.toContain("last email");
    // The old "one a day per listing" note is gone from application e-mails.
    expect(buildBrandNotification({ ...vars, lang: "az" }).text).not.toContain("gündə ən çox bir");
  });
});

describe("daily summary e-mail", () => {
  const listings = [
    { title: "Kafe", count: 1 },
    { title: TITLE, count: 4 },
    { title: null, count: 2 },
  ];

  for (const lang of LANGS)
    it(`(${lang}) follows the copy rules, most applications first`, () => {
      const mail = buildBrandSummary({ lang, listings, token: ID });
      expect(mail.subject).toContain("7");
      expect(mail.subject + mail.html + mail.text).not.toContain("\u2014");
      for (const line of mail.text.split("\n").filter((l) => l && !l.includes("http")))
        expect(line.trim(), line).not.toMatch(/\.$/);
      expect(mail.html).not.toContain("<b>üçün</b>");
      const lines = mail.text.split("\n");
      expect(lines.findIndex((l) => l.includes(": 4"))).toBeLessThan(
        lines.findIndex((l) => l.includes(": 1")),
      );
      expect(mail.headers["List-Unsubscribe"]).toContain("kind=daily_summary");
      expect(mail.url).toMatch(new RegExp(`/${lang}/brand/applications$`));
    });

  it("uses Russian and English plurals", () => {
    expect(buildBrandSummary({ lang: "ru", listings: [{ title: "A", count: 1 }] }).subject).toBe(
      "Сегодня 1 новый отклик",
    );
    expect(buildBrandSummary({ lang: "ru", listings: [{ title: "A", count: 3 }] }).subject).toBe(
      "Сегодня 3 новых отклика",
    );
    expect(buildBrandSummary({ lang: "ru", listings: [{ title: "A", count: 11 }] }).subject).toBe(
      "Сегодня 11 новых откликов",
    );
    expect(buildBrandSummary({ lang: "en", listings: [{ title: "A", count: 1 }] }).subject).toBe(
      "1 new application today",
    );
  });

  it("names the top listings and counts the rest in one line", () => {
    const many = Array.from({ length: SUMMARY_TOP + 3 }, (_, i) => ({ title: `L${i}`, count: 1 }));
    const mail = buildBrandSummary({ lang: "az", listings: many });
    expect(mail.text).toContain("və daha 3 elan");
    expect(mail.text).not.toContain(`L${SUMMARY_TOP + 2}`);
  });
});
