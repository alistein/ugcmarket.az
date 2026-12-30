import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { DynamicMarker } from "@/components/shared/dynamic-marker";
import { JsonLd } from "@/components/shared/json-ld";
import { campaignKeys } from "@/features/campaigns/keys";
import { toLocale, type Locale } from "@/i18n/routing";
import { abs, alternates, breadcrumbs } from "@/lib/seo";
import { getPublicCampaign } from "@/server/services/campaigns";
import { isSignedOut, Seeded } from "@/server/seo/prefetch";
import { CampaignDetailView } from "./view";

type Params = PageProps<"/[locale]/campaigns/[id]">["params"];

/**
 * AGREED EXCEPTIONS (wiki: project-structure, decisions/seo D1): server metadata for link
 * previews and search, and for signed-out visitors (bots) the page body is prefetched with the
 * same service the API uses, so search engines get real HTML. Signed-in visitors load via /api.
 */
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, id } = await params;
  const t = await getTranslations({ locale: toLocale(locale), namespace: "meta" });
  const campaign = await getPublicCampaign(id).catch(() => null);
  // Draft, paused, rejected or missing → generic + noindex (no data leak).
  if (!campaign) return { title: t("notFound"), robots: { index: false } };

  // Published listings are always complete (DB check); the types allow null for drafts.
  const name = campaign.title ?? t("notFound");
  const title = campaign.brand ? `${name} · ${campaign.brand.name}` : name;
  // One URL per listing for search engines, even when opened by an old id link.
  const path = `/campaigns/${campaign.slug ?? campaign.id}`;
  const description = (campaign.description ?? "").slice(0, 160);
  return {
    title,
    description,
    // Ended listings still open from links, but drop out of search (they take no applications).
    ...(campaign.ended && { robots: { index: false, follow: true } }),
    alternates: alternates(toLocale(locale), path),
    openGraph: { title, description, images: campaign.brand?.logo_url ? [campaign.brand.logo_url] : [] },
  };
}

/** End of the deadline day in Baku (UTC+4, no DST), for validThrough. */
const endOfBakuDay = (date: string) => `${date}T23:59:59+04:00`;

async function Prefetched({ params, children }: { params: Params; children: React.ReactNode }) {
  if (!(await isSignedOut())) return children;
  const { locale: raw, id } = await params;
  const campaign = await getPublicCampaign(id).catch(() => null);
  if (!campaign) return children;
  const locale: Locale = toLocale(raw);
  const t = await getTranslations({ locale, namespace: "taxonomy.cities" });
  const tb = await getTranslations({ locale, namespace: "board" });
  const path = `/${locale}/campaigns/${campaign.slug ?? campaign.id}`;
  const brandUrl = campaign.brand?.slug ? abs(`/${locale}/brands/${campaign.brand.slug}`) : undefined;

  // Same answer as GET /api/campaigns/[id] for a signed-out viewer (no follower check).
  const detail = { ...campaign, my_followers: null, below_min_followers: false, below_apply_level: false };
  const city = campaign.city && t.has(campaign.city as never) ? t(campaign.city as never) : null;

  const ld: object[] = [
    breadcrumbs([
      ["UGCMarket", `/${locale}`],
      [tb("metaTitle"), `/${locale}/campaigns`],
      [campaign.title ?? "", path],
    ]),
  ];
  if (!campaign.ended && campaign.title && campaign.deadline) {
    ld.push({
      "@context": "https://schema.org",
      "@type": "JobPosting",
      title: campaign.title,
      description: [campaign.description, campaign.requirements].filter(Boolean).join("\n\n"),
      datePosted: campaign.published_at ?? undefined,
      validThrough: endOfBakuDay(campaign.deadline),
      employmentType: "CONTRACTOR",
      directApply: false,
      url: abs(path),
      hiringOrganization: campaign.brand
        ? {
            "@type": "Organization",
            name: campaign.brand.name,
            ...(campaign.brand.logo_url && { logo: campaign.brand.logo_url }),
            ...(brandUrl && { sameAs: brandUrl }),
          }
        : undefined,
      ...(city
        ? {
            jobLocation: {
              "@type": "Place",
              address: { "@type": "PostalAddress", addressLocality: city, addressCountry: "AZ" },
            },
          }
        : {
            jobLocationType: "TELECOMMUTE",
            applicantLocationRequirements: { "@type": "Country", name: "Azerbaijan" },
          }),
    });
  }

  return (
    <>
      <JsonLd data={ld} />
      <Seeded entries={[[campaignKeys.detail(id, "out"), detail]]}>{children}</Seeded>
    </>
  );
}

export default function Page({ params }: { params: Params }) {
  // Suspense required: the view reads the URL (useParams) and the prefetch reads cookies.
  return (
    <>
      <DynamicMarker />
      <Suspense>
        <Prefetched params={params}>
          <CampaignDetailView />
        </Prefetched>
      </Suspense>
    </>
  );
}
