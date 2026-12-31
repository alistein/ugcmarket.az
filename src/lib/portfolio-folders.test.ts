import { describe, expect, it } from "vitest";
import type { Portfolio, PortfolioBrand, PortfolioFolder, PortfolioVideo } from "@/schemas";
import { portfolioStats } from "./portfolio";
import {
  ALL_VIDEOS_SLUG,
  autoFolders,
  brandToFill,
  COLLABS_SLUG,
  folderCards,
  folderPage,
  isAutoFolder,
  isReservedFolderName,
  publicPortfolio,
  showsBrands,
} from "./portfolio-folders";

/** Business decisions. LOCKED: edited or removed only when the founder says so (AGENTS.md). */

const video = (id: string, brand_ids: string[] = [], v: Partial<PortfolioVideo> = {}): PortfolioVideo => ({
  id,
  url: `https://www.instagram.com/reel/${id}/`,
  network: "instagram",
  title: null,
  own_title: null,
  caption: null,
  cover_url: null,
  views: 10,
  likes: null,
  comments: null,
  duration_seconds: null,
  posted_at: null,
  added_at: "2026-12-01T00:00:00Z",
  foreign: false,
  brand_page: false,
  via_ugcmarket: false,
  brand_ids,
  ...v,
});

const brand = (id: string, b: Partial<PortfolioBrand> = {}): Omit<PortfolioBrand, "video_count"> => ({
  id,
  name: id,
  avatar_url: null,
  handle: id,
  via_ugcmarket: false,
  editable: true,
  ...b,
});

const folder = (id: string, item_ids: string[], f: Partial<PortfolioFolder> = {}): PortfolioFolder => ({
  id,
  kind: null,
  name: id,
  slug: id,
  description: null,
  item_ids,
  video_count: item_ids.length,
  total_views: null,
  ...f,
});

/** A portfolio the way the server answers with it. */
function portfolio({
  videos = [],
  brands = [],
  folders = [],
  editable = true,
}: {
  videos?: PortfolioVideo[];
  brands?: Omit<PortfolioBrand, "video_count">[];
  folders?: PortfolioFolder[];
  editable?: boolean;
} = {}): Portfolio {
  return {
    creator: {
      id: "c",
      handle: "aysel",
      display_name: "Aysel",
      avatar_url: null,
      city: "baku",
      bio: null,
      categories: [],
      shoot_options: [],
      paid_open: true,
      barter_open: false,
      repost_open: false,
      review_status: "approved",
      instagram: null,
    },
    videos,
    stats: { ...portfolioStats(videos), refreshed_at: null },
    brands: brands.map((b) => ({
      ...b,
      video_count: videos.filter((v) => v.brand_ids.includes(b.id)).length,
    })),
    folders: [...autoFolders(videos), ...folders],
    editable,
  };
}

/** The row in short: "folder:<id>", "collabs-placeholder", "new". */
const row = (p: Portfolio, editing: boolean) =>
  folderCards(p, { editing }).map((c) => (c.type === "folder" ? `folder:${c.folder.id}` : c.type));

describe("folderCards: what the owner sees", () => {
  it("shows the placeholder to a creator without a video", () => {
    expect(row(portfolio(), true)).toEqual(["collabs-placeholder", "new"]);
  });
  // The creator who couldn't find "Əməkdaşlıqlar" (2026-12-30): five videos, one old folder, no brand.
  it("shows the placeholder first when there are videos and folders but no brand", () => {
    const p = portfolio({
      videos: ["a", "b", "c", "d", "e"].map((id) => video(id)),
      folders: [folder("best", ["a"], { kind: "best" })],
    });
    expect(row(p, true)).toEqual(["collabs-placeholder", "folder:best", "new"]);
    expect(folderCards(p, { editing: true })[0]).toEqual({ type: "collabs-placeholder", brand: null });
  });
  it("offers to choose videos when a brand was added without one", () => {
    const p = portfolio({ videos: [video("a")], brands: [brand("b1")] });
    expect(folderCards(p, { editing: true })[0]).toMatchObject({
      type: "collabs-placeholder",
      brand: { id: "b1" },
    });
  });
  it("puts the folder in the placeholder's place from the first linked video on", () => {
    const p = portfolio({ videos: [video("a", ["b1"])], brands: [brand("b1"), brand("b2")] });
    expect(row(p, true)).toEqual(["folder:collabs", "new"]);
  });
  it("counts a UGCMarket collaboration and a video on a brand's page as linked", () => {
    for (const v of [{ via_ugcmarket: true }, { brand_page: true }, { foreign: true, views: null }])
      expect(row(portfolio({ videos: [video("a", ["b1"], v)], brands: [brand("b1")] }), true)[0]).toBe(
        "folder:collabs",
      );
  });
  it("brings the placeholder back when the last video is taken off its brand", () => {
    expect(row(portfolio({ videos: [video("a", [])], brands: [brand("b1")] }), true)[0]).toBe(
      "collabs-placeholder",
    );
  });
  it("shows it also when a cached older answer has no such folder", () => {
    const p = portfolio({ videos: [video("a")] });
    p.folders = p.folders.filter((f) => f.kind !== "collabs");
    expect(row(p, true)).toEqual(["collabs-placeholder", "new"]);
  });
  it("lets them edit only their own folders, also empty ones", () => {
    const p = portfolio({
      videos: [video("a", ["b1"])],
      brands: [brand("b1")],
      folders: [folder("x", ["a"]), folder("y", [])],
    });
    const cards = folderCards(p, { editing: true }).filter((c) => c.type === "folder");
    expect(cards.map((c) => [c.folder.id, c.manageable])).toEqual([
      ["collabs", false],
      ["x", true],
      ["y", true],
    ]);
  });
  it("invites to nothing while the database can't save it", () => {
    expect(row(portfolio({ videos: [video("a")], editable: false }), true)).toEqual([]);
  });
});

describe("folderCards: what brands and visitors see", () => {
  it("never has the placeholder or the new tile, whether or not the answer was cut for them", () => {
    const p = portfolio({ videos: [video("a")], brands: [brand("b1")], folders: [folder("x", [])] });
    expect(row(publicPortfolio(p), false)).toEqual([]);
    expect(row(p, false)).toEqual([]);
  });
  it("has the folders with videos, and no '⋯'", () => {
    const p = portfolio({
      videos: [video("a", ["b1"])],
      brands: [brand("b1")],
      folders: [folder("x", ["a"]), folder("y", [])],
    });
    const cards = folderCards(publicPortfolio(p), { editing: false });
    expect(cards).toMatchObject([
      { folder: { id: "collabs" }, manageable: false },
      { folder: { id: "x" }, manageable: false },
    ]);
  });
});

describe("showsBrands", () => {
  it("is always there for the owner, also without a brand or a video", () => {
    expect(showsBrands(portfolio(), { editing: true })).toBe(true);
    expect(showsBrands(portfolio({ brands: [brand("b1")] }), { editing: true })).toBe(true);
  });
  it("is there for others only with a brand that has a video", () => {
    const seen = (p: Portfolio) => showsBrands(publicPortfolio(p), { editing: false });
    expect(seen(portfolio())).toBe(false);
    expect(seen(portfolio({ brands: [brand("b1")] }))).toBe(false);
    expect(seen(portfolio({ videos: [video("a", ["b1"])], brands: [brand("b1")] }))).toBe(true);
  });
  it("has no empty row while the database can't save a brand", () => {
    expect(showsBrands(portfolio({ editable: false }), { editing: true })).toBe(false);
  });
});

describe("brandToFill", () => {
  it("skips brands with videos and ones the creator can't edit", () => {
    const brands = [brand("full"), brand("ours", { editable: false }), brand("empty")];
    expect(brandToFill(portfolio({ videos: [video("a", ["full"])], brands }))?.id).toBe("empty");
    expect(brandToFill(portfolio({ brands: brands.slice(1, 2) }))).toBeNull();
    expect(brandToFill(portfolio())).toBeNull();
  });
});

describe("autoFolders", () => {
  const at = (n: number) => ({ views: 10 * n, posted_at: `2026-06-0${n}T00:00:00Z` });
  const videos = [video("a", ["b1"], at(1)), video("b", [], at(2)), video("c", ["b1", "b2"], at(3))];
  it("has every video, newest first", () => {
    const [all] = autoFolders(videos);
    expect(all).toMatchObject({ kind: "all", slug: ALL_VIDEOS_SLUG, video_count: 3, total_views: 60 });
    expect(all.item_ids).toEqual(["c", "b", "a"]);
  });
  it("collects the videos made for brands, one for two brands once", () => {
    const [, collabs] = autoFolders(videos);
    expect(collabs).toMatchObject({ kind: "collabs", slug: COLLABS_SLUG, video_count: 2, total_views: 40 });
    expect(collabs.item_ids).toEqual(["c", "a"]);
  });
  it("always has both, also empty", () => {
    expect(autoFolders([]).map((f) => [f.kind, f.video_count])).toEqual([
      ["all", 0],
      ["collabs", 0],
    ]);
    expect(autoFolders([]).every(isAutoFolder)).toBe(true);
    expect(isAutoFolder(folder("x", []))).toBe(false);
  });
  it("keeps its names to itself", () => {
    expect(isReservedFolderName("Əməkdaşlıqlar")).toBe(true);
    expect(isReservedFolderName(" bütün VİDEOLAR ")).toBe(true);
    expect(isReservedFolderName("Əməkdaşlıqlar 2")).toBe(false);
  });
});

describe("publicPortfolio", () => {
  it("hides empty folders and brands without a video", () => {
    const p = publicPortfolio(
      portfolio({
        videos: [video("a", ["b1"])],
        brands: [brand("b1"), brand("b2")],
        folders: [folder("x", ["a"]), folder("y", [])],
      }),
    );
    expect(p.folders.map((f) => f.id)).toEqual(["all", "collabs", "x"]);
    expect(p.brands.map((b) => b.id)).toEqual(["b1"]);
    expect(p.editable).toBe(false);
    expect(publicPortfolio(portfolio()).folders).toEqual([]);
  });
});

describe("folderPage", () => {
  const videos = [
    video("a", ["b1"], { views: 100 }),
    video("b", ["b1", "b2"], { views: 300 }),
    video("c", [], { views: 1000 }),
  ];
  it("counts only the folder's own videos, in the creator's order", () => {
    const page = folderPage(portfolio({ videos, folders: [folder("x", ["b", "a"])] }), "x")!;
    expect(page.videos.map((v) => v.id)).toEqual(["b", "a"]);
    expect(page.stats).toMatchObject({ total: 400, average: 200, best: 300, video_count: 2 });
    expect(page.totals).toMatchObject({ total: 1400 });
  });
  it("is null for a folder that isn't there", () => expect(folderPage(portfolio(), "x")).toBeNull());
  it("opens an empty 'Əməkdaşlıqlar' for the owner only", () => {
    const p = portfolio({ videos: [video("a")] });
    expect(folderPage(p, COLLABS_SLUG)).toMatchObject({ folder: { kind: "collabs" }, videos: [] });
    expect(folderPage(publicPortfolio(p), COLLABS_SLUG)).toBeNull();
  });
  it("doesn't let the empty one hide a creator's own folder at the same link", () => {
    const p = portfolio({ videos: [video("a")], folders: [folder("mine", ["a"], { slug: COLLABS_SLUG })] });
    expect(folderPage(p, COLLABS_SLUG)?.folder.id).toBe("mine");
  });
});
