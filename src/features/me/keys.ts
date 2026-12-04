/** Not a "use client" module, so server pages can seed `me` for signed-out visitors (SEO prefetch). */
export const meKeys = { all: ["me"] as const };
