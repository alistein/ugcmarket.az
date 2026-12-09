import "server-only";
import { cacheLife } from "next/cache";
import { ENABLED_PRICE_FORMATS, type PriceBenchmark } from "@/schemas";
import { missing } from "@/server/db/missing";
import { createPublicClient } from "@/server/db/supabase";

/**
 * Free SEO tools (/tools). The price calculator reads only the aggregates of `price_benchmarks()`
 * (groups of 5+ prices, no creator or single price), the same for everyone: anonymous public
 * read, cached for an hour. Before the migration is applied the tool simply has no data.
 */
export async function priceBenchmarks(): Promise<PriceBenchmark[]> {
  "use cache";
  cacheLife("hours");
  const { data, error } = await createPublicClient().rpc("price_benchmarks");
  if (missing(error)) return [];
  if (error) throw error;
  const formats: readonly string[] = ENABLED_PRICE_FORMATS;
  return (data ?? [])
    .filter((r) => formats.includes(r.format))
    .map((r) => ({
      format: r.format as PriceBenchmark["format"],
      bucket: r.bucket,
      n: r.n,
      p25: Number(r.p25),
      p50: Number(r.p50),
      p75: Number(r.p75),
    }));
}
