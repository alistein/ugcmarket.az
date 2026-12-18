/**
 * Instagram sometimes hands out an image on a regional cache node (`instagram.f<city>.fna.fbcdn.net`)
 * that only resolves inside that provider's network: from our servers the lookup fails (ENOTFOUND)
 * and the cover was lost. The same signed path is served by the global host, so that is the second try.
 */
export function globalImageUrl(source: string): string | null {
  try {
    const url = new URL(source);
    if (!/\.fna\.fbcdn\.net$/i.test(url.hostname)) return null;
    url.hostname = "scontent.cdninstagram.com";
    return url.toString();
  } catch {
    return null;
  }
}
