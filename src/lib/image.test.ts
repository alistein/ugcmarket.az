import { describe, expect, it, vi } from "vitest";

vi.mock("./env", () => ({ env: { supabaseUrl: "https://ref.supabase.co" } }));
import { thumb } from "./image";

describe("thumb", () => {
  it("sends our storage photos through the optimizer, version included", () => {
    const src = "https://ref.supabase.co/storage/v1/object/public/portfolio-thumbs/a.jpg?v=1";
    expect(thumb(src, 256)).toBe(`/_next/image?url=${encodeURIComponent(src)}&w=256&q=75`);
  });

  it("leaves everything else alone", () => {
    for (const url of [
      null,
      undefined,
      "",
      "blob:https://ugcmarket.az/1",
      "https://lh3.googleusercontent.com/a.jpg",
      "https://other.supabase.co/storage/v1/object/public/avatars/a.jpg",
      "https://ref.supabase.co/storage/v1/object/sign/private/a.jpg",
    ])
      expect(thumb(url, 128)).toBe(url);
  });
});
