/** The free tools (/tools/<slug>), in the order the hub shows them. Key = messages `tools.<key>`. */
export const TOOLS = [
  { key: "priceCalculator", slug: "price-calculator" },
  { key: "mediaKit", slug: "media-kit" },
  { key: "agreement", slug: "barter-agreement" },
  { key: "brief", slug: "ugc-brief" },
  { key: "sizes", slug: "instagram-sizes" },
] as const;

export type ToolKey = (typeof TOOLS)[number]["key"];
export const toolPath = (key: ToolKey) => `/tools/${TOOLS.find((t) => t.key === key)!.slug}`;
