import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { ApplicationReviewInput } from "@/schemas/application";
import {
  brandFrom,
  buildApplicationResult,
  cleanSenderName,
  firstName,
  REASON_TEXT,
} from "./application-result";
import { bakuDayStart } from "./log";
import { env } from "@/lib/env";

const LANGS = ["az", "ru", "en"] as const;
const TOKEN = "11111111-2222-3333-4444-555555555555";
const APP = "99999999-8888-7777-6666-555555555555";
const BRAND = {
  name: "Nur <Kafe>",
  logo_url: "https://x.supabase.co/storage/v1/object/public/logos/a.png",
  instagram: "nurkafe",
};

const copyRules = (mail: { subject: string; html: string; text: string }) => {
  expect(mail.subject + mail.html + mail.text).not.toContain("\u2014");
  expect(mail.subject.trim()).not.toMatch(/\.$/);
  for (const line of mail.text.split("\n").filter((l) => l && !l.includes("http")))
    expect(line.trim(), line).not.toMatch(/\.$/);
};

describe("application result e-mails", () => {
  it.each(LANGS)("the listing ended with no decision (%s): says so, blames nobody, no numbers", (lang) => {
    const mail = buildApplicationResult({
      result: "declined",
      reason: "expired",
      lang,
      brand: BRAND,
      title: "Yay",
      applicationId: APP,
      creatorName: "Aysel Məmmədova",
      applied: 350,
      chosen: 10,
      token: TOKEN,
    });
    copyRules(mail);
    expect(mail.text).toContain("Aysel");
    expect(mail.text).toContain("Yay");
    expect(mail.text).toMatch(/avtomatik|автоматически|automatically/);
    expect(mail.text).not.toMatch(/350|başqa kreator|других креаторов|other creators/);
    const usual = buildApplicationResult({
      result: "declined",
      lang,
      brand: BRAND,
      title: "Yay",
      applicationId: APP,
      token: TOKEN,
    });
    expect(mail.subject).not.toBe(usual.subject);
    expect(mail.url).toBe(usual.url);
  });

  for (const lang of LANGS) {
    it(`accepted (${lang}): from the team, steps, button to the application, the brand's Instagram`, () => {
      const mail = buildApplicationResult({
        result: "accepted",
        lang,
        brand: BRAND,
        title: "Yay",
        applicationId: APP,
        creatorName: "Aysel Məmmədova",
        token: TOKEN,
      });
      copyRules(mail);
      expect(mail.html + mail.text).not.toMatch(/\p{Extended_Pictographic}/u);
      // The main button opens Müraciətlərim on this application.
      expect(mail.url).toBe(`${env.siteUrl}/${lang}/me/applications?open=${APP}`);
      expect(mail.html).toContain(`/${lang}/me/applications?open=${APP}`);
      expect(mail.text).toContain("Aysel");
      expect(mail.text).toContain("Nur Kafe");
      expect(mail.text).toMatch(/^1\. /m);
      expect(mail.text).toMatch(/^3\. /m);
      // The brand's Instagram is step 1, never a phone.
      expect(mail.html).toContain("https://www.instagram.com/nurkafe/");
      expect(mail.text).toContain("@nurkafe");
      expect(mail.html).not.toContain("tel:");
      // Few applicants: no numbers.
      expect(mail.text).not.toMatch(/kreator arasından|Из \d|Out of/);
      // From the UGCMarket team: its chip, not the brand's header; the brand name is escaped.
      expect(mail.html).toContain("ugcmarket-logo.png");
      expect(mail.html).not.toContain(BRAND.logo_url);
      expect(mail.html).not.toContain("<Kafe>");
      expect(mail.headers["List-Unsubscribe"]).toContain("kind=application_results");
    });

    it(`accepted (${lang}) with a chat: step 1 leads there, no Instagram`, () => {
      const mail = buildApplicationResult({
        result: "accepted",
        lang,
        brand: BRAND,
        title: "Yay",
        applicationId: APP,
        chat: true,
      });
      copyRules(mail);
      const chat = `${env.siteUrl}/${lang}/me/messages?chat=${APP}`;
      expect(mail.html).toContain(`href="${chat}"`);
      expect(mail.text).toContain(chat);
      expect(mail.html + mail.text).not.toMatch(/instagram|nurkafe/i);
      // The main button still leads to the application, where the video's link is added.
      expect(mail.url).toBe(`${env.siteUrl}/${lang}/me/applications?open=${APP}`);
      expect(mail.text).toMatch(/^3\. /m);
    });

    it(`accepted (${lang}): the real numbers`, () => {
      const mail = buildApplicationResult({
        result: "accepted",
        lang,
        brand: BRAND,
        title: "Yay",
        applicationId: APP,
        applied: 350,
        chosen: 10,
      });
      copyRules(mail);
      expect(mail.text).toContain("350");
      expect(mail.text).toMatch(/ 10[ ,]/);
    });

    it(`declined (${lang}): reason and note, link to the board`, () => {
      const mail = buildApplicationResult({
        result: "declined",
        lang,
        brand: { ...BRAND, instagram: null },
        title: "Yay",
        reason: "price",
        note: "Növbəti dəfə <b>mütləq</b>",
        creatorName: "Aysel Məmmədova",
        applied: 350,
        chosen: 10,
        token: TOKEN,
      });
      copyRules(mail);
      expect(mail.url).toContain(`/${lang}/campaigns`);
      expect(mail.text).toContain(REASON_TEXT.price[lang]);
      expect(mail.text).not.toMatch(/təəssüf|к сожалению|unfortunately/i);
      // From the UGCMarket team, with its chip, not the brand's header.
      expect(mail.html).toContain("ugcmarket-logo.png");
      expect(mail.html).not.toContain(BRAND.logo_url);
      expect(mail.text).toContain("Aysel");
      expect(mail.text).toContain("350");
      expect(mail.text).toMatch(/ 10 /);
      expect(mail.text).toContain("Növbəti dəfə <b>mütləq</b>");
      expect(mail.html).not.toContain("<b>mütləq</b>");
    });
  }

  it("other: only the note, no reason line", () => {
    const mail = buildApplicationResult({
      result: "declined",
      lang: "en",
      brand: BRAND,
      title: "Yay",
      reason: "other",
    });
    for (const reason of Object.values(REASON_TEXT)) expect(mail.text).not.toContain(reason.en);
    expect(mail.headers).toEqual({});
  });

  it("declined: small numbers and odd names stay out", () => {
    const mail = buildApplicationResult({
      result: "declined",
      lang: "az",
      brand: BRAND,
      title: "Yay",
      creatorName: "✨ninja_99",
      applied: 4,
      chosen: 0,
    });
    expect(mail.text).toContain("Salam!");
    expect(mail.text).toContain("Brend bu dəfə başqa kreatorlarla əməkdaşlığa qərar verib");
    expect(mail.text).not.toContain(" 4 ");
    expect(firstName("Aysel")).toBe("Aysel");
    expect(firstName("Nur Kafe")).toBe("Nur");
    expect(firstName(null)).toBeNull();
  });

  it("declined (ru): plural forms", () => {
    const mail = buildApplicationResult({
      result: "declined",
      lang: "ru",
      brand: BRAND,
      title: "Yay",
      applied: 21,
      chosen: 1,
    });
    expect(mail.text).toContain(
      "откликнулись 21 креатор, и в этот раз бренд решил работать с 1 другим креатором",
    );
  });

  it("accepted without Instagram skips the contact step, still the button", () => {
    const mail = buildApplicationResult({
      result: "accepted",
      lang: "az",
      brand: { ...BRAND, instagram: null },
      title: null,
    });
    expect(mail.html).not.toContain("instagram.com");
    expect(mail.html).toContain("/az/me/applications");
    expect(mail.text).toContain("Adsız elan");
    expect(mail.text).not.toMatch(/^3\. /m);
  });
});

describe("sender name", () => {
  it("strips header-breaking characters and caps the length", () => {
    expect(cleanSenderName('Nur "Kafe"\r\nBcc: x@y.z <a>')).toBe("Nur Kafe Bcc: x@y.z a");
    expect(cleanSenderName("a".repeat(80))).toHaveLength(60);
  });
  it("keeps our address", () => {
    expect(brandFrom("Nur Kafe", "UGCMarket <team@mail.ugcmarket.az>")).toBe(
      '"Nur Kafe via UGCMarket" <team@mail.ugcmarket.az>',
    );
    expect(brandFrom("<>", "UGCMarket <team@mail.ugcmarket.az>")).toBe("UGCMarket <team@mail.ugcmarket.az>");
  });
});

describe("decline input", () => {
  it("needs a reason", () => {
    expect(ApplicationReviewInput.safeParse({ brand_status: "declined" }).success).toBe(false);
    expect(
      ApplicationReviewInput.safeParse({ brand_status: "declined", decline_reason: "filled" }).success,
    ).toBe(true);
    expect(ApplicationReviewInput.safeParse({ brand_status: "accepted" }).success).toBe(true);
    expect(
      ApplicationReviewInput.safeParse({
        brand_status: "declined",
        decline_reason: "other",
        decline_note: "x".repeat(301),
      }).success,
    ).toBe(false);
  });
});

describe("Baku day", () => {
  it("starts at 20:00 UTC the day before", () => {
    expect(bakuDayStart(new Date("2026-12-08T19:59:00Z"))).toBe("2026-12-07T20:00:00.000Z");
    expect(bakuDayStart(new Date("2026-12-08T20:00:00Z"))).toBe("2026-12-08T20:00:00.000Z");
  });
});
