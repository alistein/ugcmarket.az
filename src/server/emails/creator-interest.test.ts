import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: () => {} }));
vi.mock("@/server/db/supabase", () => ({
  createAdminClient: () => ({}),
  createUserClient: async () => ({}),
}));

import {
  buildCreatorDigest,
  buildCreatorInterest,
  interestLine,
  ruPlural,
  sortItems,
  type InterestItem,
} from "./creator-interest";
import {
  bakuDate,
  daysUntil,
  digestOpen,
  groupByBrand,
  inSendWindow,
  pickListings,
  weekOf,
} from "@/server/services/creator-interest";

const LANGS = ["az", "ru", "en"] as const;
const TOKEN = "11111111-2222-3333-4444-555555555555";

const copyRules = (mail: { subject: string; html: string; text: string }) => {
  expect(mail.subject + mail.html + mail.text).not.toContain("\u2014");
  expect(mail.subject.trim()).not.toMatch(/\.$/);
  for (const line of mail.text.split("\n").filter((l) => l && !l.includes("http")))
    expect(line.trim(), line).not.toMatch(/\.$/);
};

const KAPITAL: InterestItem = {
  brand: "Kapital Bank",
  kinds: ["profile_viewed", "contacts_opened"],
  title: "Yay kolleksiyası",
};
const NUR: InterestItem = { brand: "Nur Kafe", kinds: ["application_opened"], title: "Yeni menyu" };
const common = { categories: ["food"], profilePercent: 80, token: TOKEN };

/** A UTC instant from a Baku wall time (UTC+4). */
const baku = (iso: string) => new Date(Date.parse(`${iso}+04:00`));

describe("interest e-mail", () => {
  for (const lang of LANGS) {
    it(`one brand (${lang}): subject leads with the strongest signal, may-contact line, unsubscribe`, () => {
      const mail = buildCreatorInterest({ lang, ...common, items: [KAPITAL] });
      copyRules(mail);
      expect(mail.subject).toContain("Kapital Bank");
      expect(mail.subject).toMatch(/əlaqə|контакты|contact details/);
      expect(mail.text).toMatch(/Instagram/);
      expect(mail.headers["List-Unsubscribe"]).toContain("kind=brand_interest");
      expect(mail.url).toContain(`/${lang}/campaigns/category/food`);
      expect(mail.text).toContain("80%");
    });

    it(`several brands (${lang}): one line each, strongest first, "and N more" subject`, () => {
      const mail = buildCreatorInterest({ lang, ...common, items: [NUR, KAPITAL] });
      copyRules(mail);
      expect(mail.subject.startsWith("Kapital Bank")).toBe(true);
      expect(mail.subject).toMatch(/1/);
      expect(mail.text.indexOf("Kapital Bank")).toBeLessThan(mail.text.indexOf("Nur Kafe"));
    });
  }

  it("names the listing once: inside the application line, else as a suffix", () => {
    expect(interestLine(NUR, "az")).toBe("Nur Kafe «Yeni menyu» elanına müraciətinizə baxıb");
    expect(interestLine(KAPITAL, "az")).toBe(
      "Kapital Bank əlaqə məlumatlarınızı açıb və profilinizə baxıb («Yay kolleksiyası» elanı)",
    );
    expect(interestLine({ ...KAPITAL, title: null }, "en")).toBe(
      "Kapital Bank opened your contact details and viewed your profile",
    );
  });

  it("escapes brand names in HTML", () => {
    const mail = buildCreatorInterest({ lang: "az", ...common, items: [{ ...NUR, brand: "<b>X</b>" }] });
    expect(mail.html).not.toContain("<b>X</b>");
    expect(mail.html).toContain("&lt;b&gt;X&lt;/b&gt;");
  });

  it("no profile line at 100%, no footer without a token", () => {
    const mail = buildCreatorInterest({
      lang: "en",
      categories: [],
      profilePercent: 100,
      token: null,
      items: [NUR],
    });
    expect(mail.text).not.toContain("Finish your profile");
    expect(mail.headers).toEqual({});
    expect(mail.url).toMatch(/\/en\/campaigns$/);
  });

  it("sorts brands by their strongest signal", () => {
    expect(sortItems([NUR, KAPITAL]).map((i) => i.brand)).toEqual(["Kapital Bank", "Nur Kafe"]);
  });
});

describe("weekly digest", () => {
  const listing = {
    title: "Yeni menyu",
    url: "https://www.ugcmarket.az/az/campaigns/yeni-menyu",
    brand: "Nur Kafe",
    pay: { type: "money", value: 150, currency: "AZN" },
    daysLeft: 5,
  };
  const none = { open: 0, accepted: 0, declined: 0 };

  it("nothing to say: no e-mail", () => {
    expect(
      buildCreatorDigest({
        lang: "az",
        ...common,
        interest: [],
        applications: { ...none, open: 3 },
        listings: [],
      }),
    ).toBeNull();
  });

  for (const lang of LANGS) {
    it(`full week (${lang}): interest subject, all sections, digest unsubscribe`, () => {
      const mail = buildCreatorDigest({
        lang,
        ...common,
        interest: [KAPITAL, NUR],
        applications: { open: 2, accepted: 1, declined: 0 },
        listings: [listing],
      })!;
      copyRules(mail);
      expect(mail.subject).toMatch(/2/);
      expect(mail.text).toContain("Kapital Bank");
      expect(mail.text).toContain("150 AZN");
      expect(mail.headers["List-Unsubscribe"]).toContain("kind=weekly_digest");
    });

    it(`quiet week (${lang}): new listings carry the subject`, () => {
      const mail = buildCreatorDigest({
        lang,
        ...common,
        interest: [],
        applications: none,
        listings: [listing],
      })!;
      copyRules(mail);
      expect(mail.subject).toMatch(/1/);
    });
  }

  it("lists at most 5 brands, then 'and N more'", () => {
    const many = Array.from({ length: 7 }, (_, i) => ({ ...NUR, brand: `Brand ${i}` }));
    const mail = buildCreatorDigest({
      lang: "en",
      ...common,
      interest: many,
      applications: none,
      listings: [],
    })!;
    expect(mail.text).toContain("Brand 4");
    expect(mail.text).not.toContain("Brand 5");
    expect(mail.text).toContain("and 2 more brands");
  });
});

describe("Russian plural", () => {
  it.each([
    [1, "бренд"],
    [2, "бренда"],
    [5, "брендов"],
    [11, "брендов"],
    [21, "бренд"],
    [24, "бренда"],
  ])("%i %s", (n, word) => expect(ruPlural(n, "бренд", "бренда", "брендов")).toBe(word));
});

describe("timing (Baku)", () => {
  it("send window is 10:00 to 21:00", () => {
    expect(inSendWindow(baku("2026-12-09T09:59:00"))).toBe(false);
    expect(inSendWindow(baku("2026-12-09T10:00:00"))).toBe(true);
    expect(inSendWindow(baku("2026-12-09T20:59:00"))).toBe(true);
    expect(inSendWindow(baku("2026-12-09T21:00:00"))).toBe(false);
  });

  it("the digest opens Monday 11:00 and catches up on Tuesday", () => {
    expect(digestOpen(baku("2026-12-14T10:45:00"))).toBe(false); // Monday, too early
    expect(digestOpen(baku("2026-12-14T11:00:00"))).toBe(true);
    expect(digestOpen(baku("2026-12-15T10:15:00"))).toBe(true); // Tuesday
    expect(digestOpen(baku("2026-12-16T12:00:00"))).toBe(false); // Wednesday
  });

  it("week is the Baku Monday, also late on Sunday UTC", () => {
    expect(weekOf(baku("2026-12-14T11:00:00"))).toBe("2026-12-14");
    expect(weekOf(baku("2026-12-20T23:30:00"))).toBe("2026-12-14");
    expect(weekOf(baku("2026-12-21T00:30:00"))).toBe("2026-12-21");
    expect(bakuDate(baku("2026-12-21T02:00:00"))).toBe("2026-12-21");
  });

  it("days until a deadline count Baku days", () => {
    expect(daysUntil("2026-12-14", baku("2026-12-14T23:00:00"))).toBe(0);
    expect(daysUntil("2026-12-19", baku("2026-12-14T01:00:00"))).toBe(5);
  });
});

describe("grouping and picking", () => {
  const row = (brand_id: string, kind: string, title: string | null) => ({
    id: `${brand_id}-${kind}`,
    creator_id: "c",
    brand_id,
    kind,
    created_at: "2026-12-09T10:00:00Z",
    handled: null,
    brand: { name: brand_id.toUpperCase(), review_status: "approved" },
    campaign: title ? { title } : null,
  });

  it("one item per brand with its kinds and first listing", () => {
    const items = groupByBrand([
      row("a", "profile_viewed", null),
      row("a", "contacts_opened", "Yay"),
      row("a", "profile_viewed", null),
      row("b", "application_opened", "Menyu"),
    ]);
    expect(items).toEqual([
      { brand: "A", kinds: ["profile_viewed", "contacts_opened"], title: "Yay" },
      { brand: "B", kinds: ["application_opened"], title: "Menyu" },
    ]);
  });

  it("listings: fitting first, applied ones out, any when nothing fits", () => {
    const l = (id: string, category: string, city: string | null) => ({
      id,
      slug: null,
      title: id,
      category,
      city,
      deadline: "2026-12-30",
      compensation_type: "money",
      compensation_value: 100,
      currency: "AZN",
      brand: null,
    });
    const all = [
      l("1", "food", "baku"),
      l("2", "beauty", null),
      l("3", "food", "ganja"),
      l("4", "food", null),
    ];
    expect(pickListings(all, ["food"], "baku", new Set(["4"])).map((x) => x.id)).toEqual(["1"]);
    expect(pickListings(all, ["tech"], "baku", new Set()).map((x) => x.id)).toEqual(["1", "2", "3", "4"]);
  });
});
