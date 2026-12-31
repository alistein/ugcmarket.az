import type { MyCreator } from "@/features/creators/hooks";
import { nameSlug, portfolioStats } from "@/lib/portfolio";
import { autoFolders, isAutoFolder } from "@/lib/portfolio-folders";
import {
  type FolderInput,
  type FolderUpdate,
  type Portfolio,
  PortfolioBrandInput,
  type PortfolioBrandUpdate,
  type PortfolioItemInput,
  type PortfolioItemUpdate,
  type PortfolioVideo,
} from "@/schemas";

/**
 * /api/creators/me and everything under it for the sample creator: the same answers as the real one, kept in
 * this tab's memory. Nothing reaches the server or the database, and a reload brings the sample back.
 */
export const SAMPLE_CREATOR = "/api/creators/me";
const PORTFOLIO = `${SAMPLE_CREATOR}/portfolio`;

/** The forms accept only real ids. `kind`: 1 videos, 2 folders, 3 brands. */
export const sampleId = (kind: 1 | 2 | 3, n: number) =>
  `${kind}0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** Every count on the page, from the videos themselves (portfolio-build.ts does it for real ones). */
export function recount(p: Omit<Portfolio, "stats">): Portfolio {
  const videos = new Map(p.videos.map((v) => [v.id, v]));
  return {
    ...p,
    brands: p.brands.map((b) => ({
      ...b,
      video_count: p.videos.filter((v) => v.brand_ids.includes(b.id)).length,
    })),
    folders: [...autoFolders(p.videos), ...p.folders.filter((f) => !isAutoFolder(f))].map((f) => {
      const items = f.item_ids.flatMap((id) => videos.get(id) ?? []);
      const stats = portfolioStats(items);
      return {
        ...f,
        item_ids: items.map((v) => v.id),
        video_count: items.length,
        total_views: stats.metric === "views" ? stats.total : null,
      };
    }),
    stats: {
      ...portfolioStats(p.videos),
      refreshed_at: p.videos.length ? new Date().toISOString() : null,
    },
  };
}

function slugOf(name: string, taken: string[]) {
  const base = nameSlug(name) || "portfolio";
  let slug = base;
  for (let n = 2; taken.includes(slug); n++) slug = `${base}-${n}`;
  return slug;
}

/** The same person as /api/creators/me tells it. No prices yet, so the profile is not complete. */
function profileOf(p: Portfolio, saved: Partial<MyCreator>): MyCreator {
  const { instagram, ...c } = p.creator;
  const ig = instagram && { network: "instagram" as const, handle: instagram.handle };
  return {
    ...c,
    gender: "female",
    birth_year: 1998,
    country: "AZ",
    languages: ["az"],
    skills: [],
    created_at: "2026-11-20T08:00:00Z",
    creator_socials: ig ? [{ ...ig, followers: 0, avg_views: null, verified: false }] : [],
    // Without a figure the check has run and found no such account.
    creator_social_stats: ig
      ? [
          {
            ...ig,
            followers: instagram.followers,
            posts: null,
            avg_views: null,
            avg_likes: null,
            source: null,
            fetched_at: instagram.followers == null ? null : "2026-12-20T09:30:00Z",
          },
        ]
      : [],
    creator_prices: [],
    portfolio_items: p.videos.map((v, position) => ({ ...v, position })),
    contact_instagram: null,
    contact_phone: "+994500000000",
    ...saved,
  };
}

export function createSampleApi(start: Portfolio, newVideo: (n: number) => PortfolioVideo) {
  let p = start;
  let profile: Partial<MyCreator> = {};
  let next = 100;
  const save = (patch: Partial<Portfolio>) => (p = recount({ ...p, ...patch }));
  /** Puts these videos, and only these, under a brand. */
  const setBrand = (id: string, items: string[]) =>
    p.videos.map((v) => ({
      ...v,
      brand_ids: [...v.brand_ids.filter((b) => b !== id), ...(items.includes(v.id) ? [id] : [])],
    }));

  /** `url` starts with SAMPLE_CREATOR. undefined: no such request. */
  function answer(method: string, url: string, json: unknown): unknown {
    if (!url.startsWith(PORTFOLIO)) {
      if (method === "PATCH") {
        const { prices, ...rest } = json as Partial<MyCreator> & { prices?: MyCreator["creator_prices"] };
        profile = { ...profile, ...rest, ...(prices && { creator_prices: prices }) };
        const { bio, avatar_url } = profileOf(p, profile);
        save({ creator: { ...p.creator, bio, avatar_url } });
      }
      return method === "POST" ? {} : profileOf(p, profile);
    }
    const [, first, id] = url.slice(PORTFOLIO.length).split("/");
    if (!first) {
      if (method === "GET") return p;
      const input = json as PortfolioItemInput;
      const v = newVideo(next++);
      const video = {
        ...v,
        url: input.url,
        title: input.title || v.title,
        own_title: input.title || null,
        brand_ids: input.brand_ids ?? [],
      };
      const into = input.folder_ids ?? p.folders.filter((f) => f.kind === "best").map((f) => f.id);
      save({
        videos: [video, ...p.videos],
        folders: p.folders.map((f) =>
          into.includes(f.id) ? { ...f, item_ids: [video.id, ...f.item_ids] } : f,
        ),
      });
      return { id: video.id };
    }

    if (first === "folders") {
      if (method === "POST") {
        const { name, description, item_ids } = json as FolderInput;
        const folder = {
          id: sampleId(2, next++),
          kind: null,
          name,
          slug: slugOf(
            name,
            p.folders.map((f) => f.slug),
          ),
          description: description || null,
          item_ids: item_ids ?? [],
          video_count: 0,
          total_views: null,
        };
        return { folder_id: folder.id, portfolio: save({ folders: [...p.folders, folder] }) };
      }
      if (method === "DELETE") return save({ folders: p.folders.filter((f) => f.id !== id) });
      const input = json as FolderUpdate;
      const others = p.folders.filter((f) => f.id !== id).map((f) => f.slug);
      return save({
        folders: p.folders.map((f) =>
          f.id !== id
            ? f
            : {
                ...f,
                ...input,
                description: input.description === undefined ? f.description : input.description || null,
                slug: input.name && input.name !== f.name ? slugOf(input.name, others) : f.slug,
              },
        ),
      });
    }

    if (first === "brands") {
      if (method === "POST") {
        const { instagram, item_ids = [] } = PortfolioBrandInput.parse(json);
        const brand = {
          id: sampleId(3, next++),
          name: instagram,
          avatar_url: null,
          handle: instagram,
          via_ugcmarket: false,
          editable: true,
          video_count: 0,
        };
        const videos = setBrand(brand.id, item_ids);
        return { brand_id: brand.id, portfolio: save({ brands: [...p.brands, brand], videos }) };
      }
      if (method === "DELETE")
        return save({ brands: p.brands.filter((b) => b.id !== id), videos: setBrand(id!, []) });
      const { name, item_ids } = json as PortfolioBrandUpdate;
      return save({
        brands: p.brands.map((b) => (b.id === id && name ? { ...b, name } : b)),
        videos: item_ids ? setBrand(id!, item_ids) : p.videos,
      });
    }

    if (method === "DELETE") return save({ videos: p.videos.filter((v) => v.id !== first) });
    const { title, folder_ids, brand_ids } = json as PortfolioItemUpdate;
    return save({
      videos: p.videos.map((v) =>
        v.id !== first
          ? v
          : {
              ...v,
              ...(title !== undefined && { own_title: title || null, title: title || v.caption }),
              brand_ids: brand_ids ?? v.brand_ids,
            },
      ),
      folders: folder_ids
        ? p.folders.map((f) => {
            const had = f.item_ids.includes(first);
            const has = folder_ids.includes(f.id);
            if (had === has) return f;
            return {
              ...f,
              item_ids: has ? [first, ...f.item_ids] : f.item_ids.filter((v) => v !== first),
            };
          })
        : p.folders,
    });
  }

  return answer;
}
