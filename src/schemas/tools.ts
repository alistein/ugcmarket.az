import { z } from "zod";
import { Locale } from "./common";
import { SocialUsername } from "./creator";
import { CreatorCategory, ENABLED_PRICE_FORMATS } from "./taxonomy";

/**
 * Free SEO tools (/tools): price calculator, media kit maker, templates, size guide.
 * Signed-out visitors use them; nothing here is stored.
 */

/** Follower groups of the price calculator; index = `bucket` from `price_benchmarks()`. */
export const FOLLOWER_BUCKETS = [
  { min: 0, max: 5_000 },
  { min: 5_000, max: 20_000 },
  { min: 20_000, max: 50_000 },
  { min: 50_000, max: 100_000 },
  { min: 100_000, max: null },
] as const;

export const bucketOf = (followers: number) =>
  FOLLOWER_BUCKETS.findIndex((b) => followers >= b.min && (b.max === null || followers < b.max));

/** One group of what creators ask (AZN, rounded). Only groups with 5+ prices exist. */
export type PriceBenchmark = {
  format: (typeof ENABLED_PRICE_FORMATS)[number];
  bucket: number;
  n: number;
  p25: number;
  p50: number;
  p75: number;
};

/** Optional whole number: an empty field is "not given", not 0. */
const OptionalCount = (max: number) =>
  z.preprocess(
    (v) => (v === "" || v === null ? undefined : v),
    z.coerce
      .number({ error: "validation.number" })
      .int("validation.number")
      .min(0, "validation.number")
      .max(max, "validation.number")
      .optional(),
  );

/** Media kit maker: the form and the PNG request. */
export const MediaKitInput = z.object({
  name: z.string().trim().min(1, "validation.required").max(40, "validation.tooLong"),
  handle: SocialUsername,
  city: z.string().trim().max(30, "validation.tooLong").optional(),
  categories: z.array(CreatorCategory).max(3),
  followers: z.preprocess(
    (v) => (v === "" || v === null ? undefined : v),
    z.coerce
      .number({ error: "validation.required" })
      .int("validation.number")
      .min(1, "validation.number")
      .max(100_000_000, "validation.number"),
  ),
  avg_views: OptionalCount(100_000_000),
  about: z.string().trim().max(140, "validation.tooLong").optional(),
  prices: z.object({
    reels: OptionalCount(100_000),
    stories: OptionalCount(100_000),
    post: OptionalCount(100_000),
  }),
  locale: Locale,
});
export type MediaKitInput = z.infer<typeof MediaKitInput>;
/** react-hook-form's raw values (numbers typed as text before coercion). */
export type MediaKitForm = z.input<typeof MediaKitInput>;
