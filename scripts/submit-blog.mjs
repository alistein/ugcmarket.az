#!/usr/bin/env node
/**
 * Tells search engines about blog articles after they go live (wiki decisions/blog-strategy,
 * "Submission"). Run by .github/workflows/blog-indexing.yml on every push to main that touches
 * content/blog, or by hand.
 *
 *   node scripts/submit-blog.mjs --range <before>..<after>   articles changed between two commits
 *   node scripts/submit-blog.mjs --all                       every article
 *   add --dry-run to print what would be sent
 *
 * 1. Waits until the new article URLs answer 200 on the live site (Vercel deploys after the push).
 * 2. IndexNow (Bing, Yandex, Seznam…): the changed articles plus the three /blog index pages.
 * 3. Google: resubmits /sitemap.xml through the Search Console API. Google has no IndexNow and
 *    its Indexing API is only for job and live-stream pages, so the sitemap is the supported way.
 *    Needs GSC_SERVICE_ACCOUNT_JSON (a service account added as a user of the property);
 *    without it this step is skipped.
 *
 * Env: SITE_URL (default https://ugcmarket.az), GSC_SITE_URL (the property: "sc-domain:ugcmarket.az"
 * for a domain property, "https://ugcmarket.az/" for a URL-prefix one; default the domain one).
 * Node built-ins only, so CI needs no install.
 */
import { execFileSync } from "node:child_process";
import { createSign } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

const INDEXNOW_KEY = "7355eb0ddc4b967d8b820bfe5cc1656b"; // same as src/server/seo/indexnow.ts
const LOCALES = ["az", "ru", "en"];
const SITE = (process.env.SITE_URL || "https://ugcmarket.az").replace(/\/$/, "");
const GSC_SITE = process.env.GSC_SITE_URL || `sc-domain:${new URL(SITE).host}`;

const args = process.argv.slice(2);
const dry = args.includes("--dry-run");
const all = args.includes("--all");
const range = args[args.indexOf("--range") + 1];
if (!all && !(args.includes("--range") && range?.includes(".."))) {
  console.error("usage: submit-blog.mjs (--range <before>..<after> | --all) [--dry-run]");
  process.exit(2);
}

const git = (...a) => execFileSync("git", a, { encoding: "utf8" }).trim();

/** content/blog/<id>/<locale>.md files that were added or changed (not deleted). */
function changedFiles() {
  if (all) {
    return git("ls-files", "content/blog")
      .split("\n")
      .filter((f) => /^content\/blog\/[^/]+\/(az|ru|en)\.md$/.test(f));
  }
  const [before, after] = range.split("..");
  // A new branch has no "before" commit (all zeros): nothing to compare against.
  if (/^0+$/.test(before)) return [];
  return git("diff", "--name-only", "--diff-filter=AM", before, after, "--", "content/blog")
    .split("\n")
    .filter((f) => /^content\/blog\/[^/]+\/(az|ru|en)\.md$/.test(f));
}

/** The live URL of an article file, from its front matter slug. */
function urlOf(file) {
  if (!existsSync(file)) return null;
  const locale = file.split("/").at(-1).replace(".md", "");
  const slug = readFileSync(file, "utf8")
    .match(/^---\n[\s\S]*?^slug:\s*(.+)$/m)?.[1]
    ?.trim();
  return slug ? `${SITE}/${locale}/blog/${slug}` : null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Polls until every URL answers 200, up to `minutes`. Returns the ones still failing. */
async function waitLive(urls, minutes = 15) {
  const deadline = Date.now() + minutes * 60_000;
  let pending = urls;
  while (pending.length && Date.now() < deadline) {
    const codes = await Promise.all(
      pending.map((u) =>
        fetch(u, { method: "HEAD", redirect: "manual" })
          .then((r) => r.status)
          .catch(() => 0),
      ),
    );
    pending = pending.filter((_, i) => codes[i] !== 200);
    if (pending.length) await sleep(20_000);
  }
  return pending;
}

async function indexNow(urls) {
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      host: new URL(SITE).host,
      key: INDEXNOW_KEY,
      keyLocation: `${SITE}/${INDEXNOW_KEY}.txt`,
      urlList: urls,
    }),
  });
  // 200 and 202 both mean accepted.
  if (res.status !== 200 && res.status !== 202) {
    throw new Error(`IndexNow HTTP ${res.status}: ${await res.text()}`);
  }
  return res.status;
}

const b64url = (v) => Buffer.from(v).toString("base64url");

/** OAuth access token for a service account (JWT bearer grant), no Google SDK needed. */
async function googleToken({ client_email, private_key }) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(
    JSON.stringify({
      iss: client_email,
      scope: "https://www.googleapis.com/auth/webmasters",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  );
  const signature = createSign("RSA-SHA256").update(`${head}.${claims}`).sign(private_key, "base64url");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${head}.${claims}.${signature}`,
    }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`Google token HTTP ${res.status}: ${JSON.stringify(body)}`);
  return body.access_token;
}

/** Search Console: (re)submit the sitemap. Google then recrawls it on its own schedule. */
async function submitSitemap(account) {
  const token = await googleToken(account);
  const sitemap = `${SITE}/sitemap.xml`;
  const url = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(GSC_SITE)}/sitemaps/${encodeURIComponent(sitemap)}`;
  const res = await fetch(url, { method: "PUT", headers: { authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`Search Console HTTP ${res.status}: ${await res.text()}`);
  return sitemap;
}

const articles = [...new Set(changedFiles().map(urlOf).filter(Boolean))];
if (articles.length === 0) {
  console.log("No added or changed articles. Nothing to submit");
  process.exit(0);
}
const urls = [...articles, ...LOCALES.map((l) => `${SITE}/${l}/blog`)];
console.log(`${articles.length} article URL(s):\n${articles.join("\n")}`);

if (dry) {
  console.log(`\n--dry-run: would wait for them to be live, send ${urls.length} URLs to IndexNow and`);
  console.log(`resubmit ${SITE}/sitemap.xml to Search Console property ${GSC_SITE}`);
  process.exit(0);
}

let failed = false;

const notLive = await waitLive(articles);
if (notLive.length) {
  console.error(`Not live after waiting, left out:\n${notLive.join("\n")}`);
  failed = true;
}
const live = urls.filter((u) => !notLive.includes(u));

try {
  console.log(`IndexNow: HTTP ${await indexNow(live)} for ${live.length} URLs`);
} catch (e) {
  console.error(String(e));
  failed = true;
}

const raw = process.env.GSC_SERVICE_ACCOUNT_JSON;
if (!raw) {
  console.log("Search Console: skipped (GSC_SERVICE_ACCOUNT_JSON is not set)");
} else {
  try {
    console.log(`Search Console: resubmitted ${await submitSitemap(JSON.parse(raw))} to ${GSC_SITE}`);
  } catch (e) {
    console.error(String(e));
    failed = true;
  }
}

process.exit(failed ? 1 : 0);
