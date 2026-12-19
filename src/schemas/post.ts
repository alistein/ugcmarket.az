import { z } from "zod";
import { checkPortfolioUrl } from "./creator";

/**
 * The video link a creator adds once the brand accepted them (spec "Collaboration video"). One field,
 * the Reel's link, checked exactly like a portfolio link (same parser, same issue keys on `url`). The
 * numbers are never typed: they come from the portfolio stats pipeline.
 */
export const PostLinkInput = z
  .object({
    application_id: z.uuid(),
    url: z.string().max(500, "validation.tooLong"),
  })
  .transform((v, ctx) => {
    const checked = checkPortfolioUrl(v.url);
    if (!checked.ok) {
      ctx.addIssue({ code: "custom", path: ["url"], message: checked.issue });
      return z.NEVER;
    }
    return {
      application_id: v.application_id,
      url: checked.url,
      network: checked.network,
      account: checked.account,
      shared: checked.shared,
    };
  });
export type PostLinkInput = z.input<typeof PostLinkInput>;
export type PostLink = z.output<typeof PostLinkInput>;

/**
 * The application's video wherever it is shown (the creator's Müraciətlərim, the brand's inbox).
 * Numbers come from the linked portfolio item's stats while it exists, otherwise from the snapshot taken
 * when the creator removed it from the portfolio.
 */
export type ApplicationPost = {
  id: string;
  /** Stored form, https://www.instagram.com/reel/ID/ */
  url: string;
  /** When this link was sent (a replaced link gets a new date). */
  created_at: string;
  thumbnail_url: string | null;
  views: number | null;
  likes: number | null;
  comments: number | null;
  posted_at: string | null;
  /** When the numbers were read (the portfolio stats' fetched_at, or the snapshot). */
  stats_at: string | null;
  /** The linked portfolio item still exists. */
  in_portfolio: boolean;
  /** Someone on the brand's team opened the video. */
  seen_by_brand_at: string | null;
};

/** POST /api/posts/:id/seen */
export type PostSeen = { id: string; seen_by_brand_at: string | null };
