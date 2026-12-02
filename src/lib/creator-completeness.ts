/**
 * Creator profile completeness, 0–100: five sections, each counting the same, averaged (spec "Creator
 * Onboarding & Profile Completeness", Part 2). Pure, so the profile screens and the apply check (D7 of
 * "Profile completion nudges": a full profile is needed to apply) use the same formula. Callers pass only live networks (`onlyEnabledNetworks` on the client, the apply check on the server).
 * The admin keeps a copy in ugcmarket-admin `shared/completeness.ts`: change both together.
 */
export type CompletenessSource = {
  avatar_url: string | null;
  display_name: string | null;
  handle: string | null;
  birth_year: number | null;
  gender: string | null;
  city: string | null;
  bio: string | null;
  categories: string[];
  languages: string[];
  paid_open: boolean;
  barter_open: boolean;
  repost_open: boolean;
  shoot_options: string[];
  creator_socials: { network: string }[];
  portfolio_items: { network: string }[];
  creator_prices: unknown[];
  contact_phone: string | null;
};

export const PROFILE_SECTIONS = ["about", "content", "socials", "portfolio", "terms"] as const;
export type ProfileSection = (typeof PROFILE_SECTIONS)[number];

const share = (done: boolean[]) => Math.round((done.filter(Boolean).length / done.length) * 100);

export function creatorCompleteness(c: CompletenessSource) {
  const socials = c.creator_socials;
  const portfolio = c.portfolio_items;
  const sections: Record<ProfileSection, number> = {
    about: share(
      [c.avatar_url, c.display_name, c.handle, c.birth_year, c.gender, c.city, c.bio].map((v) => !!v),
    ),
    content: share([
      c.categories.length > 0,
      c.languages.length > 0,
      c.paid_open || c.barter_open || c.repost_open,
    ]),
    socials: share([socials.length > 0, !!c.contact_phone]),
    portfolio: Math.round((Math.min(portfolio.length, 3) / 3) * 100),
    terms: (c.creator_prices.length > 0 ? 50 : 0) + (c.shoot_options.length > 0 ? 50 : 0),
  };
  const values = Object.values(sections);
  return {
    sections,
    total: Math.round(values.reduce((a, b) => a + b, 0) / values.length),
    done: values.filter((v) => v === 100).length,
  };
}
