import { describe, expect, it } from "vitest";
import { globalImageUrl } from "./image-host";

describe("globalImageUrl", () => {
  it("moves a regional cache node to the global host, keeping the signed path", () => {
    expect(globalImageUrl("https://instagram.fcps3-1.fna.fbcdn.net/v/t51/a_n.jpg?stp=x&oh=1&oe=2")).toBe(
      "https://scontent.cdninstagram.com/v/t51/a_n.jpg?stp=x&oh=1&oe=2",
    );
  });

  it("has nothing else to offer for other hosts or junk", () => {
    expect(globalImageUrl("https://scontent-sjc3-1.cdninstagram.com/v/a.jpg")).toBeNull();
    expect(globalImageUrl("https://i.ytimg.com/vi/x/hq.jpg")).toBeNull();
    expect(globalImageUrl("not a url")).toBeNull();
  });
});
