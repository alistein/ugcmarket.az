/** Query keys of the creator portfolio. Not a "use client" module: the server page seeds `public`. */
export const portfolioKeys = {
  /** Prefix: everything read as a visitor. */
  publics: ["portfolio", "public"] as const,
  /** Depends on the viewer: a brand also sees pending creators who applied to it. */
  public: (handle: string, viewerId: string | null) =>
    ["portfolio", "public", handle.toLowerCase(), viewerId] as const,
  folder: (handle: string, folder: string, viewerId: string | null) =>
    ["portfolio", "public", handle.toLowerCase(), viewerId, folder.toLowerCase()] as const,
  mine: ["portfolio", "mine"] as const,
};
