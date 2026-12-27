import "server-only";
import { serverEnv } from "@/server/env";
import { alertApifyCredit, isApifyCreditError } from "./apify-credit";
import { fetchJson } from "./types";

/** Run an Apify actor and wait for its items. A refusal for lack of credit also alerts the founders. */
export async function runApifyActor<T>(provider: string, actor: string, input: unknown): Promise<T[]> {
  const url = new URL(`https://api.apify.com/v2/acts/${actor.replace("/", "~")}/run-sync-get-dataset-items`);
  url.searchParams.set("token", serverEnv.apifyToken);
  try {
    return await fetchJson<T[]>(
      provider,
      url.toString(),
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) },
      120_000,
    );
  } catch (e) {
    if (isApifyCreditError((e as Error).message)) await alertApifyCredit({ refused: true });
    throw e;
  }
}
