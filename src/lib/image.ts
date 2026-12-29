import { env } from "./env";

/** Widths `/_next/image` accepts (Next's default imageSizes and deviceSizes) that our screens use. */
export type ThumbWidth = 64 | 128 | 256 | 640;

const PUBLIC_FILES = "/storage/v1/object/public/";

/**
 * A photo from our storage at the size the screen shows it: resized to WebP once by our own server
 * (`/_next/image`) and kept there, so storage sends each original rarely instead of on every view
 * (originals are large and slow on phones). Pass about twice the CSS width. Any other URL (blob previews, Google
 * photos) comes back as is. Saved files never change under the same URL, so they can be kept for long.
 */
export function thumb(url: string, width: ThumbWidth): string;
export function thumb(url: string | null | undefined, width: ThumbWidth): string | null | undefined;
export function thumb(url: string | null | undefined, width: ThumbWidth) {
  if (!url || !env.supabaseUrl || !url.startsWith(env.supabaseUrl + PUBLIC_FILES)) return url;
  return `/_next/image?url=${encodeURIComponent(url)}&w=${width}&q=75`;
}
