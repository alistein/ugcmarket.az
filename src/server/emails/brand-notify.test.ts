import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { BRAND_NOTIFICATIONS } from "@/schemas/notifications";
import { buildBrandNotification } from "./brand-notify";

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
});
